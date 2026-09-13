/**
 * Live NFL game state (who is on the field right now, quarter and clock).
 * Read-only public scoreboard feed, cached in our own nfl_games table so the
 * app always reads our database.
 */

const SCOREBOARD = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard";

/** Feed abbreviations that differ from the ones our player table uses. */
const TEAM_FIX: Record<string, string> = { WSH: "WAS", JAX: "JAX", LAR: "LAR", LV: "LV" };

function teamCode(abbr: string) {
  const up = (abbr || "").toUpperCase();
  return TEAM_FIX[up] ?? up;
}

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


/** Refresh the cached game state for a week. Throttled to ~20 seconds. */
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

  let events: EspnEvent[];
  try {
    const res = await fetch(`${SCOREBOARD}?seasontype=2&week=${week}&dates=${season}`, {
      headers: { accept: "application/json" },
    });
    if (!res.ok) throw new Error(String(res.status));
    events = ((await res.json()) as { events?: EspnEvent[] }).events ?? [];
  } catch {
    return { skipped: true, error: "Live game feed unavailable" };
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
    await db.from("nfl_games").upsert(rows, { onConflict: "season,week,external_id" });
  }
  return { skipped: false, games: rows.length };
}

export interface TeamGameState {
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
}

/** NFL team abbreviation -> its game state for the week. */
export async function gameStateByTeam(season: number, week: number): Promise<Map<string, TeamGameState>> {
  await syncGames(season, week).catch(() => null);
  const db = await admin();
  const { data } = await db.from("nfl_games").select("*").eq("season", season).eq("week", week);
  const map = new Map<string, TeamGameState>();
  for (const g of data ?? []) {
    const base = {
      status: g.status as "pre" | "in" | "post",
      period: g.period,
      clock: g.clock,
      secondsRemaining: g.seconds_remaining,
      kickoff: g.kickoff,
      downDistance: g.down_distance ?? "",
      homeTeam: g.home_team,
      awayTeam: g.away_team,
      homeScore: g.home_score,
      awayScore: g.away_score,
    };
    const redZone = Boolean(g.is_red_zone) && g.status === "in";
    map.set(g.home_team, {
      ...base,
      opponent: g.away_team,
      isHome: true,
      hasPossession: g.possession === g.home_team,
      isRedZone: redZone && g.possession === g.home_team,
      teamScore: g.home_score,
      oppScore: g.away_score,
    });
    map.set(g.away_team, {
      ...base,
      opponent: g.home_team,
      isHome: false,
      hasPossession: g.possession === g.away_team,
      isRedZone: redZone && g.possession === g.away_team,
      teamScore: g.away_score,
      oppScore: g.home_score,
    });
  }
  return map;
}


/** True when at least one game of that week is being played right now. */
export async function anyGameLive(season: number, week: number) {
  const db = await admin();
  const { count } = await db
    .from("nfl_games")
    .select("id", { count: "exact", head: true })
    .eq("season", season)
    .eq("week", week)
    .eq("status", "in");
  return (count ?? 0) > 0;
}
