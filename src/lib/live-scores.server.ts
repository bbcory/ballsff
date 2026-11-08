/**
 * Live Scores Hub — public NFL scoreboard and play-by-play.
 *
 * Everything the screens read comes from our own tables. One background
 * collector pulls the public scoreboard/summary feeds and stores games and
 * plays; phones never call the upstream feed directly.
 */

import { canonicalTeamCode } from "./nfl-team-codes";

const SUMMARY = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary";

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

export interface ScoreboardGame {
  externalId: string;
  season: number;
  week: number;
  home: string;
  away: string;
  homeScore: number;
  awayScore: number;
  kickoff: string | null;
  status: "pre" | "in" | "post";
  period: number;
  clock: string;
  shortDetail: string;
  possession: string;
  isRedZone: boolean;
  downDistance: string;
  updatedAt: string;
  stale: boolean;
}

const LIVE_STALE_MS = 120_000;

/** Every game of a week, live ones first. */
export async function listWeekGames(season: number, week: number): Promise<ScoreboardGame[]> {
  const db = await publicDb();
  const { data } = await db
    .from("nfl_games")
    .select("*")
    .eq("season", season)
    .eq("week", week);

  const rank = { in: 0, pre: 1, post: 2 } as const;
  return (data ?? [])
    .map((g): ScoreboardGame => {
      const status = (g.status as "pre" | "in" | "post") ?? "pre";
      const stale = status === "in" && Date.now() - new Date(g.updated_at as string).getTime() > LIVE_STALE_MS;
      return {
        externalId: g.external_id as string,
        season: g.season as number,
        week: g.week as number,
        home: g.home_team as string,
        away: g.away_team as string,
        homeScore: (g.home_score as number) ?? 0,
        awayScore: (g.away_score as number) ?? 0,
        kickoff: (g.kickoff as string | null) ?? null,
        status,
        period: (g.period as number) ?? 0,
        clock: (g.clock as string) ?? "",
        shortDetail: (g.short_detail as string) ?? "",
        possession: (g.possession as string) ?? "",
        isRedZone: Boolean(g.is_red_zone) && status === "in" && !stale,
        downDistance: stale ? "" : ((g.down_distance as string) ?? ""),
        updatedAt: g.updated_at as string,
        stale,
      };
    })
    .sort((a, b) => {
      const byState = rank[a.status] - rank[b.status];
      if (byState !== 0) return byState;
      return (a.kickoff ?? "").localeCompare(b.kickoff ?? "");
    });
}

export async function getGame(externalId: string): Promise<ScoreboardGame | null> {
  const db = await publicDb();
  const { data } = await db.from("nfl_games").select("*").eq("external_id", externalId).maybeSingle();
  if (!data) return null;
  const games = await listWeekGames(data.season as number, data.week as number);
  return games.find((g) => g.externalId === externalId) ?? null;
}

export interface PlayRow {
  sequence: number;
  period: number;
  clock: string;
  team: string;
  playType: string;
  text: string;
  isScoring: boolean;
  isTurnover: boolean;
  homeScore: number;
  awayScore: number;
  wallclock: string | null;
}

/** Newest plays first. `after` returns only plays newer than that sequence. */
export async function listPlays(externalId: string, limit = 60, after?: number): Promise<PlayRow[]> {
  const db = await publicDb();
  let q = db
    .from("game_plays")
    .select("sequence, period, clock, team, play_type, text, is_scoring, is_turnover, home_score, away_score, wallclock")
    .eq("external_game_id", externalId)
    .order("sequence", { ascending: false })
    .limit(Math.min(300, Math.max(1, limit)));
  if (after != null) q = q.gt("sequence", after);
  const { data } = await q;
  return (data ?? []).map((p) => ({
    sequence: Number(p.sequence),
    period: p.period as number,
    clock: (p.clock as string) ?? "",
    team: (p.team as string) ?? "",
    playType: (p.play_type as string) ?? "",
    text: (p.text as string) ?? "",
    isScoring: Boolean(p.is_scoring),
    isTurnover: Boolean(p.is_turnover),
    homeScore: (p.home_score as number) ?? 0,
    awayScore: (p.away_score as number) ?? 0,
    wallclock: (p.wallclock as string | null) ?? null,
  }));
}

interface EspnPlay {
  id?: string;
  sequenceNumber?: string;
  text?: string;
  type?: { text?: string; abbreviation?: string };
  period?: { number?: number };
  clock?: { displayValue?: string };
  scoringPlay?: boolean;
  homeScore?: number;
  awayScore?: number;
  wallclock?: string;
  start?: { team?: { id?: string } };
}

interface EspnDrive {
  id?: string;
  team?: { abbreviation?: string };
  plays?: EspnPlay[];
}

const TURNOVER = /(intercept|fumble.*(recovered|lost)|turnover on downs)/i;

