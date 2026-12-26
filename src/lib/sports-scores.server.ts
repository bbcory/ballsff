import { isHoops, isBaseball } from "@/lib/sports-config";
/**
 * Multi-sport Live Scores collector and reader.
 *
 * One background collector pulls the public scoreboard/summary feeds for each
 * league and stores games and plays in our own tables. Screens only ever read
 * our database, never the upstream feed.
 */

import { scopeCompetition, normalizeCompetition, CFB_DIVISION_GROUPS, isCfbDivision } from "@/lib/college-divisions";
import { easternDayKey, isCollege, isEventSport, sportConfig, type SportKey } from "./sports-config";
import { isSoccerFeedPlay, parseForm, parseSoccerDetails, SOCCER_FEED_OR, soccerRosterTables, soccerStatLine, type SoccerEvent, type SoccerRoster } from "./soccer-events";
import { DEFAULT_SOCCER_COMPETITION, isSoccerCompetition } from "./soccer-competitions";
import { orderBasketballColumns } from "./box-score-order";


/**
 * The upstream college feed answers at most 25 games per request, so a whole
 * Saturday only arrives when we ask conference by conference.
 */
const NCAAF_GROUPS = ["80", "1", "4", "5", "8", "9", "12", "15", "17", "18", "37", "151"];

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
  competition: string;
  externalId: string;
  gameDate: string;
  startTime: string | null;
  status: "pre" | "in" | "post";
  seasonType: string;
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
  leaders: GameLeader[];
  broadcast: string;
  updatedAt: string;
  /** Soccer: goals, cards, subs and shootout kicks in match order. */
  events?: SoccerEvent[];
  /** Soccer: last five results, oldest first ("WDLWW"). */
  homeForm?: string;
  awayForm?: string;
}

export interface GameLeader {
  team: string;
  label: string;
  player: string;
  stat: string;
  headshot: string;
}

