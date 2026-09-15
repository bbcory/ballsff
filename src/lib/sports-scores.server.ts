/**
 * Multi-sport Live Scores collector and reader.
 *
 * One background collector pulls the public scoreboard/summary feeds for each
 * league and stores games and plays in our own tables. Screens only ever read
 * our database, never the upstream feed.
 */

import { sportConfig, type SportKey } from "./sports-config";

const BASE = "https://site.api.espn.com/apis/site/v2/sports";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Publishable-key client: public, read-only, RLS applies as anon. */
async function publicDb() {
  const { createClient } = await import("@supabase/supabase-js");
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"]!;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input: RequestInfo | URL, init?: RequestInit) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export interface SportGame {
  sport: SportKey;
  externalId: string;
  gameDate: string;
  startTime: string | null;
  status: "pre" | "in" | "post";
  statusDetail: string;
  period: number;
  periodLabel: string;
  clock: string;
  situation: string;
  possession: string;
  isRedZone: boolean;
  home: TeamSide;
  away: TeamSide;
  spread: string;
  overUnder: string;
  broadcast: string;
  updatedAt: string;
}

export interface TeamSide {
  code: string;
  name: string;
  logo: string;
  color: string;
  record: string;
  rank: number | null;
  score: number;
}

type Row = Record<string, unknown>;

function side(r: Row, p: "home" | "away"): TeamSide {
  return {
    code: (r[`${p}_code`] as string) ?? "",
    name: (r[`${p}_name`] as string) ?? "",
    logo: (r[`${p}_logo`] as string) ?? "",
    color: (r[`${p}_color`] as string) ?? "",
    record: (r[`${p}_record`] as string) ?? "",
    rank: (r[`${p}_rank`] as number | null) ?? null,
    score: (r[`${p}_score`] as number) ?? 0,
  };
}

function toGame(r: Row): SportGame {
  return {
    sport: r["sport"] as SportKey,
    externalId: r["external_id"] as string,
    gameDate: r["game_date"] as string,
    startTime: (r["start_time"] as string | null) ?? null,
    status: ((r["status"] as string) ?? "pre") as "pre" | "in" | "post",
    statusDetail: (r["status_detail"] as string) ?? "",
    period: (r["period"] as number) ?? 0,
    periodLabel: (r["period_label"] as string) ?? "",
    clock: (r["clock"] as string) ?? "",
    situation: (r["situation"] as string) ?? "",
    possession: (r["possession"] as string) ?? "",
    isRedZone: Boolean(r["is_red_zone"]),
    home: side(r, "home"),
    away: side(r, "away"),
    spread: (r["spread"] as string) ?? "",
    overUnder: (r["over_under"] as string) ?? "",
    broadcast: (r["broadcast"] as string) ?? "",
    updatedAt: r["updated_at"] as string,
  };
}

const ORDER = { in: 0, pre: 1, post: 2 } as const;

export async function listGames(sport: SportKey, date: string): Promise<SportGame[]> {
  const db = await publicDb();
  const { data } = await db
    .from("sport_games")
    .select("*")
    .eq("sport", sport)
    .eq("game_date", date);
  return (data ?? [])
    .map((r) => toGame(r as Row))
    .sort((a, b) => {
      const byState = ORDER[a.status] - ORDER[b.status];
      if (byState !== 0) return byState;
      return (a.startTime ?? "").localeCompare(b.startTime ?? "");
    });
}

export async function getSportGameRow(sport: SportKey, externalId: string): Promise<SportGame | null> {
  const db = await publicDb();
  const { data } = await db
    .from("sport_games")
    .select("*")
    .eq("sport", sport)
    .eq("external_id", externalId)
    .maybeSingle();
  return data ? toGame(data as Row) : null;
}

/* ------------------------------------------------------------------ feed */

interface EspnCompetitor {
  homeAway?: string;
  score?: string;
  curatedRank?: { current?: number };
  records?: Array<{ type?: string; summary?: string }>;
  team?: {
    abbreviation?: string;
    shortDisplayName?: string;
    displayName?: string;
    logo?: string;
    color?: string;
  };
}

interface EspnEvent {
  id?: string;
  date?: string;
  status?: {
    period?: number;
    displayClock?: string;
    type?: { state?: string; shortDetail?: string; detail?: string };
  };
  competitions?: Array<{
    competitors?: EspnCompetitor[];
    odds?: Array<{ details?: string; overUnder?: number }>;
    broadcasts?: Array<{ names?: string[] }>;
    situation?: {
      downDistanceText?: string;
      isRedZone?: boolean;
      possession?: string;
      lastPlay?: { text?: string };
    };
    status?: { period?: number; displayClock?: string; type?: { state?: string; shortDetail?: string } };
  }>;
}

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { accept: "application/json", "user-agent": "Mozilla/5.0 (compatible; BBFantasy/1.0)" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } catch (err) {
    console.error("[scores] feed failed", url, err instanceof Error ? err.message : err);
    return null;
  }
}

