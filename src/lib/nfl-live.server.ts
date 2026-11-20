/**
 * Live NFL game state (who is on the field right now, quarter and clock).
 * Read-only public scoreboard feed, cached in our own nfl_games table so the
 * app always reads our database.
 */

const SCOREBOARD = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard";

/** Feed abbreviations that differ from the ones our player table uses. */
import { canonicalTeamCode } from "./nfl-team-codes";
import { fetchWithTimeout } from "./http-timeout.server";

const teamCode = canonicalTeamCode;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface GameState {
  externalId: string;
  home: string;
  away: string;
  kickoff: string | null;
  status: "pre" | "in" | "post";
  period: number;
  clock: string;
  secondsRemaining: number;
  possession: string;
  homeScore: number;
  awayScore: number;
}

interface EspnEvent {
  id: string;
  date?: string;
  competitions?: Array<{
    status?: {
      displayClock?: string;
      clock?: number;
      period?: number;
      type?: { state?: string; shortDetail?: string };
    };
    competitors?: Array<{ id?: string; homeAway?: string; score?: string; team?: { id?: string; abbreviation?: string } }>;
    situation?: {
      possession?: string;
      isRedZone?: boolean;
      downDistanceText?: string;
      shortDownDistanceText?: string;
      possessionText?: string;
    };
  }>;
}

function secondsLeft(state: string, period: number, clock: number) {
  if (state === "pre") return 3600;
  if (state === "post") return 0;
  const quartersLeft = Math.max(0, 4 - Math.min(period || 1, 4));
  return Math.max(0, Math.round(quartersLeft * 900 + (clock || 0)));
}


/**
 * Pull the week's scoreboard. We try more than one public endpoint so a single
 * blocked host can never freeze the live view.
 */
