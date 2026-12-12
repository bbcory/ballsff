/**
 * Fantasy Stats I/O (pure math in fantasy-stats.ts). One saved copy per league per finished week
 * (lab_cache `fantasy-stats:v1:<league>:<season>:<lastFinal>`): the numbers only change when a week
 * ends or a stat is corrected, so it is rebuilt at most every six hours and never per viewer.
 * Football leagues only for now.
 */
import type { CareerLine, CareerStats, LeagueStats, StatsInput, StatsPlayer } from "./fantasy-stats";

/**
 * Saved lineups for past weeks can only be trusted from here on. Before Nov 13, 2026 opening a
 * past week rewrote it to today's roster, so a week's lineup is not a record of who was started.
 */
const LINEUP_RECORD_FROM: Record<number, number> = { 2026: 10 };

export interface LeagueFantasyStats extends LeagueStats {
  season: number;
  lastFinal: number;
  /** Why there is nothing to show, when there isn't. */
  empty: null | "sport" | "no_weeks";
  /** The first week whose lineups are on record, when that is later than the league's first week. */
  lineupsFrom: number | null;
}

const EMPTY = (season: number, empty: LeagueFantasyStats["empty"]): LeagueFantasyStats => ({
  teams: [], weeks: [], lineupWeeks: [], leaders: [], notes: { best: null, worst: null }, season, lastFinal: 0, empty, lineupsFrom: null,
});

async function build(leagueId: string): Promise<LeagueFantasyStats> {
  const { computeFantasyStats } = await import("./fantasy-stats");
  const { regularWeeks } = await import("./league-settings");
  const { buildSuperlativesInput } = await import("./superlatives.server");
  const { input, season, lastFinal, settings, teams } = await buildSuperlativesInput(leagueId, { lean: true });
  const regular = new Set(regularWeeks(settings.schedule));
  const weeks = input.weeks.filter((w) => regular.has(w) && w <= lastFinal);
  if (!weeks.length) return EMPTY(season, "no_weeks");
  const from = LINEUP_RECORD_FROM[season] ?? 1;
  const lineupWeeks = weeks.filter((w) => w >= from);
  const players = new Map<string, StatsPlayer>();
  for (const [id, f] of input.facts) players.set(id, { id, name: f.name, position: f.position, headshot: f.headshot, pts: f.pts, proj: f.proj });
  const logos = new Map((teams as { id: string; logo?: string | null }[]).map((t) => [t.id, t.logo ?? null]));
  const stats: StatsInput = {
    teams: input.teams.map((t) => ({ id: t.id, name: t.name, logo: logos.get(t.id) ?? null })),
    weeks, lineupWeeks, games: input.games.filter((g) => regular.has(g.week)),
    score: input.score,
    lineup: (t, w) => { const l = input.lineup(t, w); return l ? { starters: l.starters, bench: l.bench } : null; },
    players, slots: settings.slots,
  };
  const out = computeFantasyStats(stats);
  return { ...out, season, lastFinal, empty: null, lineupsFrom: lineupWeeks.length && lineupWeeks[0]! > weeks[0]! ? lineupWeeks[0]! : null };
}

export async function leagueFantasyStats(leagueId: string): Promise<LeagueFantasyStats> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: league } = await db.from("leagues").select("id, sport").eq("id", leagueId).maybeSingle();
  const { currentWeek } = await import("./lineup.server");
  const { season, week } = await currentWeek();
  if (!league || String(league.sport ?? "nfl") !== "nfl") return EMPTY(season, "sport");
  const { durableFeed } = await import("./lab-cache.server");
  return durableFeed<LeagueFantasyStats>(`fantasy-stats:v1:${leagueId}:${season}:${week - 1}`, 6 * 3_600_000, 8 * 86_400_000, () => build(leagueId));
}

export interface MyFantasyStats { season: number; career: CareerStats | null }

/** One person's numbers across their football leagues this season (profile). At most eight leagues. */
export async function careerFantasyStats(userId: string): Promise<MyFantasyStats> {
  const { careerStats } = await import("./fantasy-stats");
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { currentWeek } = await import("./lineup.server");
  const { season } = await currentWeek();
  const { data: mine } = await db.from("teams_v2").select("id, name, league_id").eq("owner_user_id", userId).limit(40);
  const leagueIds = [...new Set((mine ?? []).map((t) => t.league_id as string))];
  if (!leagueIds.length) return { season, career: null };
  const { data: leagues } = await db.from("leagues").select("id, name, sport, is_test_league, league_format").in("id", leagueIds);
  const football = (leagues ?? []).filter((l) => String(l.sport ?? "nfl") === "nfl" && !l.is_test_league && l.league_format !== "playoff").slice(0, 8);
  const lines: CareerLine[] = [];
  for (const l of football) {
    const stats = await leagueFantasyStats(l.id as string).catch(() => null);
    const myTeams = new Set((mine ?? []).filter((t) => t.league_id === l.id).map((t) => t.id as string));
    const team = stats?.teams.find((t) => myTeams.has(t.teamId));
    if (!stats || !team || !team.weeks.length) continue;
    lines.push({
      leagueId: l.id as string, league: String(l.name ?? "League"), team: team.name, teams: stats.teams.length,
      stats: { record: team.record, lineup: team.lineup, scoring: team.scoring, luck: team.luck, ranks: team.ranks },
    });
  }
  return { season, career: lines.length ? careerStats(lines) : null };
}