function localDateKey(iso: string | undefined, fallback: string) {
  if (!iso) return fallback;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return fallback;
  // Games are grouped by their US Eastern calendar day, which is how every
  // scoreboard app groups a Sunday/Monday night slate.
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
  return parts;
}

/** Pull one league's scoreboard for a day and store it. */
export async function syncScoreboard(sport: SportKey, date: string) {
  const cfg = sportConfig(sport);
  const compact = date.replaceAll("-", "");
  const extra = sport === "ncaaf" ? "&groups=80&limit=200" : "";
  const json = await getJson<{ events?: EspnEvent[] }>(
    `${BASE}/${cfg.path}/scoreboard?dates=${compact}${extra}`,
  );
  if (!json) return { ok: false, games: 0 };

  const rows = (json.events ?? []).flatMap((ev) => {
    const comp = ev.competitions?.[0];
    if (!ev.id || !comp) return [];
    const status = ev.status ?? comp.status;
    const state = status?.type?.state === "in" ? "in" : status?.type?.state === "post" ? "post" : "pre";
    const teams = comp.competitors ?? [];
    const home = teams.find((t) => t.homeAway === "home");
    const away = teams.find((t) => t.homeAway === "away");
    if (!home || !away) return [];

    const pack = (c: EspnCompetitor, p: "home" | "away") => ({
      [`${p}_code`]: c.team?.abbreviation ?? c.team?.shortDisplayName ?? "",
      [`${p}_name`]: c.team?.shortDisplayName ?? c.team?.displayName ?? "",
      [`${p}_logo`]: c.team?.logo ?? "",
      [`${p}_color`]: c.team?.color ? `#${c.team.color.replace("#", "")}` : "",
      [`${p}_record`]: c.records?.find((r) => r.type === "total")?.summary ?? c.records?.[0]?.summary ?? "",
      [`${p}_rank`]: c.curatedRank?.current && c.curatedRank.current <= 25 ? c.curatedRank.current : null,
      [`${p}_score`]: Number(c.score ?? 0) || 0,
    });

    return [
      {
        sport,
        external_id: ev.id,
        game_date: localDateKey(ev.date, date),
        start_time: ev.date ?? null,
        status: state,
        status_detail: status?.type?.shortDetail ?? "",
        period: status?.period ?? 0,
        period_label: "",
        clock: status?.displayClock ?? "",
        situation: comp.situation?.downDistanceText ?? comp.situation?.lastPlay?.text ?? "",
        possession: comp.situation?.possession ?? "",
        is_red_zone: Boolean(comp.situation?.isRedZone),
        ...pack(home, "home"),
        ...pack(away, "away"),
        spread: comp.odds?.[0]?.details ?? "",
        over_under: comp.odds?.[0]?.overUnder != null ? String(comp.odds[0].overUnder) : "",
        broadcast: comp.broadcasts?.[0]?.names?.[0] ?? "",
        updated_at: new Date().toISOString(),
      },
    ];
  });

  if (rows.length === 0) return { ok: true, games: 0 };
  const db = await admin();
  const { error } = await db.from("sport_games").upsert(rows, { onConflict: "sport,external_id" });
  if (error) {
    console.error("[scores] write failed", error.message);
    return { ok: false, games: 0 };
  }
  return { ok: true, games: rows.length };
}

/* ------------------------------------------------------------- play feed */

interface EspnPlay {
  id?: string;
  sequenceNumber?: string;
  text?: string;
  shortText?: string;
  type?: { text?: string };
  period?: { number?: number; displayValue?: string };
  clock?: { displayValue?: string };
  scoringPlay?: boolean;
  homeScore?: number;
  awayScore?: number;
  wallclock?: string;
  team?: { id?: string; abbreviation?: string };
  start?: { team?: { id?: string } };
}

const TURNOVER = /(intercept|fumble.*(recovered|lost)|turnover on downs|steals|caught stealing)/i;