/**
 * Pull the play-by-play for one game and store any plays we do not have yet.
 * Safe to call repeatedly: plays are keyed by their feed sequence number.
 */
export async function syncGamePlays(externalId: string, opts: { force?: boolean } = {}) {
  const db = await admin();
  const { data: game } = await db
    .from("nfl_games")
    .select("season, week, status, home_team, away_team")
    .eq("external_id", externalId)
    .maybeSingle();
  if (!game) return { ok: false, reason: "unknown game" };

  // Finished games only need collecting once.
  if (!opts.force && game.status === "post") {
    const { count } = await db
      .from("game_plays")
      .select("id", { count: "exact", head: true })
      .eq("external_game_id", externalId);
    if ((count ?? 0) > 0) return { ok: true, skipped: true, plays: count };
  }
  if (game.status === "pre") return { ok: true, skipped: true, plays: 0 };

  let json: {
    drives?: { previous?: EspnDrive[]; current?: EspnDrive };
    header?: { competitions?: Array<{ competitors?: Array<{ id?: string; homeAway?: string; team?: { abbreviation?: string } }> }> };
  };
  try {
    const res = await fetch(`${SUMMARY}?event=${encodeURIComponent(externalId)}`, {
      headers: { accept: "application/json", "user-agent": "curl/8.5.0" },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    json = await res.json();
  } catch (err) {
    console.error("[live] play feed failed", externalId, err instanceof Error ? err.message : err);
    return { ok: false, reason: "feed unavailable" };
  }

  const teamById = new Map<string, string>();
  for (const c of json.header?.competitions?.[0]?.competitors ?? []) {
    if (c.id && c.team?.abbreviation) teamById.set(c.id, canonicalTeamCode(c.team.abbreviation));
  }

  const drives: EspnDrive[] = [...(json.drives?.previous ?? [])];
  if (json.drives?.current) drives.push(json.drives.current);

  const rows = drives.flatMap((drive) =>
    (drive.plays ?? []).flatMap((p) => {
      const sequence = Number(p.sequenceNumber ?? p.id ?? NaN);
      if (!Number.isFinite(sequence)) return [];
      const teamId = p.start?.team?.id ?? "";
      const team =
        teamById.get(teamId) ??
        (drive.team?.abbreviation ? canonicalTeamCode(drive.team.abbreviation) : "");
      const text = p.text ?? "";
      return [
        {
          sport: "nfl",
          external_game_id: externalId,
          season: game.season as number,
          week: game.week as number,
          sequence,
          period: p.period?.number ?? 0,
          clock: p.clock?.displayValue ?? "",
          team,
          play_type: p.type?.text ?? "",
          text,
          is_scoring: Boolean(p.scoringPlay),
          is_turnover: TURNOVER.test(text),
          home_score: p.homeScore ?? 0,
          away_score: p.awayScore ?? 0,
          drive_id: drive.id ?? null,
          wallclock: p.wallclock ?? null,
        },
      ];
    }),
  );

  if (rows.length === 0) return { ok: true, plays: 0 };

  // Existing plays are never overwritten here (ignoreDuplicates), so only
  // plays this server hasn't already seen stored need sending.
  const { onlyChanged, rememberWritten } = await import("./write-diff.server");
  const keys = ["sport", "external_game_id", "sequence"] as const;
  const fresh = await onlyChanged(db, "game_plays", rows.map((r) => ({ sport: r.sport, external_game_id: r.external_game_id, sequence: r.sequence })), {
    keys,
    scope: { sport: "nfl", external_game_id: externalId },
  });
  const freshSeq = new Set(fresh.map((r) => r.sequence));
  const toWrite = rows.filter((r) => freshSeq.has(r.sequence));
  if (toWrite.length === 0) return { ok: true, plays: rows.length };
  const { error } = await db
    .from("game_plays")
    .upsert(toWrite, { onConflict: "sport,external_game_id,sequence", ignoreDuplicates: true });
  if (error) {
    console.error("[live] play write failed", error.message);
    return { ok: false, reason: error.message };
  }
  rememberWritten("game_plays", toWrite.map((r) => ({ sport: r.sport, external_game_id: r.external_game_id, sequence: r.sequence })), { keys });
  return { ok: true, plays: rows.length };
}

/** Collect plays for every game currently being played. */
export async function syncLivePlays(season: number, week: number) {
  const db = await admin();
  const { data } = await db
    .from("nfl_games")
    .select("external_id, status")
    .eq("season", season)
    .eq("week", week)
    .in("status", ["in", "post"]);
  const results: Array<{ game: string; plays: number }> = [];
  for (const g of data ?? []) {
    const r = await syncGamePlays(g.external_id as string).catch(() => null);
    if (r?.ok) results.push({ game: g.external_id as string, plays: (r as { plays?: number }).plays ?? 0 });
  }
  return results;
}