async function fetchScoreboard(season: number, week: number) {
  // Weeks 19–22 are the postseason (playoff-league.ts): ESPN seasontype 3, weeks 1, 2, 3 and 5.
  const { isPlayoffWeek, espnPostWeek } = await import("./playoff-league");
  const post = isPlayoffWeek(week);
  const st = post ? 3 : 2;
  const ew = post ? espnPostWeek(week) : week;
  const sources: Array<{ name: string; url: string; pick: (json: unknown) => EspnEvent[] }> = [
    {
      name: "espn-site",
      url: `${SCOREBOARD}?seasontype=${st}&week=${ew}&dates=${season}`,
      pick: (json) => ((json as { events?: EspnEvent[] }).events ?? []),
    },
    {
      name: "espn-cdn",
      url: `https://cdn.espn.com/core/nfl/scoreboard?xhr=1&year=${season}&seasontype=${st}&week=${ew}`,
      pick: (json) => ((json as { content?: { sbData?: { events?: EspnEvent[] } } }).content?.sbData?.events ?? []),
    },
    {
      name: "espn-web-api",
      url: `https://site.web.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=${st}&week=${ew}&dates=${season}`,
      pick: (json) => ((json as { events?: EspnEvent[] }).events ?? []),
    },
  ];

  const errors: string[] = [];
  for (const source of sources) {
    try {
      const res = await fetchWithTimeout(source.url, {
        headers: { accept: "application/json", "user-agent": "curl/8.5.0" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const events = source.pick(await res.json());
      if (events.length > 0) return { events, source: source.name, errors };
      errors.push(`${source.name}: empty`);
    } catch (err) {
      errors.push(`${source.name}: ${err instanceof Error ? err.message : "failed"}`);
    }
  }
  return { events: [] as EspnEvent[], source: null, errors };
}

/** Refresh the cached game state for a week. Throttled to ~15 seconds. */
export async function syncGames(season: number, week: number, maxAgeMs = 15_000) {
  const db = await admin();
  const { data: newest } = await db
    .from("nfl_games")
    .select("updated_at")
    .eq("season", season)
    .eq("week", week)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (newest?.updated_at && Date.now() - new Date(newest.updated_at).getTime() < maxAgeMs) return { skipped: true };

  const { events, source, errors } = await fetchScoreboard(season, week);
  if (events.length === 0) {
    console.error("[live] scoreboard unavailable", errors.join(" | "));
    return { skipped: true, error: `Live game feed unavailable (${errors.join("; ")})` };
  }


  const now = new Date().toISOString();
  const rows = events.flatMap((e) => {
    const comp = e.competitions?.[0];
    if (!comp) return [];
    const home = comp.competitors?.find((c) => c.homeAway === "home");
    const away = comp.competitors?.find((c) => c.homeAway === "away");
    if (!home?.team?.abbreviation || !away?.team?.abbreviation) return [];
    const rawState = comp.status?.type?.state ?? "pre";
    const status = rawState === "in" ? "in" : rawState === "post" ? "post" : "pre";
    const period = comp.status?.period ?? 0;
    // The feed reports possession as an ESPN team id; translate it to the
    // abbreviation our player rows use.
    const possId = comp.situation?.possession ?? "";
    const possAbbr =
      possId && home.team.id === possId
        ? teamCode(home.team.abbreviation)
        : possId && away.team.id === possId
          ? teamCode(away.team.abbreviation)
          : "";
    return [
      {
        season,
        week,
        external_id: e.id,
        home_team: teamCode(home.team.abbreviation),
        away_team: teamCode(away.team.abbreviation),
        kickoff: e.date ?? null,
        status,
        period,
        clock: comp.status?.displayClock ?? "",
        seconds_remaining: secondsLeft(status, period, comp.status?.clock ?? 0),
        possession: possAbbr,
        is_red_zone: status === "in" && Boolean(comp.situation?.isRedZone),
        down_distance: comp.situation?.shortDownDistanceText ?? comp.situation?.downDistanceText ?? "",
        possession_text: comp.situation?.possessionText ?? "",
        short_detail: comp.status?.type?.shortDetail ?? "",
        home_score: Number(home.score ?? 0) || 0,
        away_score: Number(away.score ?? 0) || 0,
        updated_at: now,
      },
    ];
  });

  if (rows.length > 0) {
    const { error } = await db.from("nfl_games").upsert(rows, { onConflict: "season,week,external_id" });
    if (error) {
      console.error("[live] scoreboard write failed", error.message);
      return { skipped: true, error: `Live game write failed: ${error.message}` };
    }
  }
  return { skipped: false, games: rows.length, source };
}

/** Cached game state older than this is not trusted as "live" any more. */
export const LIVE_STALE_MS = 120_000;

export interface TeamGameState {
  /** ESPN event id: opens the game in Scores (/live/<id>). */
  gameId: string;
  status: "pre" | "in" | "post";
  period: number;
  clock: string;
  secondsRemaining: number;
  opponent: string;
  isHome: boolean;
  kickoff: string | null;
  hasPossession: boolean;
  /** True only for the team that currently has the ball inside the 20. */
  isRedZone: boolean;
  downDistance: string;
  teamScore: number;
  oppScore: number;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  /** The stored game info is too old to be believed as live right now. */
  stale: boolean;
}

/** NFL team abbreviation -> its game state for the week. */
export async function gameStateByTeam(season: number, week: number): Promise<Map<string, TeamGameState>> {
  const db = await admin();
  let { data } = await db.from("nfl_games").select("*").eq("season", season).eq("week", week);
  // The once-a-minute background job keeps these fresh. Only block on a pull
  // when the week has never been stored at all.
  if (!data || data.length === 0) {
    await syncGames(season, week, LIVE_STALE_MS).catch(() => null);
    ({ data } = await db.from("nfl_games").select("*").eq("season", season).eq("week", week));
  }
  const map = new Map<string, TeamGameState>();

  for (const g of data ?? []) {
    const stale =
      g.status === "in" && Date.now() - new Date(g.updated_at as string).getTime() > LIVE_STALE_MS;
    const base = {
      gameId: String(g.external_id ?? ""),
      status: g.status as "pre" | "in" | "post",
      period: g.period,
      clock: g.clock,
      // A stale row must never pad a projection with "time remaining".
      secondsRemaining: stale ? 0 : g.seconds_remaining,
      kickoff: g.kickoff,
      downDistance: stale ? "" : (g.down_distance ?? ""),
      homeTeam: g.home_team,
      awayTeam: g.away_team,
      homeScore: g.home_score,
      awayScore: g.away_score,
      stale,
    };
    const redZone = Boolean(g.is_red_zone) && g.status === "in" && !stale;
    map.set(g.home_team, {
      ...base,
      opponent: g.away_team,
      isHome: true,
      hasPossession: !stale && g.possession === g.home_team,
      isRedZone: redZone && g.possession === g.home_team,
      teamScore: g.home_score,
      oppScore: g.away_score,
    });
    map.set(g.away_team, {
      ...base,
      opponent: g.home_team,
      isHome: false,
      hasPossession: !stale && g.possession === g.away_team,
      isRedZone: redZone && g.possession === g.away_team,
      teamScore: g.away_score,
      oppScore: g.home_score,
    });
  }
  return map;
}

/** When the week's game info was last refreshed, and whether it is trustworthy. */
export async function liveHealth(season: number, week: number) {
  const db = await admin();
  const { data } = await db
    .from("nfl_games")
    .select("updated_at")
    .eq("season", season)
    .eq("week", week)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const lastSyncedAt = data?.updated_at ?? null;
  const stale = !lastSyncedAt || Date.now() - new Date(lastSyncedAt).getTime() > LIVE_STALE_MS;
  return { lastSyncedAt, stale };
}



/** True when at least one game of that week is being played right now. */
export async function anyGameLive(season: number, week: number) {
  const db = await admin();
  const { count } = await db
    .from("nfl_games")
    .select("id", { count: "exact", head: true })
    .eq("season", season)
    .eq("week", week)
    .eq("status", "in")
    .gt("updated_at", new Date(Date.now() - LIVE_STALE_MS).toISOString());
  return (count ?? 0) > 0;
}