/** Collect the play-by-play for a single game. Idempotent by feed sequence. */
export async function syncPlays(sport: SportKey, externalId: string) {
  const cfg = sportConfig(sport);
  const json = await getJson<{
    plays?: EspnPlay[];
    drives?: { previous?: Array<{ id?: string; team?: { abbreviation?: string }; plays?: EspnPlay[] }>; current?: { id?: string; team?: { abbreviation?: string }; plays?: EspnPlay[] } };
    header?: {
      season?: { year?: number };
      week?: number;
      competitions?: Array<{ competitors?: Array<{ id?: string; team?: { abbreviation?: string } }> }>;
    };
  }>(`${BASE}/${cfg.path}/summary?event=${encodeURIComponent(externalId)}`);
  if (!json) return { ok: false, plays: 0 };

  const teamById = new Map<string, string>();
  for (const c of json.header?.competitions?.[0]?.competitors ?? []) {
    if (c.id && c.team?.abbreviation) teamById.set(c.id, c.team.abbreviation);
  }

  const season = json.header?.season?.year ?? new Date().getFullYear();
  const week = json.header?.week ?? null;

  const flat: Array<{ play: EspnPlay; driveId: string | null; driveTeam: string }> = [];
  if (json.drives) {
    const drives = [...(json.drives.previous ?? [])];
    if (json.drives.current) drives.push(json.drives.current);
    for (const d of drives) {
      for (const p of d.plays ?? []) {
        flat.push({ play: p, driveId: d.id ?? null, driveTeam: d.team?.abbreviation ?? "" });
      }
    }
  }
  for (const p of json.plays ?? []) flat.push({ play: p, driveId: null, driveTeam: "" });

  // Football feeds carry a global sequence number; the other leagues list
  // plays in order, so their position in the list is the order.
  const useIndex = !json.drives;
  const rows = flat.flatMap(({ play: p, driveId, driveTeam }, index) => {
    const sequence = useIndex ? index + 1 : Number(p.sequenceNumber ?? p.id ?? NaN);
    if (!Number.isFinite(sequence)) return [];
    const teamId = p.team?.id ?? p.start?.team?.id ?? "";
    const text = p.text ?? p.shortText ?? "";
    if (!text) return [];
    return [
      {
        sport,
        external_game_id: externalId,
        season,
        week,
        sequence,
        period: p.period?.number ?? 0,
        period_label: p.period?.displayValue ?? "",
        clock: p.clock?.displayValue ?? "",
        team: teamById.get(teamId) ?? p.team?.abbreviation ?? driveTeam,
        play_type: p.type?.text ?? "",
        text,
        is_scoring: Boolean(p.scoringPlay),
        is_turnover: TURNOVER.test(text),
        home_score: p.homeScore ?? 0,
        away_score: p.awayScore ?? 0,
        drive_id: driveId,
        wallclock: p.wallclock ?? null,
      },
    ];
  });

  if (rows.length === 0) return { ok: true, plays: 0 };
  const db = await admin();
  const { error } = await db
    .from("game_plays")
    .upsert(rows, { onConflict: "sport,external_game_id,sequence" });
  if (error) {
    console.error("[scores] play write failed", error.message);
    return { ok: false, plays: 0 };
  }
  return { ok: true, plays: rows.length };
}

export interface FeedPlayRow {
  sequence: number;
  period: number;
  periodLabel: string;
  clock: string;
  team: string;
  playType: string;
  text: string;
  isScoring: boolean;
  isTurnover: boolean;
  homeScore: number;
  awayScore: number;
}

export async function listGamePlays(sport: SportKey, externalId: string, limit = 80): Promise<FeedPlayRow[]> {
  const db = await publicDb();
  const { data } = await db
    .from("game_plays")
    .select("sequence, period, period_label, clock, team, play_type, text, is_scoring, is_turnover, home_score, away_score")
    .eq("sport", sport)
    .eq("external_game_id", externalId)
    .order("sequence", { ascending: false })
    .limit(Math.min(300, Math.max(1, limit)));
  return (data ?? []).map((p) => ({
    sequence: Number(p.sequence),
    period: (p.period as number) ?? 0,
    periodLabel: (p.period_label as string) ?? "",
    clock: (p.clock as string) ?? "",
    team: (p.team as string) ?? "",
    playType: (p.play_type as string) ?? "",
    text: (p.text as string) ?? "",
    isScoring: Boolean(p.is_scoring),
    isTurnover: Boolean(p.is_turnover),
    homeScore: (p.home_score as number) ?? 0,
    awayScore: (p.away_score as number) ?? 0,
  }));
}

/** Collect scoreboard + plays for every league that has something happening. */
export async function collectAllSports(date: string, sports: SportKey[]) {
  const out: Array<{ sport: SportKey; games: number; live: number }> = [];
  for (const sport of sports) {
    await syncScoreboard(sport, date).catch(() => null);
    const db = await admin();
    const { data } = await db
      .from("sport_games")
      .select("external_id, status")
      .eq("sport", sport)
      .eq("game_date", date)
      .in("status", ["in", "post"]);
    let live = 0;
    for (const g of data ?? []) {
      if (g.status === "in") live += 1;
      await syncPlays(sport, g.external_id as string).catch(() => null);
    }
    out.push({ sport, games: (data ?? []).length, live });
  }
  return out;
}