/** Top performer per team (first category the feed lists: passing, avg…). */
function packLeaders(teams: EspnCompetitor[]): GameLeader[] {
  return teams.flatMap((c) =>
    (c.leaders ?? []).slice(0, 3).flatMap((cat) => {
      const top = cat.leaders?.[0];
      if (!top?.athlete?.shortName || !top.displayValue) return [];
      return [{
        team: c.team?.abbreviation ?? "",
        label: cat.shortDisplayName ?? cat.displayName ?? cat.name ?? "",
        player: top.athlete.shortName,
        stat: top.displayValue,
        headshot: top.athlete.headshot ?? "",
      }];
    }),
  );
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

export function toGame(r: Row): SportGame {
  return {
    sport: r["sport"] as SportKey,
    competition: (r["competition"] as string) ?? "",
    externalId: r["external_id"] as string,
    gameDate: r["game_date"] as string,
    startTime: (r["start_time"] as string | null) ?? null,
    status: ((r["status"] as string) ?? "pre") as "pre" | "in" | "post",
    seasonType: (r["season_type"] as string) ?? "",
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
    leaders: Array.isArray(r["leaders"]) ? (r["leaders"] as GameLeader[]) : [],
    broadcast: (r["broadcast"] as string) ?? "",
    updatedAt: r["updated_at"] as string,
    ...(Array.isArray(r["events"]) && (r["events"] as unknown[]).length > 0 ? { events: r["events"] as SoccerEvent[] } : {}),
    ...(r["home_form"] ? { homeForm: r["home_form"] as string } : {}),
    ...(r["away_form"] ? { awayForm: r["away_form"] as string } : {}),
  };
}

const ORDER = { in: 0, pre: 1, post: 2 } as const;

export async function listGames(sport: SportKey, date: string, competition = ""): Promise<SportGame[]> {
  const db = await publicDb();
  const { data } = await db
    .from("sport_games")
    .select("*")
    .eq("sport", sport)
    .eq("competition", scopeCompetition(sport, competition))
    .eq("game_date", date);
  return (data ?? [])
    .map((r) => toGame(r as Row))
    .sort((a, b) => {
      const byState = ORDER[a.status] - ORDER[b.status];
      if (byState !== 0) return byState;
      // Finished games read best newest-first; everything else by start time.
      if (a.status === "post") return (b.startTime ?? "").localeCompare(a.startTime ?? "");
      return (a.startTime ?? "").localeCompare(b.startTime ?? "");
    });
}

export async function getSportGameRow(sport: SportKey, externalId: string, competition = ""): Promise<SportGame | null> {
  const db = await publicDb();
  const { data } = await db
    .from("sport_games")
    .select("*")
    .eq("sport", sport)
    .eq("competition", scopeCompetition(sport, competition))
    .eq("external_id", externalId)
    .maybeSingle();
  return data ? toGame(data as Row) : null;
}

/** Resolve a game directly by event id when it is outside the locally cached schedule. */
export async function getGameById(sport: SportKey, externalId: string, competition = ""): Promise<SportGame | null> {
  const row = await gameRowById(sport, externalId, competition);
  return row ? toGame({ ...(row as Row), updated_at: new Date().toISOString() }) : null;
}

/** One game's row straight from its summary (status, score, clock), ready to write. */
async function gameRowById(sport: SportKey, externalId: string, competition = "") {
  if (sport === "ufc") return null;
  const selected = normalizeCompetition(sport, competition);
  const json = await getJsonAny<{ header?: EspnEvent }>(
    mirrors(`${feedPath(sport, selected)}/summary`, `event=${encodeURIComponent(externalId)}`),
    8_000,
  );
  const event = json?.header;
  if (!event?.id || !event.competitions?.length) return null;
  const gameDate = localDateKey(event.date ?? event.competitions[0]?.date, easternDayKey());
  return eventRows(sport, [event], gameDate, selected)[0] ?? null;
}

/* ------------------------------------------------------------------ feed */

interface EspnCompetitor {
  id?: string;
  homeAway?: string;
  score?: string;
  winner?: boolean;
  curatedRank?: { current?: number };
  leaders?: Array<{ name?: string; shortDisplayName?: string; displayName?: string; leaders?: Array<{ displayValue?: string; athlete?: { id?: string; shortName?: string; headshot?: string } }> }>;
  records?: Array<{ type?: string; summary?: string }>;
  /** Soccer: last five results, oldest first ("LLWWW"). */
  form?: string;
  /** Soccer: team match stats (possessionPct, totalShots, shotsOnTarget…). */
  statistics?: Array<{ name?: string; displayValue?: string }>;
  team?: {
    id?: string;
    abbreviation?: string;
    shortDisplayName?: string;
    displayName?: string;
    logo?: string;
    color?: string;
  };
  athlete?: {
    id?: string;
    shortName?: string;
    displayName?: string;
    fullName?: string;
    flag?: { href?: string; alt?: string };
  };
}

interface EspnEvent {
  id?: string;
  date?: string;
  season?: { slug?: string; type?: number };
  status?: {
    period?: number;
    displayClock?: string;
    type?: { state?: string; shortDetail?: string; detail?: string };
  };
  competitions?: Array<{
    id?: string;
    competitors?: EspnCompetitor[];
    odds?: Array<{ details?: string; overUnder?: number }>;
    broadcasts?: Array<{ names?: string[] }>;
    broadcast?: string;
    date?: string;
    startDate?: string;
    details?: unknown[];
    type?: { abbreviation?: string; text?: string; name?: string };
    venue?: { fullName?: string; address?: { city?: string; state?: string; country?: string } };
    situation?: {
      downDistanceText?: string;
      isRedZone?: boolean;
      possession?: string;
      lastPlay?: { text?: string };
    };
    status?: { period?: number; displayClock?: string; type?: { state?: string; shortDetail?: string; detail?: string } };
  }>;
}

async function getJson<T>(url: string, timeoutMs = 7_000): Promise<T | null> {
  const host = new URL(url).host;
  if (!hostUsable(host)) return null;
  try {
    const { englishSportsUrl } = await import("./sports-language");
    let target = englishSportsUrl(url);
    // Fresh-copy reads (Site Admin switch, tested first — see espn-fresh.server.ts).
    const { espnFreshOn, isEspnApiUrl } = await import("./espn-fresh.server");
    if (isEspnApiUrl(target) && (await espnFreshOn())) {
      const { addFresh } = await import("./espn-fresh");
      target = addFresh(target);
    }
    const res = await fetch(target, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept: "application/json", "user-agent": "curl/8.5.0", "accept-language": "en-US,en;q=0.9" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as T;
    delete HOST_FAILED[host];
    return json;
  } catch (err) {
    HOST_FAILED[host] = Date.now();
    console.error("[scores] feed failed", url, err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * Some networks can reach one public feed host but not another, so every read
 * walks a list of mirrors and a host that just failed is skipped for a while.
 */
const HOST_FAILED: Record<string, number> = {};

function hostUsable(host: string) {
  const at = HOST_FAILED[host];
  return !at || Date.now() - at > 90_000;
}

/** The same path on each mirror, tried in order until one answers. */
function mirrors(path: string, query: string) {
  return [
    `https://site.api.espn.com/apis/site/v2/sports/${path}?${query}`,
    `https://site.web.api.espn.com/apis/site/v2/sports/${path}?${query}`,
  ];
}

async function getJsonAny<T>(urls: string[], timeoutMs = 7_000): Promise<T | null> {
  for (const url of urls) {
    const json = await getJson<T>(url, timeoutMs);
    if (json) return json;
  }
  return null;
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

/** "preseason" | "postseason" | "" (regular season) straight off the feed. */
function seasonType(ev: EspnEvent) {
  const slug = (ev.season?.slug ?? "").toLowerCase();
  if (slug.includes("pre")) return "preseason";
  if (slug.includes("post")) return "postseason";
  if (ev.season?.type === 1) return "preseason";
  if (ev.season?.type === 3) return "postseason";
  return "";
}

function eventRows(sport: SportKey, events: EspnEvent[], fallbackDate: string, competition = "") {
  return events.flatMap((ev) => {
    if (sport === "ufc") return ufcEventRows(ev, fallbackDate);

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
        competition: scopeCompetition(sport, competition),
        external_id: ev.id,
        game_date: localDateKey(ev.date, fallbackDate),
        start_time: ev.date ?? null,
        status: state,
        season_type: seasonType(ev),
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
        // The feed lists a game's networks in no fixed order (Monday night flipped ESPN/ABC every few seconds):
        // take the first alphabetically so the label holds still.
        broadcast: [...new Set((comp.broadcasts ?? []).flatMap((b) => b.names ?? []))].sort()[0] ?? "",
        leaders: packLeaders([away, home]),
        updated_at: new Date().toISOString(),
        ...(sport === "soccer" ? soccerExtras(comp.details, home, away, state) : {}),
      },
    ];
  });
}

/** Goal scorers, cards and form for soccer score boxes, plus a live stat strip. */
function soccerExtras(details: unknown, home: EspnCompetitor, away: EspnCompetitor, state: string) {
  const events = parseSoccerDetails(details, home.id ?? home.team?.id, away.id ?? away.team?.id);
  const stats = state === "pre" ? "" : soccerStatLine(home.statistics, away.statistics);
  return {
    events,
    home_form: parseForm(home.form).join(""),
    away_form: parseForm(away.form).join(""),
    ...(stats ? { situation: stats } : {}),
  };
}

/** Columns added by migration 0194; dropped from writes until it is applied. */
const SOCCER_COLUMNS = ["events", "home_form", "away_form"] as const;
let soccerColumnsMissing = false;

function fighterName(c: EspnCompetitor) {
  return c.athlete?.shortName ?? c.athlete?.displayName ?? c.athlete?.fullName ?? "Fighter";
}

function fighterRecord(c: EspnCompetitor) {
  return c.records?.find((r) => r.type === "total")?.summary ?? c.records?.[0]?.summary ?? "";
}

function ufcEventRows(ev: EspnEvent, fallbackDate: string) {
  return (ev.competitions ?? []).flatMap((comp, index) => {
    const fighters = comp.competitors ?? [];
    if (fighters.length < 2) return [];
    const status = comp.status ?? ev.status;
    const state = status?.type?.state === "in" ? "in" : status?.type?.state === "post" ? "post" : "pre";
    const away = fighters[0]!;
    const home = fighters[1]!;
    const fightTime = comp.startDate ?? comp.date ?? ev.date ?? null;
    const weight = comp.type?.abbreviation ?? comp.type?.text ?? comp.type?.name ?? "UFC";
    const venue = [comp.venue?.fullName, comp.venue?.address?.city].filter(Boolean).join(" · ");
    const detail = status?.type?.shortDetail ?? status?.type?.detail ?? "";
    const pack = (c: EspnCompetitor, p: "home" | "away") => ({
      [`${p}_code`]: fighterName(c),
      [`${p}_name`]: c.athlete?.displayName ?? c.athlete?.fullName ?? fighterName(c),
      [`${p}_logo`]: c.athlete?.flag?.href ?? "",
      [`${p}_color`]: c.winner ? "#22c55e" : "",
      [`${p}_record`]: fighterRecord(c),
      [`${p}_rank`]: null,
      [`${p}_score`]: state === "pre" ? 0 : c.winner ? 1 : 0,
    });
    return [
      {
        sport: "ufc" as SportKey,
        competition: "",
        external_id: comp.id ?? `${ev.id ?? "ufc"}-${index}`,
        game_date: localDateKey(fightTime ?? undefined, fallbackDate),
        start_time: fightTime,
        status: state,
        season_type: "",
        status_detail: detail,
        period: status?.period ?? 0,
        period_label: status?.period ? `R${status.period}` : "",
        clock: status?.displayClock ?? "",
        situation: [weight, detail, venue].filter(Boolean).join(" · "),
        possession: "",
        is_red_zone: false,
        ...pack(home, "home"),
        ...pack(away, "away"),
        spread: weight,
        over_under: "",
        broadcast: comp.broadcasts?.[0]?.names?.[0] ?? comp.broadcast ?? "",
        updated_at: new Date().toISOString(),
      },
    ];
  });
}

/** The league slug the public site's own page data uses. */
const CDN_SLUG: Record<SportKey, string> = {
  nfl: "nfl",
  ncaaf: "college-football",
  nba: "nba",
  ncaam: "mens-college-basketball",
  ncaaw: "womens-college-basketball",
  mlb: "mlb",
  nhl: "nhl",
  soccer: "soccer",
  ufc: "mma/ufc",
  wnba: "wnba",
  ncaabsb: "college-baseball",
  nascar: "racing/nascar-premier",
  f1: "f1",
  golf: "golf",
  tennis: "tennis",
};

function feedPath(sport: SportKey, competition = "") {
  if (sport === "soccer") return `soccer/${isSoccerCompetition(competition) ? competition : DEFAULT_SOCCER_COMPETITION}`;
  return sportConfig(sport).path;
}

/**
 * One league's scoreboard for one date string, from whichever public mirror
 * answers. The site pages carry the same data as the API, which keeps scores
 * flowing even when the API host is unreachable from our servers.
 */
async function fetchScoreboard(sport: SportKey, dates: string, group?: string, competition = ""): Promise<EspnEvent[] | null> {
  const query = `dates=${dates}&limit=1000${group ? `&groups=${group}` : ""}`;
  const api = await getJsonAny<{ events?: EspnEvent[] }>(mirrors(`${feedPath(sport, competition)}/scoreboard`, query));
  if (api) return api.events ?? [];

  // UFC is reliably available through the public web scoreboard. The ESPN core
  // page fallback is team-sport shaped and is not useful for fight cards.
  if (sport === "ufc") return null;

  if (sport === "soccer") return null;
  const page = await getJson<{ content?: { sbData?: { events?: EspnEvent[] } } }>(
    `https://cdn.espn.com/core/${CDN_SLUG[sport]}/scoreboard?xhr=1&${query}`,
  );
  return page ? (page.content?.sbData?.events ?? []) : null;
}

/**
 * Every event for one league on one date string. College is capped at 25 games
 * per request upstream, so it is swept conference by conference and merged.
 */
async function fetchEvents(sport: SportKey, dates: string, competition = ""): Promise<EspnEvent[] | null> {
  // College basketball answers a full day in one request when the whole of
  // Division I is asked for by group.
  if (sport === "ncaam" || sport === "ncaaw") return fetchScoreboard(sport, dates, "50");
  if (sport !== "ncaaf") return fetchScoreboard(sport, dates, undefined, competition);

  const groups = isCfbDivision(competition) ? CFB_DIVISION_GROUPS[competition] : NCAAF_GROUPS;
  const pages = await Promise.all(
    groups.map((group) => fetchScoreboard(sport, dates, group).catch(() => null)),
  );
  if (pages.every((p) => p === null)) return null;
  const byId = new Map<string, EspnEvent>();
  for (const page of pages) {
    for (const ev of page ?? []) if (ev.id) byId.set(ev.id, ev);
  }
  return [...byId.values()];
}

/**
 * Drop rows that would move a game backwards (an older copy of the feed won the race; live-progress.ts).
 * One read of the stored rows. On any read error everything is written as before.
 */
async function withoutStepBacks<T extends Record<string, unknown>>(db: Awaited<ReturnType<typeof admin>>, sport: string, rows: T[]): Promise<T[]> {
  if (rows.length === 0) return rows;
  const ids = [...new Set(rows.map((r) => String(r["external_id"])))];
  const { data, error } = await db
    .from("sport_games")
    .select("external_id, competition, status, period, clock, status_detail")
    .eq("sport", sport)
    .in("external_id", ids);
  if (error || !data) return rows;
  const { isBehind } = await import("./live-progress");
  const stored = new Map(data.map((r) => [`${r.external_id}|${r.competition ?? ""}`, r]));
  return rows.filter((r) => {
    const old = stored.get(`${r["external_id"]}|${(r["competition"] as string | undefined) ?? ""}`);
    if (!old) return true;
    const behind = isBehind(
      sport,
      { status: String(old.status ?? ""), period: Number(old.period ?? 0), clock: String(old.clock ?? ""), statusDetail: String(old.status_detail ?? "") },
      { status: String(r["status"] ?? ""), period: Number(r["period"] ?? 0), clock: String(r["clock"] ?? ""), statusDetail: String(r["status_detail"] ?? "") },
    );
    return !behind;
  });
}

async function writeGames(allRows: ReturnType<typeof eventRows>) {
  if (allRows.length === 0) return 0;
  const db = await admin();
  // Dec 21, 2026: never let an older copy of the feed step a game back (live-progress.ts).
  const sportOf = String((allRows[0] as { sport?: string }).sport ?? "");
  allRows = (await withoutStepBacks(db, sportOf, allRows as unknown as Array<Record<string, unknown>>).catch(() => allRows)) as unknown as typeof allRows;
  if (allRows.length === 0) return 0;
  // Live games are always written (their updated_at is how screens know the
  // feed was checked). Upcoming and finished games are skipped when nothing
  // changed, refreshing updated_at at most every 90 s — under every screen's
  // 2-minute staleness rule, so nothing re-pulls because of the skip.
  const { onlyChanged } = await import("./write-diff.server");
  const live = allRows.filter((r) => (r as { status?: string }).status === "in");
  const quiet = allRows.filter((r) => (r as { status?: string }).status !== "in");
  const quietChanged = await onlyChanged(db, "sport_games", quiet as unknown as Array<Record<string, unknown>>, {
    keys: ["sport", "competition", "external_id"],
    inKey: "external_id",
    // Dec 25, 2026: without the sport this read walked every sport's games (21,000 times a day, the database's
    // single biggest cost). A batch is always one sport (withoutStepBacks relies on that too).
    ...(sportOf ? { scope: { sport: sportOf } } : {}),
    heartbeat: { field: "updated_at", maxAgeMs: 90_000 },
  });
  const rows = [...live, ...(quietChanged as unknown as typeof allRows)];
  if (rows.length === 0) return allRows.length;
  const strip = (list: typeof rows) =>
    list.map((r) => {
      const copy: Record<string, unknown> = { ...r };
      for (const c of SOCCER_COLUMNS) delete copy[c];
      return copy;
    }) as typeof rows;
  let { error } = await db.from("sport_games").upsert(soccerColumnsMissing ? strip(rows) : rows, { onConflict: "sport,competition,external_id" });
  if (error && !soccerColumnsMissing && /events|home_form|away_form/.test(error.message)) {
    // Published before the migration: keep scores flowing without the new columns.
    soccerColumnsMissing = true;
    ({ error } = await db.from("sport_games").upsert(strip(rows), { onConflict: "sport,competition,external_id" }));
  }
  if (error) {
    console.error("[scores] write failed", error.message);
    return 0;
  }
  return allRows.length;
}

function normKey(value: string | null | undefined) {
  return (value ?? "").toLowerCase().replace(/[^a-z]/g, "");
}

const MLB_CODE_ALIASES: Record<string, string> = {
  az: "ari",
  cws: "chw",
  kc: "kcr",
  sd: "sdp",
  tb: "tbr",
  wsh: "wsn",
  oak: "ath",
};

function teamCodeKey(sport: SportKey, value: string | null | undefined) {
  const code = normKey(value);
  return sport === "mlb" ? (MLB_CODE_ALIASES[code] ?? code) : code;
}

/**
 * Patch the live fields of a day's games with the league's own feed.
 *
 * The general sports feed stays the source of the schedule, logos, records and
 * betting lines; this only overwrites score/clock/state, which the league's own
 * source reports seconds after it happens instead of half a minute later.
 */
export async function overlayFastLive(sport: SportKey, date: string) {
  const { hasFastScores, fetchFastGames } = await import("./fast-live.server");
  if (!hasFastScores(sport)) return 0;
  const { claimRefresh } = await import("./shared-refresh.server");
  if (!await claimRefresh(`feed-fast:${sport}:${date}`, 1000)) return 0;
  const fast = await fetchFastGames(sport, date).catch(() => null);
  if (!fast || fast.length === 0) return 0;

  const db = await admin();
  const { data } = await db
    .from("sport_games")
    .select("external_id, home_code, away_code, home_name, away_name")
    .eq("sport", sport)
    .eq("game_date", date);
  const stored = data ?? [];
  if (stored.length === 0) return 0;

  // Team codes mostly agree across sources; nicknames cover the handful that
  // do not (CWS vs CHW and friends).
  const byKey = new Map<string, string>();
  for (const r of stored) {
    const id = r.external_id as string;
    byKey.set(`c:${teamCodeKey(sport, r.away_code as string)}|${teamCodeKey(sport, r.home_code as string)}`, id);
    const names = `n:${normKey(r.away_name as string)}|${normKey(r.home_name as string)}`;
    if (!byKey.has(names)) byKey.set(names, id);
  }

  const now = new Date().toISOString();
  const unmatched: string[] = [];
  const patches = fast.flatMap((g) => {
    const id =
      byKey.get(`c:${teamCodeKey(sport, g.awayCode)}|${teamCodeKey(sport, g.homeCode)}`) ??
      byKey.get(`n:${normKey(g.awayName)}|${normKey(g.homeName)}`);
    if (!id) {
      unmatched.push(`${g.awayCode || g.awayName}@${g.homeCode || g.homeName}`);
      return [];
    }
    return [
      {
        sport,
        external_id: id,
        game_date: date,
        feed_id: g.feedId,
        status: g.status,
        status_detail: g.statusDetail,
        period: g.period,
        period_label: g.periodLabel,
        clock: g.clock,
        home_score: g.homeScore,
        away_score: g.awayScore,
        updated_at: now,
      },
    ];
  });
  if (unmatched.length > 0) console.warn(`[scores] unmatched ${sport} fast-feed games`, date, unmatched.join(", "));
  if (patches.length === 0) return 0;
  const forward = await withoutStepBacks(db, sport, patches.map((patch) => ({ ...patch, competition: "" }))).catch(() => patches.map((patch) => ({ ...patch, competition: "" })));
  if (forward.length === 0) return 0;
  const { error } = await db.from("sport_games").upsert(forward, { onConflict: "sport,competition,external_id" });
  if (error) {
    console.error("[scores] overlay failed", error.message);
    return 0;
  }
  return patches.length;
}

/** Pull one league's scoreboard for a day and store it. */
export async function syncScoreboard(sport: SportKey, date: string, competition = "") {
  if (isEventSport(sport)) return { ok: true, games: 0 };
  const selected = normalizeCompetition(sport, competition);
  const { claimRefresh } = await import("./shared-refresh.server");
  if (!await claimRefresh(`feed-board:${sport}:${selected}:${date}`, 3000)) return { ok: true, games: 0 };
  const events = await fetchEvents(sport, date.replaceAll("-", ""), selected);
  if (!events) return { ok: false, games: 0 };
  const rows = eventRows(sport, events, date, selected);
  if (rows.length === 0) return { ok: true, games: 0 };
  const written = await writeGames(rows);
  await overlayFastLive(sport, date).catch(() => 0);
  return { ok: true, games: written };
}

/* -------------------------------------------------- schedule / date index */

function monthKey(date: string) {
  return date.slice(0, 7);
}

function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date((y ?? 2026), (m ?? 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * Pull a whole month of one league's schedule so we know which days have games.
 * The feed rejects `from-to` ranges on these endpoints but accepts a bare
 * `YYYYMM`, which is what every league answers with a full month for.
 */
export async function syncMonth(sport: SportKey, month: string, competition = "") {
  if (isEventSport(sport)) return { ok: true, games: 0 };
  const { claimRefresh } = await import("./shared-refresh.server");
  if (!await claimRefresh(`feed-month:${sport}:${normalizeCompetition(sport, competition)}:${month}`, 900000)) return { ok: true, games: 0 };
  let events: EspnEvent[] | null;
  if (isCollege(sport)) {
    // A month request only ever answers with the first weekend for college, so
    // the month index is built day by day instead.
    const year = Number(month.slice(0, 4));
    const mon = Number(month.slice(5, 7));
    const lastDay = new Date(year, mon, 0).getDate();
    const days = Array.from({ length: lastDay }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
    const collected: EspnEvent[] = [];
    let anyOk = false;
    const busyDays: string[] = [];
    for (let i = 0; i < days.length; i += 6) {
      const batch = await Promise.all(
        days.slice(i, i + 6).map(async (d) => ({
          day: d,
          page: await fetchScoreboard(sport, d.replaceAll("-", ""), sport === "ncaaf" ? (isCfbDivision(competition) ? CFB_DIVISION_GROUPS[competition][0] : "80") : "50").catch(() => null),
        })),
      );
      for (const { day, page } of batch) {
        if (!page) continue;
        anyOk = true;
        // A full 25 means the feed truncated the day, so that Saturday has to
        // be swept conference by conference to get the rest of the slate.
        if (page.length >= 25) busyDays.push(day);
        else collected.push(...page);
      }
    }
    for (const day of busyDays) {
      const full = await fetchEvents(sport, day.replaceAll("-", ""), competition).catch(() => null);
      collected.push(...(full ?? []));
    }
    events = anyOk ? collected : null;
  } else {
    if (sport === "soccer") {
      const year = Number(month.slice(0, 4));
      const mon = Number(month.slice(5, 7));
      const lastDay = new Date(year, mon, 0).getDate();
      const days = Array.from({ length: lastDay }, (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`);
      const pages = await pooled(days, 6, (day) => fetchScoreboard(sport, day.replaceAll("-", ""), undefined, competition).catch(() => null));
      events = pages.some(Boolean) ? pages.flatMap((page) => page ?? []) : null;
    } else {
      events = await fetchScoreboard(sport, month.replace("-", ""));
    }
  }
  if (!events) return { ok: false, games: 0 };
  const rows = eventRows(sport, events, `${month}-01`, competition);
  const written = await writeGames(rows);
  const db = await admin();
  await db
    .from("sport_month_sync")
    .upsert({ sport, competition: scopeCompetition(sport, competition), month, games: rows.length, synced_at: new Date().toISOString() }, { onConflict: "sport,competition,month" });
  return { ok: true, games: written };
}

const MONTH_FRESH_CURRENT_MS = 6 * 60 * 60 * 1000;
const MONTH_FRESH_OTHER_MS = 7 * 24 * 60 * 60 * 1000;

/** Make sure we have the schedule for these months cached. */
export async function ensureMonths(sport: SportKey, months: string[], competition = "") {
  const db = await admin();
  const wanted = [...new Set(months)];
  const { data } = await db.from("sport_month_sync").select("month, synced_at").eq("sport", sport).eq("competition", scopeCompetition(sport, competition)).in("month", wanted);
  const seen = new Map((data ?? []).map((r) => [r.month as string, new Date(r.synced_at as string).getTime()]));
  const thisMonth = monthKey(easternDayKey());
  for (const month of wanted) {
    const at = seen.get(month) ?? 0;
    const limit = month === thisMonth ? MONTH_FRESH_CURRENT_MS : MONTH_FRESH_OTHER_MS;
    if (Date.now() - at < limit) continue;
    await syncMonth(sport, month, competition).catch(() => null);
  }
}

/** Every calendar day this league has a game on, inside a range. */
export async function listGameDays(sport: SportKey, from: string, to: string, competition = ""): Promise<string[]> {
  const db = await publicDb();
  const { data } = await db
    .from("sport_games")
    .select("game_date")
    .eq("sport", sport)
    .eq("competition", scopeCompetition(sport, competition))
    .gte("game_date", from)
    .lte("game_date", to)
    .order("game_date");
  return [...new Set((data ?? []).map((r) => r.game_date as string))];
}

/**
 * The day this league should open on: today when it plays today, otherwise the
 * next day with games, otherwise the last day it played (season over).
 */
export async function resolveBestDate(sport: SportKey, competition = ""): Promise<{ date: string; seasonOver: boolean }> {
  const today = easternDayKey();
  // Field sports have no team scoreboard; their event board is separate.
  if (isEventSport(sport)) return { date: today, seasonOver: false };
  const month = monthKey(today);
  await ensureMonths(sport, [month, shiftMonth(month, 1)], competition);
  // Today's own slate is the one users expect first, so make sure it is stored
  // before deciding this league has nothing on today.
  await syncScoreboard(sport, today, competition).catch(() => null);

  const db = await publicDb();
  const { data: upcoming } = await db
    .from("sport_games")
    .select("game_date")
    .eq("sport", sport)
    .eq("competition", scopeCompetition(sport, competition))
    .gte("game_date", today)
    .order("game_date")
    .limit(1);
  if (upcoming?.[0]) return { date: upcoming[0].game_date as string, seasonOver: false };

  // Nothing ahead in what we have cached — look a couple of months out before
  // declaring the season finished (offseason leagues sit idle for months).
  for (const ahead of [2, 3, 4, 5, 6]) {
    const next = shiftMonth(month, ahead);
    await ensureMonths(sport, [next], competition);
    const { data } = await db
      .from("sport_games")
      .select("game_date")
      .eq("sport", sport)
      .eq("competition", scopeCompetition(sport, competition))
      .gte("game_date", today)
      .order("game_date")
      .limit(1);
    if (data?.[0]) return { date: data[0].game_date as string, seasonOver: false };
  }

  const { data: last } = await db
    .from("sport_games")
    .select("game_date")
    .eq("sport", sport)
    .eq("competition", scopeCompetition(sport, competition))
    .lt("game_date", today)
    .order("game_date", { ascending: false })
    .limit(1);
  if (last?.[0]) return { date: last[0].game_date as string, seasonOver: true };
  return { date: today, seasonOver: false };
}

/** A short strip of real game days around the selected one. */
export async function gameDaysAround(sport: SportKey, date: string, back = 2, forward = 4, competition = "") {
  const month = monthKey(date);
  await ensureMonths(sport, [shiftMonth(month, -1), month, shiftMonth(month, 1)], competition);
  const from = `${shiftMonth(month, -1)}-01`;
  const toMonth = shiftMonth(month, 1);
  const to = `${toMonth}-${String(new Date(Number(toMonth.slice(0, 4)), Number(toMonth.slice(5, 7)), 0).getDate())}`;
  const days = await listGameDays(sport, from, to, competition);
  if (days.length === 0) return [date];
  const withSelected = days.includes(date) ? days : [...days, date].sort();
  const index = withSelected.indexOf(date);
  const start = Math.max(0, index - back);
  return withSelected.slice(start, start + back + forward + 1);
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
  start?: {
    team?: { id?: string };
    down?: number;
    distance?: number;
    yardLine?: number;
    downDistanceText?: string;
    shortDownDistanceText?: string;
    possessionText?: string;
  };
  end?: { yardLine?: number; possessionText?: string };
  coordinate?: { x?: number; y?: number };
  /** Soccer (core play list): where the action started, 0–100 toward the attacking goal. */
  fieldPositionX?: number;
  fieldPositionY?: number;
  shootingPlay?: boolean;
  scoreValue?: number;
  participants?: Array<{ type?: string; athlete?: { id?: string; displayName?: string; shortName?: string } }>;
  athletesInvolved?: Array<{ id?: string; displayName?: string; shortName?: string; position?: string }>;
}

const TURNOVER = /(intercept|fumble.*(recovered|lost)|turnover on downs|steals|caught stealing)/i;

/** Football ball spot as 0-100 across the field. */
function fieldPct(yardLine: number | undefined) {
  if (yardLine == null || !Number.isFinite(yardLine)) return null;
  return Math.max(0, Math.min(100, yardLine));
}

/** The basketball leagues, which all share one court shape and feed shape. */

/**
 * Court location. The feed gives a spot in feet on a half court — across is
 * 0-50 and up the floor is 0-47, measured from the baseline the hoop sits on.
 * Anything outside that is the feed's "no location" sentinel.
 */
function courtX(x: number | undefined) {
  if (x == null || !Number.isFinite(x) || x < 0 || x > 50) return null;
  return (x / 50) * 100;
}

function courtY(y: number | undefined) {
  if (y == null || !Number.isFinite(y) || y < 0 || y > 47) return null;
  return (y / 47) * 100;
}

/** Rink location, normalised to 0-100 left-to-right. Only hockey publishes one we trust. */
const pct = (v: number | undefined) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : null);

function rinkX(sport: SportKey, x: number | undefined) {
  if (isHoops(sport)) return courtX(x);
  if (sport !== "nhl" || x == null || !Number.isFinite(x)) return null;
  return Math.max(0, Math.min(100, ((x + 100) / 200) * 100));
}

function rinkY(sport: SportKey, y: number | undefined) {
  if (isHoops(sport)) return courtY(y);
  if (sport !== "nhl" || y == null || !Number.isFinite(y)) return null;
  return Math.max(0, Math.min(100, ((42.5 - y) / 85) * 100));
}

/**
 * Basketball shot detail, read out of the play text the feed writes:
 * "makes 25-foot three point jumper (Caris LeVert assists)".
 */
function shotDetail(sport: SportKey, p: EspnPlay, text: string) {
  if (!isHoops(sport)) {
    return { shooting_play: null, shot_made: null, shot_distance: null, score_value: null, assist_name: null };
  }
  const shooting = Boolean(p.shootingPlay) || /\b(makes|misses)\b/i.test(text);
  const made = /\bmakes\b/i.test(text) ? true : /\bmisses\b/i.test(text) ? false : null;
  const feet = text.match(/(\d+)[- ]foot/i);
  const assist = text.match(/\(([^)]+?)\s+assists\)/i);
  return {
    shooting_play: shooting,
    shot_made: shooting ? made : null,
    shot_distance: feet?.[1] ? Number(feet[1]) : null,
    score_value: typeof p.scoreValue === "number" ? p.scoreValue : null,
    assist_name: assist?.[1] ?? null,
  };
}


/** Roles that describe who a play belongs to, best first. */
const LEAD_ROLES = ["scorer", "receiver", "rusher", "shooter", "batter", "pitcher", "passer"];

function leadAthlete(p: EspnPlay) {
  const involved = p.athletesInvolved?.[0];
  if (involved?.id) {
    return { id: involved.id, name: involved.displayName ?? involved.shortName ?? "", role: involved.position ?? "" };
  }
  const parts = p.participants ?? [];
  const best =
    LEAD_ROLES.map((role) => parts.find((x) => (x.type ?? "").toLowerCase() === role)).find(Boolean) ?? parts[0];
  if (!best?.athlete?.id) return null;
  return {
    id: best.athlete.id,
    name: best.athlete.displayName ?? best.athlete.shortName ?? "",
    role: best.type ?? "",
  };
}

export type BoxscoreAthlete = {
  id: string;
  name: string;
  shortName: string;
  role?: string;
  teamCode?: string;
  statGroup?: string;
};

function normalizedPersonName(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/gi, "")
    .toLowerCase();
}

function athleteTextAliases(athlete: BoxscoreAthlete) {
  const names = [athlete.name, athlete.shortName].filter(Boolean);
  const aliases = new Set(names.map(normalizedPersonName));
  for (const name of names) {
    const parts = name
      .replace(/\b(jr|sr|ii|iii|iv)\.?$/i, "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    const first = parts[0] ?? "";
    const last = parts.at(-1) ?? "";
    if (first && last) aliases.add(normalizedPersonName(`${first[0]}${last}`));
  }
  return [...aliases].filter((alias) => alias.length >= 4);
}

function athleteAppears(text: string, athlete: BoxscoreAthlete) {
  const normalizedText = normalizedPersonName(text);
  return athleteTextAliases(athlete).some((alias) => normalizedText.includes(alias));
}

function footballStatGroups(playType: string, text: string) {
  const words = `${playType} ${text}`.toLowerCase();
  if (/intercept|sack|fumble recovery|blocked/.test(words)) return ["defensive"];
  if (/reception|complete|incomplete|pass/.test(words)) return ["receiving", "passing"];
  if (/rush|run|scramble|kneel/.test(words)) return ["rushing"];
  if (/punt return|kickoff return/.test(words)) return ["returns"];
  if (/field goal|extra point|kickoff|punt/.test(words)) return ["kicking", "punting"];
  return [];
}

/**
 * Match feeds that only name athletes in prose back to the game roster.
 * Football descriptions put tacklers in parentheses, so offensive plays must
 * resolve against the possessing team and the text before that defender list.
 */
export function textLeadAthlete(
  text: string,
  athletes: BoxscoreAthlete[],
  options: { sport?: SportKey; teamCode?: string; playType?: string } = {},
) {
  const football = options.sport === "nfl" || options.sport === "ncaaf";
  const offenseText = football ? text.replace(/\s+\([^)]*\)\.?\s*$/, "") : text;
  const teamPool = options.teamCode
    ? athletes.filter((athlete) => athlete.teamCode === options.teamCode)
    : athletes;
  const pool = teamPool.length > 0 ? teamPool : athletes;
  const preferredGroups = football ? footballStatGroups(options.playType ?? "", offenseText) : [];
  const preferred = preferredGroups.flatMap((group) =>
    pool.filter((athlete) => athlete.statGroup?.toLowerCase() === group),
  );
  const match = preferred.find((athlete) => athleteAppears(offenseText, athlete))
    ?? pool.find((athlete) => athleteAppears(offenseText, athlete));
  return match ? { ...match, role: match.statGroup ?? "" } : null;
}

type FastPlayRow = import("./fast-live.server").FastPlay & Partial<Omit<import("./nba-feed").NbaPlay, keyof import("./fast-live.server").FastPlay>>;

interface NbaGameRow {
  home_code?: string | null;
  away_code?: string | null;
  home_name?: string | null;
  away_name?: string | null;
  status?: string | null;
}

/**
 * The general feed's roster for one game (athlete id, name, jersey, side), used
 * to put general-feed IDs and names on the NBA's / NHL's own plays. Read at most every
 * 5 minutes per game; every minute while a listed league player is unresolved.
 */
const espnRosterCache = new Map<string, { at: number; ttl: number; athletes: import("./nba-feed").EspnRosterAthlete[] }>();

async function espnRosterByJersey(sport: SportKey, externalId: string, codes: { home: string; away: string }) {
  const cached = espnRosterCache.get(externalId);
  if (cached && Date.now() - cached.at < cached.ttl) return cached.athletes;
  const json = await getJsonAny<{
    boxscore?: { players?: Array<{ homeAway?: string; team?: { abbreviation?: string }; statistics?: Array<{ athletes?: Array<{ athlete?: { id?: string; displayName?: string; jersey?: string } }> }> }> };
  }>(mirrors(`${feedPath(sport)}/summary`, `event=${encodeURIComponent(externalId)}`));
  if (!json) return cached?.athletes ?? [];
  const seen = new Set<string>();
  const athletes: import("./nba-feed").EspnRosterAthlete[] = [];
  for (const team of json.boxscore?.players ?? []) {
    const abbr = team.team?.abbreviation ?? "";
    const side = team.homeAway === "home" || team.homeAway === "away"
      ? team.homeAway
      : abbr && abbr === codes.home ? "home" : abbr && abbr === codes.away ? "away" : null;
    if (!side) continue;
    for (const group of team.statistics ?? []) {
      for (const row of group.athletes ?? []) {
        const a = row.athlete;
        if (!a?.id || seen.has(a.id)) continue;
        seen.add(a.id);
        athletes.push({ id: a.id, name: a.displayName ?? "", jersey: a.jersey ?? "", side });
      }
    }
  }
  if (espnRosterCache.size > 200) espnRosterCache.clear();
  espnRosterCache.set(externalId, { at: Date.now(), ttl: 300_000, athletes });
  return athletes;
}

/**
 * NBA / NHL plays from the league's own feed (seconds after the whistle
 * instead of ~30-45 s), rewritten by nba-feed.ts / nhl-feed.ts into the
 * general feed's wording, fields and athlete IDs. "skip" = another refresh
 * holds this game's turn right now. null = unavailable (caller falls back to
 * the general feed).
 */
async function syncLeaguePlays(
  sport: "nba" | "nhl",
  db: Awaited<ReturnType<typeof admin>>,
  externalId: string,
  feedId: string,
  row: NbaGameRow,
): Promise<FastPlayRow[] | null | "skip"> {
  // The league feed only takes a game over from tip-off / puck drop. A game
  // already under way (or finished) on the general feed stays there: play
  // numbers differ between the feeds, and alerts, Moments and graded plays are
  // keyed by them, so switching mid-game could re-send alerts. The same rule
  // keeps a game that fell back to the general feed (leagueFeedStalled) there
  // for the rest of the night. A play or two from the general feed is fine.
  const playCount = async (league: boolean) => {
    const q = db.from("game_plays").select("id", { count: "exact", head: true }).eq("sport", sport).eq("external_game_id", externalId);
    const { count } = await (league ? q.eq("source", "league") : q.neq("source", "league"));
    return count ?? 0;
  };
  if ((await playCount(true)) === 0 && (await playCount(false)) > 3) return null;
  // The league's file is shared by every viewer of the game: one read every
  // 2 s per game, whoever is watching (the NBA's rate-limits hard bursts).
  const { claimRefresh } = await import("./shared-refresh.server");
  if (!await claimRefresh(`feed-${sport}-pbp:${externalId}`, 2000)) return "skip";

  const codes = { home: row.home_code ?? "", away: row.away_code ?? "" };
  // Stored names are the general feed's short names ("Celtics", "Maple Leafs").
  const names = { home: (row.home_name ?? "").trim(), away: (row.away_name ?? "").trim() };
  const fast = await import("./fast-live.server");
  const markUnresolved = (people: Map<number, { id: string | null }>) => {
    // A league player with no general-feed match: look again in a minute
    // (late call-ups appear in the general box score late).
    if ([...people.values()].some((p) => p.id === null)) {
      const c = espnRosterCache.get(externalId);
      if (c) c.ttl = 60_000;
    }
  };

  if (sport === "nba") {
    const feed = await fast.fetchNbaFeed(feedId).catch(() => null);
    if (!feed) return null;
    const { bridgeNbaRoster, buildNbaPlays } = await import("./nba-feed");
    const espn = await espnRosterByJersey(sport, externalId, codes).catch(() => []);
    const { people, sideOfTeam } = bridgeNbaRoster(feed.box, espn);
    markUnresolved(people);
    const plays = buildNbaPlays(feed.actions, { people, sideOfTeam, codes, names });
    return identityOk(sport, externalId, plays) ? plays : null;
  }

  const feed = await fast.fetchNhlFeed(feedId).catch(() => null);
  if (!feed) return null;
  const { bridgeNhlRoster, buildNhlPlays } = await import("./nhl-feed");
  const espn = await espnRosterByJersey(sport, externalId, codes).catch(() => []);
  const { people, sideOfTeam } = bridgeNhlRoster(feed, espn);
  markUnresolved(people);
  const plays = buildNhlPlays(feed, { people, sideOfTeam, codes, names });
  return identityOk(sport, externalId, plays) ? plays : null;
}

/**
 * Guard for the jersey bridge: if most named players on the league feed's
 * plays didn't resolve to a general-feed athlete ID (headshots, stat lines,
 * Moments and fantasy marks all key on it), keep the game on the general feed.
 */
function identityOk(sport: SportKey, externalId: string, plays: FastPlayRow[]) {
  if (plays.length === 0) return false;
  const named = plays.filter((p) => p.athleteName);
  if (named.length < 5) return true;
  const resolved = named.filter((p) => p.athleteId).length;
  if (resolved / named.length >= 0.6) return true;
  console.warn(`[scores] ${sport} league feed: only ${resolved}/${named.length} players matched, staying on the general feed`, externalId);
  return false;
}

/** A live NBA/NHL game whose newest league-feed play is 3+ minutes old. */
async function leagueFeedStalled(db: Awaited<ReturnType<typeof admin>>, sport: SportKey, externalId: string) {
  if (sport !== "nba" && sport !== "nhl") return false;
  const [{ data: game }, { data: last }] = await Promise.all([
    db.from("sport_games").select("status").eq("sport", sport).eq("external_id", externalId).maybeSingle(),
    db.from("game_plays").select("created_at").eq("sport", sport).eq("external_game_id", externalId).eq("source", "league")
      .order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (game?.status !== "in" || !last?.created_at) return false;
  return Date.now() - new Date(last.created_at as string).getTime() > 180_000;
}


/**
 * Play-by-play straight from the league's own feed, when it publishes readable
 * play text. Returns false when that path is unavailable so the caller falls
 * back to the general feed.
 */
async function syncFastPlays(sport: SportKey, externalId: string) {
  const { hasFastPlays, fetchFastPlays } = await import("./fast-live.server");
  if (!hasFastPlays(sport)) return false;
  const db = await admin();
  const { data: row } = await db
    .from("sport_games")
    .select("feed_id, home_code, away_code, home_name, away_name, status")
    .eq("sport", sport)
    .eq("external_id", externalId)
    .maybeSingle();
  const feedId = row?.feed_id as string | null | undefined;
  if (!feedId) return false;

  let plays: FastPlayRow[] | null;
  if (sport === "nba" || sport === "nhl") {
    const league = await syncLeaguePlays(sport, db, externalId, feedId, row as NbaGameRow);
    if (league === "skip") return true;
    plays = league;
  } else {
    plays = await fetchFastPlays(
      sport,
      feedId,
      (row?.home_code as string) ?? "",
      (row?.away_code as string) ?? "",
    ).catch(() => null);
  }
  if (!plays || plays.length === 0) return false;

  const season = new Date().getFullYear();
  const rows = plays.map((p) => ({
    sport,
    competition: "",
    external_game_id: externalId,
    season,
    week: null,
    sequence: p.sequence,
    period: p.period,
    period_label: p.periodLabel,
    clock: p.clock,
    team: p.team,
    play_type: p.playType,
    text: p.text,
    is_scoring: p.isScoring,
    is_turnover: p.isTurnover,
    home_score: p.homeScore,
    away_score: p.awayScore,
    drive_id: null,
    wallclock: p.wallclock ?? null,
    athlete_id: p.athleteId,
    athlete_name: p.athleteName,
    athlete_role: p.athleteRole,
    shooting_play: p.shootingPlay ?? null,
    shot_made: p.shotMade ?? null,
    shot_distance: p.shotDistance ?? null,
    score_value: p.scoreValue ?? null,
    assist_name: p.assistName ?? null,
    coord_x: p.coordX ?? null,
    coord_y: p.coordY ?? null,
    source: "league",
  }));
  const { onlyChanged, rememberWritten } = await import("./write-diff.server");
  const PLAY_KEYS = ["sport", "competition", "external_game_id", "sequence"] as const;
  const changed = await onlyChanged(db, "game_plays", rows, { keys: PLAY_KEYS, scope: { sport, competition: "", external_game_id: externalId } });
  if (changed.length > 0) {
    const { error } = await db
      .from("game_plays")
      .upsert(changed, { onConflict: "sport,competition,external_game_id,sequence" });
    if (error) {
      console.error("[scores] fast play write failed", error.message);
      return false;
    }
    rememberWritten("game_plays", changed, { keys: PLAY_KEYS });
  }
  // The general feed lists this sport pitch by pitch, so any row it left behind
  // would read as a second, jumbled copy of the same game. Only those rows are
  // removed — never rows this feed wrote, so two overlapping refreshes can
  // never delete each other's plays.
  await db
    .from("game_plays")
    .delete()
    .eq("sport", sport)
    .eq("external_game_id", externalId)
    .neq("source", "league");
  return true;
}

async function syncUfcFightNotes(externalId: string) {
  const db = await admin();
  const { data: row } = await db
    .from("sport_games")
    .select("game_date, away_name, home_name, away_record, home_record, status, status_detail, period, clock, spread, broadcast")
    .eq("sport", "ufc")
    .eq("external_id", externalId)
    .maybeSingle();
  if (!row) return { ok: false, plays: 0 };

  const date = (row.game_date as string) || easternDayKey();
  const events = await fetchScoreboard("ufc", date.replaceAll("-", "")).catch(() => null);
  const comp = events?.flatMap((e) => e.competitions ?? []).find((c) => c.id === externalId);
  const details = comp?.details ?? [];
  const fighters = comp?.competitors ?? [];
  const winner = fighters.find((f) => f.winner);
  const method = Array.isArray(details)
    ? details
        .map((d: unknown) => {
          if (typeof d === "string") return d;
          if (!d || typeof d !== "object") return "";
          const rec = d as Record<string, unknown>;
          return String(rec["displayValue"] ?? rec["text"] ?? rec["type"] ?? "");
        })
        .filter(Boolean)
        .join(" · ")
    : "";
  // Round-by-round events (round start/end, knockdowns, takedowns, submission
  // attempts) from ESPN's core play list, each tied to the fighter by athlete id.
  const eventId = events?.find((e) => (e.competitions ?? []).some((c) => c.id === externalId))?.id;
  const byId = new Map(fighters.map((f) => [String(f.athlete?.id ?? f.id ?? ""), f] as const));
  const core = eventId && row.status !== "pre"
    ? await getJson<{ items?: Array<Record<string, any>> }>(
        `https://sports.core.api.espn.com/v2/sports/mma/leagues/ufc/events/${encodeURIComponent(eventId)}/competitions/${encodeURIComponent(externalId)}/plays?lang=en&limit=300`,
        5_000,
      ).catch(() => null)
    : null;
  const refId = (v: unknown) => String((v as { $ref?: string } | undefined)?.$ref ?? "").match(/athletes\/(\d+)/)?.[1] ?? "";
  const playLines = (core?.items ?? []).flatMap((p, i) => {
    const type = String(p["type"]?.text ?? "").trim();
    if (!type) return [];
    const parts = (p["participants"] as Array<{ athlete?: unknown }> | undefined) ?? [];
    const aid = refId(parts[0]?.athlete) || refId(p["athlete"]) || "";
    const who = aid ? byId.get(aid) : undefined;
    const round = Number(p["period"]?.number ?? 0) || 0;
    const clock = String(p["clock"]?.displayValue ?? "");
    const text = String(p["text"] ?? p["shortText"] ?? "").trim() || (who ? `${type} — ${fighterName(who)}` : type);
    return [{ sequence: i + 2, text, type, athlete: who ?? null, round, clock: clock === "-" ? "" : clock }];
  });

  const lines = [
    {
      sequence: 1,
      text: `${row.away_name as string} vs ${row.home_name as string}${row.spread ? ` · ${row.spread as string}` : ""}`,
      type: "Fight card",
      athlete: null as EspnCompetitor | null,
      round: 0,
      clock: "",
    },
    ...playLines,
    winner
      ? {
          // Always the newest row, above every round event.
          sequence: 9999,
          text: `${fighterName(winner)} wins${method ? ` · ${method}` : row.status_detail ? ` · ${row.status_detail as string}` : ""}`,
          type: "Result",
          athlete: winner,
          round: (row.period as number) ?? 0,
          clock: (row.clock as string) ?? "",
        }
      : null,
  ].filter(Boolean) as Array<{ sequence: number; text: string; type: string; athlete: EspnCompetitor | null; round: number; clock: string }>;

  const rows = lines.map((line) => ({
    sport: "ufc",
    external_game_id: externalId,
    season: new Date(date).getFullYear() || new Date().getFullYear(),
    week: null,
    sequence: line.sequence,
    period: line.round,
    period_label: line.round ? `R${line.round}` : "",
    clock: line.clock,
    team: line.athlete ? fighterName(line.athlete) : "",
    play_type: line.type,
    text: line.text,
    is_scoring: line.type === "Result" || /knockdown|submission(?! attempt)/i.test(line.type),
    is_turnover: false,
    home_score: 0,
    away_score: 0,
    drive_id: null,
    wallclock: null,
    athlete_id: line.athlete?.athlete?.id ?? line.athlete?.id ?? null,
    athlete_name: line.athlete ? fighterName(line.athlete) : null,
    athlete_role: line.type,
    source: "espn",
  }));
  if (rows.length === 0) return { ok: true, plays: 0 };
  const { error } = await db.from("game_plays").upsert(rows, { onConflict: "sport,external_game_id,sequence" });
  if (error) {
    console.error("[scores] ufc note write failed", error.message);
    return { ok: false, plays: 0 };
  }
  // Earlier versions stored the result as row 2; keep only the current one.
  if (winner) await db.from("game_plays").delete().eq("sport", "ufc").eq("external_game_id", externalId).eq("play_type", "Result").neq("sequence", 9999);
  return { ok: true, plays: rows.length };
}

/** ESPN's core play list ("basketball/nba" -> core v2), normalised to the summary's play shape. */
async function fetchCorePlays(path: string, eventId: string): Promise<EspnPlay[] | null> {
  const [group, league] = path.split("/");
  if (!group || !league || path.split("/").length !== 2) return null;
  const id = encodeURIComponent(eventId);
  const json = await getJson<{ items?: Array<Record<string, unknown>> }>(
    `https://sports.core.api.espn.com/v2/sports/${group}/leagues/${league}/events/${id}/competitions/${id}/plays?limit=1000`,
    4_000,
  ).catch(() => null);
  const refId = (v: unknown, kind: string) => {
    const ref = (v as { $ref?: string; id?: string } | undefined);
    return ref?.id ?? ref?.$ref?.match(new RegExp(`/${kind}/(\\d+)`))?.[1];
  };
  return (json?.items ?? []).flatMap((it) => {
    if (it["valid"] === false) return [];
    const parts = (it["participants"] as Array<{ type?: string; athlete?: unknown }> | undefined) ?? [];
    const start = it["start"] as Record<string, unknown> | undefined;
    const end = it["end"] as Record<string, unknown> | undefined;
    const teamId = refId(it["team"], "teams");
    const startTeam = start ? refId(start["team"], "teams") : undefined;
    const play = {
      ...(it as EspnPlay),
      ...(teamId ? { team: { id: teamId } } : {}),
      participants: parts.flatMap((x) => {
        const aid = refId(x.athlete, "athletes");
        return aid ? [{ ...(x.type ? { type: x.type } : {}), athlete: { id: aid } }] : [];
      }),
      ...(start ? { start: { ...(start as EspnPlay["start"]), ...(startTeam ? { team: { id: startTeam } } : {}) } } : {}),
      ...(end ? { end: end as EspnPlay["end"] } : {}),
    };
    return [play as EspnPlay];
  });
}

/** Guard against the same game being pulled many times a second. */
const lastPlaySync = new Map<string, number>();
const inFlightPlaySync = new Map<string, Promise<{ ok: boolean; plays: number }>>();
const PLAY_SYNC_MIN_MS = 1_000;


/**
 * Collect the play-by-play for a single game. Idempotent by feed sequence.
 *
 * Many screens can watch the same game at once, so repeat calls within a
 * couple of seconds share one pull instead of racing each other.
 */
export async function syncPlays(sport: SportKey, externalId: string, competition = "") {
  const key = `${sport}:${competition}:${externalId}`;
  const pending = inFlightPlaySync.get(key);
  if (pending) return pending;
  const last = lastPlaySync.get(key) ?? 0;
  if (Date.now() - last < PLAY_SYNC_MIN_MS) return { ok: true, plays: 0 };
  const run = (async () => {
    const { claimRefresh } = await import("./shared-refresh.server");
    if (!await claimRefresh(`feed-plays:${sport}:${normalizeCompetition(sport, competition)}:${externalId}`, 1000)) return { ok: true, plays: 0 };
    return runPlaySync(sport, externalId, competition);
  })().finally(() => {
    lastPlaySync.set(key, Date.now());
    inFlightPlaySync.delete(key);
  });
  inFlightPlaySync.set(key, run);
  return run;
}

async function runPlaySync(sport: SportKey, externalId: string, competition = "") {
  if (sport === "ufc") return syncUfcFightNotes(externalId);
  const { hasFastPlays } = await import("./fast-live.server");
  if (hasFastPlays(sport)) {

    // This league's own feed is the only source we mix into its games: the
    // general feed lists the same game at a different level of detail, so
    // falling back mid-game would double up the feed.
    const ok = await syncFastPlays(sport, externalId).catch(() => false);
    if (ok) return { ok, plays: 1 };
    // Older games were never matched to that feed, so nothing would ever be
    // stored for them. The general feed is safe here precisely because the
    // league feed wrote nothing that could be doubled up.
    const db = await admin();
    const { count } = await db
      .from("game_plays")
      .select("id", { count: "exact", head: true })
      .eq("sport", sport)
      .eq("external_game_id", externalId)
      .eq("source", "league");
    if ((count ?? 0) > 0) {
      // NBA/NHL: if the league feed has gone quiet on a live game for 3 minutes and
      // still isn't answering, hand the game back to the general feed rather
      // than freezing it. Its plays are replaced wholesale, so the two feeds
      // never mix.
      if (!(await leagueFeedStalled(db, sport, externalId))) return { ok: false, plays: 0 };
      console.warn(`[scores] ${sport} league feed stalled, back to general feed`, externalId);
      await db.from("game_plays").delete().eq("sport", sport).eq("external_game_id", externalId).eq("source", "league");
    }
  }

  const [json, corePlays] = await Promise.all([getJsonAny<{
    plays?: EspnPlay[];
    drives?: { previous?: Array<{ id?: string; team?: { abbreviation?: string }; plays?: EspnPlay[] }>; current?: { id?: string; team?: { abbreviation?: string }; plays?: EspnPlay[] } };
    boxscore?: {
      players?: Array<{
        team?: { abbreviation?: string };
        statistics?: Array<{
          name?: string;
          athletes?: Array<{
            athlete?: { id?: string; displayName?: string; shortName?: string };
          }>;
        }>;
      }>;
    };
    header?: {
      season?: { year?: number };
      week?: number;
      competitions?: Array<{ competitors?: Array<{ id?: string; team?: { abbreviation?: string } }>; status?: { type?: { state?: string } } }>;
    };
  }>(mirrors(`${feedPath(sport, competition)}/summary`, `event=${encodeURIComponent(externalId)}`)),
    fetchCorePlays(feedPath(sport, competition), externalId)]);
  if (!json) return { ok: false, plays: 0 };
  // While the fresh-copy switch is off, sample live games side by side (at most
  // one sample every 15 s app-wide, after the response is sent).
  if (json.header?.competitions?.[0]?.status?.type?.state === "in") {
    const { runInBackground } = await import("./background.server");
    const path = feedPath(sport, competition);
    const [group, league] = path.split("/");
    const useCore = Math.random() < 0.5 && Boolean(group && league) && path.split("/").length === 2;
    runInBackground(async () => {
      const { sampleEspnFresh } = await import("./espn-fresh.server");
      const { englishSportsUrl } = await import("./sports-language");
      const { summaryPlayCount, corePlayCount } = await import("./espn-fresh");
      const id = encodeURIComponent(externalId);
      if (useCore) {
        await sampleEspnFresh("core", englishSportsUrl(`https://sports.core.api.espn.com/v2/sports/${group}/leagues/${league}/events/${id}/competitions/${id}/plays?limit=1000`), corePlayCount);
      } else {
        await sampleEspnFresh("summary", englishSportsUrl(`https://site.api.espn.com/apis/site/v2/sports/${path}/summary?event=${id}`), summaryPlayCount);
      }
    });
  }
  // The core play list is the same ESPN feed, published several plays sooner.
  // Index-ordered sports take it whole only when it extends the summary's list
  // exactly; sequence-numbered (football) feeds just gain the newer plays.
  if (corePlays && corePlays.length > 0) {
    if (!json.drives) {
      const site = json.plays ?? [];
      const prefix = corePlays.length >= site.length && site.every((p, i) => p.id === corePlays[i]?.id);
      if (prefix && corePlays.length > site.length) json.plays = [...site, ...corePlays.slice(site.length)];
    } else {
      const seen = new Set<string>();
      for (const d of [...(json.drives.previous ?? []), ...(json.drives.current ? [json.drives.current] : [])]) for (const p of d.plays ?? []) seen.add(String(p.sequenceNumber ?? p.id));
      const max = Math.max(0, ...[...seen].map(Number).filter(Number.isFinite));
      const extra = corePlays.filter((p) => !seen.has(String(p.sequenceNumber ?? p.id)) && Number(p.sequenceNumber) > max);
      if (extra.length > 0) json.plays = [...(json.plays ?? []), ...extra];
    }
  }

  const teamById = new Map<string, string>();
  for (const c of json.header?.competitions?.[0]?.competitors ?? []) {
    if (c.id && c.team?.abbreviation) teamById.set(c.id, c.team.abbreviation);
  }

  const season = json.header?.season?.year ?? new Date().getFullYear();
  const week = json.header?.week ?? null;
  const boxscoreAthletes = Array.from(
    new Map(
      (json.boxscore?.players ?? [])
        .flatMap((team) => (team.statistics ?? []).map((group) => ({ team, group })))
        .flatMap(({ team, group }) => (group.athletes ?? []).map((row) => ({ team, group, athlete: row.athlete })))
        .flatMap(({ team, group, athlete }) => {
          if (!athlete?.id || !athlete.displayName) return [];
          return [[`${athlete.id}:${group.name ?? ""}`, {
            id: athlete.id,
            name: athlete.displayName,
            shortName: athlete.shortName ?? athlete.displayName,
            teamCode: team.team?.abbreviation ?? "",
            statGroup: group.name ?? "",
          }] as const];
        }),
    ).values(),
  );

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
  // While the game runs, the feed can publish a play (type, clock, team) a beat
  // before its sentence. Keep those so the card frame shows at once; the text
  // lands on the same row with the next pull. Finished games drop them.
  const inProgress = json.header?.competitions?.[0]?.status?.type?.state === "in";
  const rows = flat.flatMap(({ play: p, driveId, driveTeam }, index) => {
    const sequence = useIndex ? index + 1 : Number(p.sequenceNumber ?? p.id ?? NaN);
    if (!Number.isFinite(sequence)) return [];
    // Soccer's list carries every touch; keep the moments (numbering stays the feed's position).
    if (sport === "soccer" && !isSoccerFeedPlay(p.type?.text ?? "", p.text ?? "")) return [];
    const teamId = p.team?.id ?? p.start?.team?.id ?? "";
    const text = p.text ?? p.shortText ?? "";
    if (!text && !(inProgress && p.type?.text && !useIndex)) return [];
    const teamCode = teamById.get(teamId) ?? p.team?.abbreviation ?? driveTeam;
    const directAthlete = leadAthlete(p);
    const directDetails = directAthlete?.id
      ? boxscoreAthletes.find((candidate) => candidate.id === directAthlete.id)
      : undefined;
    const athlete = directAthlete
      ? {
          ...directAthlete,
          name: directAthlete.name || directDetails?.name || "",
          role: directAthlete.role || directDetails?.statGroup || "",
        }
      : textLeadAthlete(text, boxscoreAthletes, {
          sport,
          teamCode,
          playType: p.type?.text ?? "",
        });
    return [
      {
        sport,
        competition: scopeCompetition(sport, competition),
        external_game_id: externalId,
        season,
        week,
        sequence,
        period: p.period?.number ?? 0,
        period_label: p.period?.displayValue ?? "",
        clock: p.clock?.displayValue ?? "",
        team: teamCode,
        play_type: p.type?.text ?? "",
        text,
        is_scoring: Boolean(p.scoringPlay),
        is_turnover: TURNOVER.test(text),
        home_score: p.homeScore ?? 0,
        away_score: p.awayScore ?? 0,
        drive_id: driveId,
        wallclock: p.wallclock ?? null,
        athlete_id: athlete?.id ?? null,
        athlete_name: athlete?.name ?? null,
        athlete_role: athlete?.role ?? null,
        down_distance: p.start?.downDistanceText ?? p.start?.shortDownDistanceText ?? null,
        yard_line: p.start?.possessionText ?? null,
        start_pct: fieldPct(p.start?.yardLine),
        end_pct: fieldPct(p.end?.yardLine),
        coord_x: sport === "soccer" ? pct(p.fieldPositionX) : rinkX(sport, p.coordinate?.x),
        coord_y: sport === "soccer" ? pct(p.fieldPositionY) : rinkY(sport, p.coordinate?.y),
        ...shotDetail(sport, p, text),

      },
    ];
  });

  if (rows.length === 0) return { ok: true, plays: 0 };
  // Some college feeds repeat a sequence number inside one pull; a batch that
  // carries the same key twice is rejected outright, so keep the last copy.
  const unique = Array.from(new Map(rows.map((r) => [r.sequence, r])).values());
  const db = await admin();
  // Only plays that are new or were corrected — re-saving the whole feed every
  // few seconds was one of the heaviest loads on game days (and it sent an
  // update event to every open game page for plays that hadn't changed).
  const { onlyChanged, rememberWritten } = await import("./write-diff.server");
  const PLAY_KEYS = ["sport", "competition", "external_game_id", "sequence"] as const;
  const first = unique[0]!;
  const changed = await onlyChanged(db, "game_plays", unique, {
    keys: PLAY_KEYS,
    scope: { sport: first.sport, competition: first.competition, external_game_id: first.external_game_id },
  });
  if (changed.length === 0) return { ok: true, plays: rows.length };
  const { error } = await db
    .from("game_plays")
    .upsert(changed, { onConflict: "sport,competition,external_game_id,sequence" });
  if (error) {
    console.error("[scores] play write failed", error.message);
    return { ok: false, plays: 0 };
  }
  rememberWritten("game_plays", changed, { keys: PLAY_KEYS });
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
  athleteId: string;
  athleteName: string;
  athleteRole: string;
  /** Football only: "2nd & 7" and "DET 34". */
  downDistance: string;
  yardLine: string;
  /** 0-100 across the field, away end zone to home end zone. */
  startPct: number | null;
  endPct: number | null;
  /** Rink/court location, 0-100 each way, when the feed carries one. */
  coordX: number | null;
  coordY: number | null;
  /** Basketball only. */
  shootingPlay: boolean;
  shotMade: boolean | null;
  shotDistance: number | null;
  scoreValue: number | null;
  assistName: string;

}

/**
 * Every play's score in game order, few columns: the Game tab's flow (differential, leads, runs) needs the whole
 * game, but the feed only loads the newest 100 plays of a live game (Dec 21, 2026: a "74-22 run" from that gap).
 * Newest 1,000 rows; game-flow.ts starts from the first one when a long game has more.
 */
export async function listScoreSeries(sport: SportKey, externalId: string, competition = "") {
  const db = await publicDb();
  const { data } = await db
    .from("game_plays")
    .select("sequence, period, clock, team, home_score, away_score")
    .eq("sport", sport)
    .eq("competition", scopeCompetition(sport, competition))
    .eq("external_game_id", externalId)
    .order("sequence", { ascending: false })
    .limit(1000);
  return (data ?? [])
    .map((p) => ({
      sequence: Number(p.sequence),
      period: (p.period as number) ?? 0,
      clock: (p.clock as string) ?? "",
      team: (p.team as string) ?? "",
      homeScore: (p.home_score as number) ?? 0,
      awayScore: (p.away_score as number) ?? 0,
    }))
    .reverse();
}

const PLAY_COLUMNS =
  "sequence, period, period_label, clock, team, play_type, text, is_scoring, is_turnover, home_score, away_score, athlete_id, athlete_name, athlete_role, down_distance, yard_line, start_pct, end_pct, coord_x, coord_y, shooting_play, shot_made, shot_distance, score_value, assist_name";

/**
 * Newest plays first. With `afterSequence`, only plays newer than that come
 * back, plus the latest 10 so recent corrections still reach the screen.
 */
export async function listGamePlays(
  sport: SportKey,
  externalId: string,
  limit = 80,
  competition = "",
  afterSequence?: number,
): Promise<FeedPlayRow[]> {
  const db = await publicDb();
  const base = () => {
    const q = db
      .from("game_plays")
      .select(PLAY_COLUMNS)
      .eq("sport", sport)
      .eq("competition", scopeCompetition(sport, competition))
      .eq("external_game_id", externalId);
    // Soccer matches stored before the feed filter hold every touch; read only the moments.
    return (sport === "soccer" ? q.or(SOCCER_FEED_OR) : q).order("sequence", { ascending: false });
  };
  type PlayDbRow = NonNullable<Awaited<ReturnType<typeof base>>["data"]>[number];
  let data: PlayDbRow[] | null;
  if (afterSequence !== undefined && Number.isFinite(afterSequence)) {
    const [newer, latest] = await Promise.all([
      base().gt("sequence", afterSequence).limit(Math.min(600, Math.max(1, limit))),
      base().limit(10),
    ]);
    const bySeq = new Map<number, PlayDbRow>();
    for (const p of [...(newer.data ?? []), ...(latest.data ?? [])]) bySeq.set(Number(p.sequence), p);
    data = [...bySeq.values()].sort((a, b) => Number(b.sequence) - Number(a.sequence));
  } else {
    ({ data } = await base().limit(Math.min(600, Math.max(1, limit))));
  }
  if (sport === "soccer") data = (data ?? []).filter((p) => isSoccerFeedPlay(String(p.play_type ?? ""), String(p.text ?? "")));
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
    athleteId: (p.athlete_id as string | null) ?? "",
    athleteName: (p.athlete_name as string | null) ?? "",
    athleteRole: (p.athlete_role as string | null) ?? "",
    downDistance: (p.down_distance as string | null) ?? "",
    yardLine: (p.yard_line as string | null) ?? "",
    startPct: (p.start_pct as number | null) ?? null,
    endPct: (p.end_pct as number | null) ?? null,
    coordX: (p.coord_x as number | null) ?? null,
    coordY: (p.coord_y as number | null) ?? null,
    shootingPlay: Boolean(p.shooting_play),
    shotMade: (p.shot_made as boolean | null) ?? null,
    shotDistance: (p.shot_distance as number | null) ?? null,
    scoreValue: (p.score_value as number | null) ?? null,
    assistName: (p.assist_name as string | null) ?? "",

  }));
}

/** Run promises with a cap so one slow upstream call cannot stall a pass. */
async function pooled<T, R>(items: T[], size: number, run: (item: T) => Promise<R>) {
  const results: Array<R | null> = [];
  for (let i = 0; i < items.length; i += size) {
    results.push(...await Promise.all(items.slice(i, i + size).map((item) => run(item).catch(() => null))));
  }
  return results.filter((result): result is R => result !== null);
}

/**
 * Live pass: refresh every league's board in parallel and pull play-by-play
 * only for games actually in progress. Finished games are left alone, which is
 * what keeps a pass inside its time budget.
 *
 * `liveOnly` passes skip the full schedule read and only touch the fast
 * score/play sources, which is what lets the collector repeat every couple of
 * seconds while games are running.
 */
export async function collectLiveSports(dates: string[], sports: SportKey[], liveOnly = false) {
  const { hasFastScores } = await import("./fast-live.server");
  return pooled(sports, 1, async (sport) => {
      let wrote = 0;
      let feedOk = false;
      if (liveOnly && hasFastScores(sport)) {
        const patched = await Promise.all(dates.map((d) => overlayFastLive(sport, d).catch(() => 0)));
        wrote = patched.reduce((n, x) => n + x, 0);
        feedOk = true;
      } else {
        const synced = await Promise.all(
          dates.map((d) => syncScoreboard(sport, d).catch(() => ({ ok: false, games: 0 }))),
        );
        wrote = synced.reduce((n, s) => n + (s?.games ?? 0), 0);
        feedOk = synced.some((s) => s?.ok);
      }

      const db = await admin();
      const { data } = await db
        .from("sport_games")
        .select("external_id, game_date, competition")
        .eq("sport", sport)
        .in("game_date", dates)
        .eq("status", "in");
      const rows = (data ?? []).slice(0, 20);
      const ids = rows.map((r) => r.external_id as string);
      // Each soccer match reads its own league's feed (the default path is the Premier League).
      await pooled(rows, 3, (r) => syncPlays(sport, r.external_id as string, (r.competition as string) ?? ""));
      return {
        sport,
        live: ids.length,
        wrote,
        feedOk,
        liveDates: [...new Set(rows.map((r) => r.game_date as string))],
      };
    });
}

/**
 * Re-read live games nobody else refreshes: other soccer leagues and college
 * divisions (refresh-scores only reads each sport's default board) and games
 * from before yesterday. They were stored as "in" when someone opened them and
 * otherwise stayed "live" forever, which also tripped the stale-scores alert.
 * A game still "in" two or more days later, after its board was re-read, is
 * marked final so it stops showing as live.
 */
export async function sweepStaleLive(now = Date.now(), maxBoards = 6) {
  const { staleBoards, abandonedLive } = await import("./stale-live");
  const db = await admin();
  const { data } = await db
    .from("sport_games")
    .select("sport, competition, game_date, external_id")
    .eq("status", "in")
    .lt("updated_at", new Date(now - 5 * 60_000).toISOString())
    .order("game_date")
    .limit(200);
  const rows = (data ?? []) as Array<{ sport: string; competition: string | null; game_date: string; external_id: string }>;
  const live = rows.filter((r) => !isEventSport(r.sport));
  if (live.length === 0) return { stale: 0, boards: 0, closed: 0 };

  const targets = staleBoards(live, maxBoards);
  const read = await pooled(targets, 2, async (t) => {
    const res = await syncScoreboard(t.sport as SportKey, t.date, t.competition).catch(() => ({ ok: false, games: 0 }));
    return res.ok ? `${t.sport}|${t.competition}|${t.date}` : null;
  });
  const readOk = new Set(read.filter((k): k is string => k !== null));

  // Games their board didn't refresh (left off that board, or the board read failed): ask
  // each game's own summary. Cory got "2 of 8 live games haven't updated" pushes on busy
  // nights from games like these; a game that really ended gets its final score here.
  const fresh = new Date(now - 60_000).toISOString();
  const { data: left } = await db
    .from("sport_games")
    .select("sport, competition, game_date, external_id")
    .eq("status", "in")
    .lt("updated_at", fresh)
    .gte("game_date", easternDayKey(new Date(now), -1))
    .limit(8);
  const direct = await pooled(((left ?? []) as typeof rows).filter((r) => !isEventSport(r.sport)), 3, async (r) => {
    const row = await gameRowById(r.sport as SportKey, r.external_id, r.competition ?? "").catch(() => null);
    if (!row) return 0;
    return writeGames([row]).then(() => 1, () => 0);
  });

  // Only close out games whose board answered and still left them "in".
  const { data: still } = await db
    .from("sport_games")
    .select("sport, competition, game_date, external_id")
    .eq("status", "in")
    .lt("updated_at", new Date(now - 5 * 60_000).toISOString())
    .lte("game_date", easternDayKey(new Date(now), -2))
    .limit(200);
  const old = abandonedLive((still ?? []) as typeof rows, easternDayKey(new Date(now)))
    .filter((r) => readOk.has(`${r.sport}|${r.competition ?? ""}|${r.game_date}`));
  for (const r of old) {
    await db
      .from("sport_games")
      .update({ status: "post", updated_at: new Date(now).toISOString() })
      .eq("sport", r.sport)
      .eq("competition", r.competition ?? "")
      .eq("external_id", r.external_id)
      .eq("status", "in");
  }
  return { stale: live.length, boards: readOk.size, direct: direct.reduce((a: number, n) => a + n, 0), closed: old.length };
}

/* -------------------------------------------------------------- standings */

interface StandingsEntry {
  team?: { abbreviation?: string; displayName?: string; shortDisplayName?: string; logos?: Array<{ href?: string }> };
  stats?: Array<{ name?: string; value?: number; displayValue?: string; summary?: string }>;
}

interface StandingsNode {
  name?: string;
  standings?: { entries?: StandingsEntry[] };
  children?: StandingsNode[];
}

export interface StandingsRow {
  sport: SportKey;
  group: string;
  parentGroup: string;
  code: string;
  name: string;
  logo: string;
  wins: number;
  losses: number;
  ties: number;
  otLosses: number;
  winPct: number;
  gamesBack: string;
  streak: string;
  pointsFor: number;
  pointsAgainst: number;
  differential: string;
  conferenceRecord: string;
  rank: number | null;
  position: number;
}

function statOf(entry: StandingsEntry, name: string) {
  return entry.stats?.find((s) => s.name === name);
}

function num(entry: StandingsEntry, name: string) {
  const s = statOf(entry, name);
  return typeof s?.value === "number" ? s.value : Number(s?.displayValue ?? 0) || 0;
}

function text(entry: StandingsEntry, name: string) {
  const s = statOf(entry, name);
  return s?.displayValue ?? s?.summary ?? "";
}

/** Walk the nested conference/division tree down to the leaves that hold teams. */
function flattenStandings(node: StandingsNode, parent: string, out: Array<{ group: string; parent: string; entries: StandingsEntry[] }>) {
  const entries = node.standings?.entries ?? [];
  if (entries.length > 0) out.push({ group: node.name ?? "", parent, entries });
  for (const child of node.children ?? []) flattenStandings(child, node.name ?? parent, out);
  return out;
}

async function collegeRanks(sport: SportKey = "ncaaf"): Promise<Map<string, number>> {
  const json = await getJsonAny<{
    rankings?: Array<{ type?: string; ranks?: Array<{ current?: number; team?: { abbreviation?: string } }> }>;
  }>(mirrors(`${sportConfig(sport).path}/rankings`, ""));
  const map = new Map<string, number>();
  const poll = json?.rankings?.find((r) => r.type === "ap") ?? json?.rankings?.[0];
  for (const r of poll?.ranks ?? []) {
    if (r.team?.abbreviation && r.current) map.set(r.team.abbreviation, r.current);
  }
  return map;
}

/** Pull and store one league's standings. Run nightly, or on demand when stale. */
export async function syncStandings(sport: SportKey, competition = "", forSeason?: number) {
  if (sport === "ufc") return { ok: true, rows: 0 };
  const q = forSeason ? `level=3&season=${forSeason}` : "level=3";
  const json = await getJsonAny<StandingsNode & { season?: number | { year?: number } }>([
    `https://site.api.espn.com/apis/v2/sports/${feedPath(sport, competition)}/standings?${q}`,
    `https://site.web.api.espn.com/apis/v2/sports/${feedPath(sport, competition)}/standings?${q}`,
  ]);
  if (!json) return { ok: false, rows: 0 };

  const season = forSeason ?? (typeof json.season === "number" ? json.season : json.season?.year) ?? new Date().getFullYear();
  const ranks = isCollege(sport) ? await collegeRanks(sport).catch(() => new Map<string, number>()) : new Map<string, number>();
  const groups = flattenStandings(json, "", []);

  // The feed no longer sends each group in standings order (standings-order.ts): sort it here.
  const { standingsOrder } = await import("./standings-order");
  const rows = groups.flatMap((g) =>
    standingsOrder(
      sport,
      g.entries.map((e) => ({ seed: num(e, "playoffSeed"), winPct: num(e, "winPercent"), wins: num(e, "wins"), points: num(e, "points") })),
    ).map((i) => g.entries[i]!).map((entry, index) => {
      const code = entry.team?.abbreviation ?? entry.team?.shortDisplayName ?? "";
      const wins = num(entry, "wins");
      const losses = num(entry, "losses");
      const ties = num(entry, "ties");
      const otl = num(entry, "otLosses");
      const played = wins + losses + ties + otl;
      return {
        sport,
        competition: scopeCompetition(sport, competition),
        season,
        group_name: g.group,
        parent_group: g.parent,
        team_code: code,
        team_name: entry.team?.displayName ?? entry.team?.shortDisplayName ?? code,
        team_logo: entry.team?.logos?.[0]?.href ?? "",
        wins,
        losses,
        ties,
        ot_losses: otl,
        win_pct: num(entry, "winPercent") || (played ? wins / played : 0),
        games_back: text(entry, "gamesBehind"),
        streak: text(entry, "streak"),
        points_for: num(entry, "pointsFor"),
        points_against: num(entry, "pointsAgainst"),
        differential: text(entry, "pointDifferential") || text(entry, "differential"),
        conference_record: text(entry, "vsConf") || text(entry, "leagueWinPercent"),
        home_record: text(entry, "Home") || text(entry, "home"),
        away_record: text(entry, "Road") || text(entry, "road"),
        rank: ranks.get(code) ?? null,
        position: index + 1,
        updated_at: new Date().toISOString(),
      };
    }),
  ).filter((r) => r.team_code);

  if (rows.length === 0) return { ok: true, rows: 0 };
  const db = await admin();
  const { error } = await db.from("sport_standings").upsert(rows, { onConflict: "sport,competition,season,group_name,team_code" });
  if (error) {
    console.error("[scores] standings write failed", error.message);
    return { ok: false, rows: 0 };
  }
  return { ok: true, rows: rows.length };
}

const STANDINGS_FRESH_MS = 6 * 60 * 60 * 1000;

/**
 * Standings for one season (the latest stored one when `season` is left out). Past seasons
 * are fetched once and kept: they don't change. Rows are always narrowed to ONE season
 * (before, every stored season was mixed into the groups).
 */
export async function listStandings(sport: SportKey, competition = "", season?: number) {
  if (sport === "ufc") return { groups: [], ranked: [], season: null as number | null };
  const db = await publicDb();
  const scope = scopeCompetition(sport, competition);
  const read = async () => {
    let q = db.from("sport_standings").select("*").eq("sport", sport).eq("competition", scope);
    if (season) q = q.eq("season", season);
    const { data } = await q.order("group_name").order("position");
    const rows = data ?? [];
    const latest = rows.reduce((m, r) => Math.max(m, Number(r.season ?? 0)), 0);
    return season ? rows : rows.filter((r) => Number(r.season ?? 0) === latest);
  };

  let data = await read();
  const newest = data.reduce((max, r) => Math.max(max, new Date(r.updated_at as string).getTime()), 0);
  const past = Boolean(season && data.length && Number(data[0]!.season) < new Date().getFullYear() - 1);
  if (data.length === 0 || (!past && Date.now() - newest > STANDINGS_FRESH_MS)) {
    await syncStandings(sport, competition, season).catch(() => null);
    data = await read();
  }
  const shownSeason = data.length ? Number(data[0]!.season) : season ?? null;

  const byGroup = new Map<string, { group: string; parent: string; teams: StandingsRow[] }>();
  for (const r of data) {
    const group = (r.group_name as string) ?? "";
    if (!byGroup.has(group)) byGroup.set(group, { group, parent: (r.parent_group as string) ?? "", teams: [] });
    byGroup.get(group)!.teams.push({
      sport,
      group,
      parentGroup: (r.parent_group as string) ?? "",
      code: r.team_code as string,
      name: (r.team_name as string) ?? "",
      logo: (r.team_logo as string) ?? "",
      wins: (r.wins as number) ?? 0,
      losses: (r.losses as number) ?? 0,
      ties: (r.ties as number) ?? 0,
      otLosses: (r.ot_losses as number) ?? 0,
      winPct: Number(r.win_pct ?? 0),
      gamesBack: (r.games_back as string) ?? "",
      streak: (r.streak as string) ?? "",
      pointsFor: Number(r.points_for ?? 0),
      pointsAgainst: Number(r.points_against ?? 0),
      differential: (r.differential as string) ?? "",
      conferenceRecord: (r.conference_record as string) ?? "",
      rank: (r.rank as number | null) ?? null,
      position: (r.position as number) ?? 0,
    });
  }

  const groups = [...byGroup.values()].sort((a, b) => a.group.localeCompare(b.group));
  const ranked = data
    .filter((r) => r.rank != null)
    .map((r) => ({
      code: r.team_code as string,
      name: (r.team_name as string) ?? "",
      logo: (r.team_logo as string) ?? "",
      rank: r.rank as number,
      record: `${r.wins ?? 0}-${r.losses ?? 0}`,
    }))
    .sort((a, b) => a.rank - b.rank);

  return { groups, ranked, season: shownSeason };
}

/* ----------------------------------------------------------- game preview */

export interface GamePreview {
  venue: string;
  location: string;
  broadcast: string;
  odds: string;
  headlines: string[];
  leaders: Array<{ team: string; label: string; player: string; detail: string; athleteId?: string; headshot?: string }>;
  probables: Array<{ team: string; label: string; player: string; detail: string; athleteId?: string; headshot?: string }>;
  lastMeetings: Array<{ date: string; text: string }>;
  teamForm: Array<{ team: string; results: string[] }>;
  weather: string;
  injuries: Array<{ team: string; player: string; position: string; status: string }>;
}

function previewHeadshot(h: { href?: string } | string | undefined): string {
  return typeof h === "string" ? h : h?.href ?? "";
}

/** Everything worth showing on a game that has not started yet. */
export async function getGamePreview(sport: SportKey, externalId: string, competition = ""): Promise<GamePreview> {
  if (sport === "ufc") return getUfcPreview(externalId);
  const json = await getJsonAny<{
    gameInfo?: { venue?: { fullName?: string; address?: { city?: string; state?: string } }; weather?: { temperature?: number; gust?: number; precipitation?: number; displayValue?: string } };
    injuries?: Array<{ team?: { abbreviation?: string }; injuries?: Array<{ status?: string; athlete?: { shortName?: string; position?: { abbreviation?: string } } }> }>;
    header?: { competitions?: Array<{ broadcasts?: Array<{ media?: { shortName?: string } }> }> };
    pickcenter?: Array<{ details?: string; overUnder?: number; provider?: { name?: string } }>;
    news?: { articles?: Array<{ headline?: string }> };
    leaders?: Array<{
      team?: { abbreviation?: string };
      leaders?: Array<{ displayName?: string; leaders?: Array<{ displayValue?: string; athlete?: { id?: string; shortName?: string; headshot?: { href?: string } | string } }> }>;
    }>;
    probables?: Array<{
      team?: { abbreviation?: string };
      displayName?: string;
      athlete?: { id?: string; shortName?: string; displayName?: string; headshot?: { href?: string } | string };
      statistics?: Array<{ displayValue?: string; abbreviation?: string }>;
    }>;
    lastFiveGames?: Array<{ team?: { abbreviation?: string }; events?: Array<{ gameResult?: string; score?: string }> }>;
    seasonseries?: Array<{ events?: Array<{ date?: string; shortName?: string; statusType?: { shortDetail?: string } }> }>;
  }>(mirrors(`${feedPath(sport, competition)}/summary`, `event=${encodeURIComponent(externalId)}`));

  const venue = json?.gameInfo?.venue;

  return {
    venue: venue?.fullName ?? "",
    location: [venue?.address?.city, venue?.address?.state].filter(Boolean).join(", "),
    broadcast: json?.header?.competitions?.[0]?.broadcasts?.[0]?.media?.shortName ?? "",
    // No betting lines anywhere in the app.
    odds: "",
    headlines: (json?.news?.articles ?? []).map((a) => a.headline ?? "").filter(Boolean).slice(0, 4),
    weather: (() => {
      const w = json?.gameInfo?.weather;
      if (!w || w.temperature == null) return "";
      return [`${w.temperature}°F`, w.displayValue, w.gust ? `gusts ${w.gust} mph` : "", w.precipitation ? `${w.precipitation}% precip` : ""].filter(Boolean).join(" · ");
    })(),
    injuries: (json?.injuries ?? []).flatMap((t) =>
      (t.injuries ?? [])
        .filter((i) => /out|doubtful|questionable/i.test(i.status ?? ""))
        .slice(0, 6)
        .map((i) => ({
          team: t.team?.abbreviation ?? "",
          player: i.athlete?.shortName ?? "",
          position: i.athlete?.position?.abbreviation ?? "",
          status: i.status ?? "",
        }))
        .filter((i) => i.player),
    ),
    leaders: (json?.leaders ?? []).flatMap((t) =>
      (t.leaders ?? []).slice(0, 3).flatMap((cat) => {
        const top = cat.leaders?.[0];
        if (!top?.athlete?.shortName) return [];
        return [
          {
            team: t.team?.abbreviation ?? "",
            label: cat.displayName ?? "",
            player: top.athlete.shortName,
            detail: top.displayValue ?? "",
            ...(top.athlete.id ? { athleteId: String(top.athlete.id) } : {}),
            ...(previewHeadshot(top.athlete.headshot) ? { headshot: previewHeadshot(top.athlete.headshot) } : {}),
          },
        ];
      }),
    ),
    probables: (json?.probables ?? []).flatMap((p) => {
      const player = p.athlete?.shortName ?? p.athlete?.displayName ?? "";
      if (!player) return [];
      return [
        {
          team: p.team?.abbreviation ?? "",
          label: p.displayName ?? "Probable",
          player,
          ...(p.athlete?.id ? { athleteId: String(p.athlete.id) } : {}),
          ...(previewHeadshot(p.athlete?.headshot) ? { headshot: previewHeadshot(p.athlete?.headshot) } : {}),
          detail: (p.statistics ?? [])
            .slice(0, 3)
            .map((s) => `${s.displayValue ?? ""} ${s.abbreviation ?? ""}`.trim())
            .join(" · "),
        },
      ];
    }),
    lastMeetings: (json?.seasonseries?.[0]?.events ?? []).slice(0, 3).map((e) => ({
      date: e.date ? new Date(e.date).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "",
      text: [e.shortName, e.statusType?.shortDetail].filter(Boolean).join(" · "),
    })),
    teamForm: (json?.lastFiveGames ?? []).map((t) => ({
      team: t.team?.abbreviation ?? "",
      results: (t.events ?? []).slice(0, 5).map((e) => (e.gameResult ?? "").toUpperCase()).filter(Boolean),
    })),
  };
}

async function getUfcPreview(externalId: string): Promise<GamePreview> {
  const events = await fetchScoreboard("ufc", easternDayKey().replaceAll("-", "")).catch(() => null);
  const fights = events?.flatMap((e) => e.competitions ?? []) ?? [];
  const comp = fights.find((c) => c.id === externalId);
  const venue = comp?.venue;
  const fighters = comp?.competitors ?? [];
  return {
    venue: venue?.fullName ?? "",
    location: [venue?.address?.city, venue?.address?.state ?? venue?.address?.country].filter(Boolean).join(", "),
    broadcast: comp?.broadcasts?.[0]?.names?.[0] ?? comp?.broadcast ?? "",
    odds: comp?.type?.abbreviation ?? comp?.type?.text ?? "",
    headlines: [],
    leaders: fighters.map((f) => ({
      team: "",
      label: fighterRecord(f) ? "Record" : "Fighter",
      player: f.athlete?.displayName ?? f.athlete?.fullName ?? fighterName(f),
      detail: fighterRecord(f),
    })),
    probables: [],
    lastMeetings: [],
    teamForm: [],
    weather: "",
    injuries: [],
  };
}

export type BoxScoreTable = {
  team: string;
  title: string;
  columns: string[];
  rows: Array<{ athleteId: string; name: string; detail: string; headshot: string; starter: boolean; values: string[] }>;
  totals: string[];
};

export type BoxScore = {
  linescore: {
    periods: string[];
    rows: Array<{ team: string; logo: string; values: string[]; total: string }>;
  } | null;
  teamStats: { columns: string[]; rows: Array<{ label: string; values: string[] }> } | null;
  tables: BoxScoreTable[];
};

/**
 * The full statistical view of a game. The feeds already group and order
 * players the way every scoreboard app shows them (passing, rushing,
 * receiving / batting, pitching), so that order is kept as-is.
 */
export async function getBoxScore(sport: SportKey, externalId: string, competition = ""): Promise<BoxScore> {
  if (sport === "ufc") return { linescore: null, teamStats: null, tables: [] };
  const cfg = sportConfig(sport);
  const json = await getJsonAny<{
    boxscore?: {
      teams?: Array<{
        team?: { abbreviation?: string; logo?: string };
        statistics?: Array<{ name?: string; label?: string; displayValue?: string }>;
      }>;
      players?: Array<{
        team?: { abbreviation?: string };
        statistics?: Array<{
          name?: string;
          text?: string;
          keys?: string[];
          labels?: string[];
          athletes?: Array<{
            athlete?: {
              id?: string;
              shortName?: string;
              displayName?: string;
              jersey?: string;
              headshot?: { href?: string } | string;
              position?: { abbreviation?: string };
            };
            starter?: boolean;
            stats?: string[];
          }>;
          totals?: string[];
        }>;
      }>;
    };
    header?: {
      competitions?: Array<{
        competitors?: Array<{
          homeAway?: string;
          score?: string;
          team?: { abbreviation?: string; logo?: string };
          linescores?: Array<{ value?: number; displayValue?: string }>;
        }>;
      }>;
    };
    /** Soccer lists per-player match stats on the lineups, not in boxscore.players. */
    rosters?: SoccerRoster[];
  }>(mirrors(`${feedPath(sport, competition)}/summary`, `event=${encodeURIComponent(externalId)}`));

  if (!json) return { linescore: null, teamStats: null, tables: [] };

  // Away first, then home — the order every box score is printed in.
  const competitors = [...(json.header?.competitions?.[0]?.competitors ?? [])].sort((a, b) =>
    a.homeAway === "away" ? -1 : b.homeAway === "away" ? 1 : 0,
  );

  const maxPeriods = competitors.reduce((m, c) => Math.max(m, c.linescores?.length ?? 0), 0);
  const periodLabel = (i: number) => {
    if (isBaseball(sport)) return String(i + 1);
    if (i < sportConfig(sport).periods) return `${cfg.periodLabel}${i + 1}`;
    return maxPeriods - sportConfig(sport).periods > 1 ? `OT${i + 1 - sportConfig(sport).periods}` : "OT";
  };

  const linescore =
    maxPeriods > 0
      ? {
          periods: Array.from({ length: maxPeriods }, (_, i) => periodLabel(i)),
          rows: competitors.map((c) => ({
            team: c.team?.abbreviation ?? "",
            logo: c.team?.logo ?? "",
            values: Array.from(
              { length: maxPeriods },
              (_, i) => c.linescores?.[i]?.displayValue ?? String(c.linescores?.[i]?.value ?? ""),
            ),
            total: c.score ?? "",
          })),
        }
      : null;

  const teams = json.boxscore?.teams ?? [];
  const ordered = competitors.length
    ? competitors.flatMap((c) => {
        const match = teams.find((t) => t.team?.abbreviation === c.team?.abbreviation);
        return match ? [match] : [];
      })
    : teams;
  const useTeams = ordered.length === teams.length ? ordered : teams;

  const labels: string[] = [];
  for (const t of useTeams) for (const s of t.statistics ?? []) {
    const label = s.label ?? s.name ?? "";
    if (label && !labels.includes(label)) labels.push(label);
  }
  const basketball = isHoops(sport);
  const teamLabelOrder = basketball ? orderBasketballColumns(labels) : labels.map((_, i) => i);
  const teamStats = labels.length
    ? {
        columns: useTeams.map((t) => t.team?.abbreviation ?? ""),
        rows: teamLabelOrder.map((labelIndex) => {
          const label = labels[labelIndex] ?? "";
          return {
            label,
            values: useTeams.map(
              (t) => (t.statistics ?? []).find((s) => (s.label ?? s.name) === label)?.displayValue ?? "—",
            ),
          };
        }),
      }
    : null;

  const playerGroups = json.boxscore?.players ?? [];
  const orderedGroups = competitors.length
    ? competitors.flatMap((c) => playerGroups.filter((g) => g.team?.abbreviation === c.team?.abbreviation))
    : playerGroups;
  const groups = orderedGroups.length === playerGroups.length ? orderedGroups : playerGroups;

  const tables: BoxScoreTable[] = [];
  for (const group of groups) {
    const team = group.team?.abbreviation ?? "";
    for (const block of group.statistics ?? []) {
      const rawColumns = block.labels ?? block.keys ?? [];
      const order = basketball ? orderBasketballColumns(rawColumns) : rawColumns.map((_, index) => index);
      const columns = order.map((index) => rawColumns[index] ?? "");
      const rows = (block.athletes ?? []).flatMap((a) => {
        const name = a.athlete?.shortName ?? a.athlete?.displayName ?? "";
        if (!name) return [];
        const values = order.map((index) => a.stats?.[index] ?? "");
        // Players with no recorded line in this category add nothing.
        if (values.every((v) => !v || v === "0" || v === "--")) return [];
        return [
          {
            athleteId: a.athlete?.id ?? "",
            name,
            detail: a.athlete?.position?.abbreviation ?? "",
            starter: Boolean(a.starter),
            headshot:
              typeof a.athlete?.headshot === "string"
                ? a.athlete.headshot
                : a.athlete?.headshot?.href ?? "",
            values,
          },
        ];
      });
      if (rows.length === 0) continue;
      tables.push({
        team,
        title: block.text ?? block.name ?? "",
        columns,
        rows,
        totals: order.map((index) => block.totals?.[index] ?? ""),
      });
    }
  }

  if (sport === "soccer" && tables.length === 0) tables.push(...soccerRosterTables(json.rosters));
  return { linescore, teamStats, tables };
}

/* ------------------------------------------------ on-demand day lookup */

export interface DayGame {
  externalId: string;
  competition: string;
  gameDate: string;
  startTime: string | null;
  status: "pre" | "in" | "post";
  statusDetail: string;
  venue: string;
  home: TeamSide;
  away: TeamSide;
  leaders: GameLeader[];
  /** "" for regular season; otherwise a short label like "Playoffs", "Rose Bowl", "Title fight". */
  stage?: string;
}

/** Postseason label from a raw league event (season type 3). */
export function eventStage(ev: any, forcePost = false): string {
  const type = Number(ev?.season?.type ?? ev?.seasonType?.type ?? ev?.seasonType?.id ?? 0);
  if (!forcePost && type !== 3) return "";
  const note = String(ev?.competitions?.[0]?.notes?.[0]?.headline ?? "").trim();
  return note.slice(0, 60) || "Playoffs";
}

/**
 * Any day's games, any year, straight from the league feed without storing
 * them. Used by Stubs to find games older than our saved schedule.
 */
export async function lookupDayGames(sport: SportKey, date: string, competition = ""): Promise<DayGame[]> {
  const selected = normalizeCompetition(sport, competition);
  const events = await fetchEvents(sport, date.replaceAll("-", ""), selected).catch(() => null);
  if (!events) return [];
  const venues = new Map<string, string>();
  const stages = new Map<string, string>();
  for (const ev of events) {
    const v = ev.competitions?.[0]?.venue;
    if (ev.id && sport !== "soccer") stages.set(ev.id, eventStage(ev));
    if (ev.id) venues.set(ev.id, [v?.fullName, v?.address?.city].filter(Boolean).join(" · "));
  }
  return eventRows(sport, events, date, selected).map((raw) => {
    const r = raw as Row;
    const g = toGame({ ...r, updated_at: "" });
    return {
      externalId: g.externalId,
      competition: g.competition,
      gameDate: g.gameDate,
      startTime: g.startTime,
      status: g.status,
      statusDetail: g.statusDetail,
      venue: venues.get(g.externalId) ?? "",
      home: g.home,
      away: g.away,
      leaders: g.leaders,
      stage: stages.get(g.externalId) ?? "",
    };
  });
}
