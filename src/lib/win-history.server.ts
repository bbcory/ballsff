/**
 * A running record of how each head-to-head matchup's win chance moved through
 * the week. Every time a league's scoreboard is rebuilt we drop a lightweight
 * snapshot (at most one every few minutes per matchup) so the win bar can show
 * a timeline of how the projection swung.
 */
import { nflBusyWindow } from "./busy-window";
import { winChance, type WinSide } from "./win-probability";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const MIN_GAP_MS = 4 * 60_000;

/**
 * How often we keep a reading. Quiet stretches of the week only need an hourly
 * dot; once football is on we want a point every ten minutes so a big play
 * shows up as a real move instead of a straight line between hours.
 */
export function captureGapMs(now = new Date()) {
  // Football is on whenever the busy window says so: that covers Christmas, Thanksgiving and the late-season
  // Saturday games too (Dec 21, 2026: it only knew Thu/Sun/Mon, so a fantasy semifinal decided on Christmas
  // Day drew a straight line through it).
  return nflBusyWindow(now.getTime()) ? 9 * 60_000 : 55 * 60_000;
}

interface BoardSide extends WinSide {
  id: string;
  lineup?: [string, string, number, number, string][];
}

interface BoardGame {
  home: BoardSide;
  away: BoardSide;
}

/** Store one point per matchup, skipping matchups snapshotted a moment ago. */
export async function recordWinHistory(leagueId: string, week: number, games: BoardGame[], minGapMs = MIN_GAP_MS) {
  if (!games.length) return { saved: 0 };
  const db = await admin();
  const since = new Date(Date.now() - minGapMs).toISOString();
  const { data: recent } = await db
    .from("matchup_win_history")
    .select("home_team_id")
    .eq("league_id", leagueId)
    .eq("week", week)
    .gte("captured_at", since);
  const skip = new Set((recent ?? []).map((r) => r.home_team_id));

  const now = new Date().toISOString();
  const rows = games
    .filter((g) => !skip.has(g.home.id))
    .map((g) => ({
      league_id: leagueId,
      week,
      home_team_id: g.home.id,
      away_team_id: g.away.id,
      captured_at: now,
      home_win_pct: winChance(g.home, g.away).mine,
      home_actual: g.home.actual,
      away_actual: g.away.actual,
      home_projected: g.home.liveProjected,
      away_projected: g.away.liveProjected,
      lineup: g.home.lineup || g.away.lineup ? { h: g.home.lineup ?? [], a: g.away.lineup ?? [] } : null,
    }));

  if (rows.length) await db.from("matchup_win_history").insert(rows);
  return { saved: rows.length };
}

export interface WinHistoryPoint {
  at: string;
  homePct: number;
  homeActual: number;
  awayActual: number;
  homeProjected: number;
  awayProjected: number;
  lineup: { h: [string, string, number, number, string][]; a: [string, string, number, number, string][] } | null;
}

/** The full timeline for one matchup, oldest first. */
export async function getWinHistory(leagueId: string, week: number, homeTeamId: string): Promise<WinHistoryPoint[]> {
  const db = await admin();
  const { data } = await db
    .from("matchup_win_history")
    .select("captured_at, home_win_pct, home_actual, away_actual, home_projected, away_projected, lineup")
    .eq("league_id", leagueId)
    .eq("week", week)
    .eq("home_team_id", homeTeamId)
    .order("captured_at")
    .limit(500);

  return (data ?? []).map((r) => ({
    at: r.captured_at,
    homePct: Number(r.home_win_pct),
    homeActual: Number(r.home_actual),
    awayActual: Number(r.away_actual),
    homeProjected: Number(r.home_projected),
    awayProjected: Number(r.away_projected),
    lineup: (r.lineup as WinHistoryPoint["lineup"]) ?? null,
  }));
}

/**
 * Scheduled sweep: take a reading for every matchup in every running league,
 * whether or not anyone has the app open. This is what keeps the timeline a
 * continuous line from the moment the week opens through Monday night.
 */
export async function sweepWinHistory() {
  const db = await admin();
  const lineups = await import("./lineup.server");
  const { data: leagues } = await db
    .from("leagues")
    .select("id, status, sport")
    .in("status", ["in_season", "drafting", "playoffs", "active"]);

  const gap = captureGapMs();
  const out: { leagueId: string; week: number; saved: number }[] = [];

  // Leagues with a reading inside the gap have nothing to save yet: skip building their boards (Dec 21, 2026: every
  // board was built every 10 minutes even when only one run in six could save anything; the board is the heaviest
  // build in fantasy). 30 s of slack so a run that lands a little early still saves.
  const since = new Date(Date.now() - gap + 30_000).toISOString();
  const { data: recentRows } = await db.from("matchup_win_history").select("league_id").gte("captured_at", since).limit(5_000);
  const fresh = new Set((recentRows ?? []).map((r) => r.league_id as string));

  for (const league of leagues ?? []) {
    if (fresh.has(league.id)) continue;
    try {
      // Basketball, hockey, baseball and college: same win-chance timeline from the daily engine's scoreboard.
      if (league.sport === "nba" || league.sport === "nhl" || league.sport === "mlb" || league.sport === "ncaaf") {
        const h = await import("./hoops.server");
        const info = await h.getHoopsWeekInfo(league.id);
        const board = await h.getHoopsScoreboard(league.id, info.week);
        if (!board.games.length) continue;
        const { saved } = await recordWinHistory(league.id, info.week, board.games as never, gap);
        out.push({ leagueId: league.id, week: info.week, saved });
        continue;
      }
      if (league.status === "active") continue;
      const [{ week }, weeks] = await Promise.all([lineups.currentWeek(), lineups.leagueWeeks(league.id)]);
      const target = Math.max(1, Math.min(week, weeks));
      const board = await lineups.getScoreboard(league.id, target);
      if (!board.games.length) continue;
      const { saved } = await recordWinHistory(league.id, target, board.games, gap);
      out.push({ leagueId: league.id, week: target, saved });
    } catch (err) {
      console.error("[win-history] sweep failed", league.id, err);
    }
  }

  // Keep the table lean: a month of weeks is far more than any screen reads.
  await db
    .from("matchup_win_history")
    .delete()
    .lt("captured_at", new Date(Date.now() - 45 * 24 * 60 * 60_000).toISOString())
    .then(() => null, () => null);

  return { leagues: out.length, gapMinutes: Math.round(gap / 60_000), out };
}
