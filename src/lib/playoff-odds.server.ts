/** League playoff odds: shared ranking inputs (roster strength, schedule, results) fed into the pure simulator. */
import { simulateOdds, type OddsTeam } from "./playoff-odds";

export type WhatIfPick = { week: number; winner: string; loser: string };

const cache = new Map<string, { at: number; value: Promise<unknown> }>();
const baseCache = new Map<string, { at: number; value: Promise<OddsBase> }>();

type OddsBase = { season: number; week: number; teams: OddsTeam[]; games: { week: number; a: string; b: string }[]; regularWeeks: number; fieldSize: number; median: boolean; wildcards: number };

async function loadBase(leagueId: string): Promise<OddsBase> {
  const { gather } = await import("./power-rankings-ai.server");
  const g = await gather(leagueId);
  // Roto leagues have no weekly wins to simulate; their race is the roto table itself.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: lg } = await (supabaseAdmin as any).from("leagues").select("scoring_format").eq("id", leagueId).maybeSingle();
  const roto = lg?.scoring_format === "roto";
  const teams: OddsTeam[] = roto ? [] : g.inputs.map((i) => {
    const weekly = new Map<number, number>();
    for (let w = 1; w < g.week; w++) {
      const v = g.scoreOf(i.id, w);
      if (v > 0) weekly.set(w, v);
    }
    return { id: i.id, name: String(i.facts["team"] ?? "Team"), weekly, strength: i.strength };
  });
  return { season: g.season, week: g.week, teams, games: g.games, regularWeeks: g.regularWeeks, fieldSize: g.fieldSize, median: Boolean(g.median), wildcards: Number(g.wildcards ?? 0) };
}

/** Inputs for the simulator, shared by the odds page and what-if runs (10 min per league). */
function oddsBase(leagueId: string): Promise<OddsBase> {
  const hit = baseCache.get(leagueId);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.value;
  const value = loadBase(leagueId);
  baseCache.set(leagueId, { at: Date.now(), value });
  value.catch(() => baseCache.delete(leagueId));
  return value;
}

async function build(leagueId: string) {
  const g = await oddsBase(leagueId);
  const base = { teams: g.teams, games: g.games, regularWeeks: g.regularWeeks, fieldSize: g.fieldSize, median: g.median, wildcards: g.wildcards };
  const now = simulateOdds({ ...base, currentWeek: g.week });
  // Last week's odds (same team levels, one fewer week of results) for the swing column.
  const prev = g.week > 1 ? simulateOdds({ ...base, currentWeek: g.week - 1, sims: 4000 }) : null;
  const prevBy = new Map((prev?.teams ?? []).map((t) => [t.id, t.playoffPct]));
  return {
    season: g.season,
    week: g.week,
    ...now,
    regularSeasonOver: g.week > g.regularWeeks,
    teams: now.teams.map((t) => ({ ...t, swing: prevBy.has(t.id) ? Math.round((t.playoffPct - prevBy.get(t.id)!) * 10) / 10 : null })),
  };
}

export type LeaguePlayoffOdds = Awaited<ReturnType<typeof build>>;

export function getPlayoffOdds(leagueId: string): Promise<LeaguePlayoffOdds> {
  const hit = cache.get(leagueId);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.value as Promise<LeaguePlayoffOdds>;
  const value = build(leagueId);
  cache.set(leagueId, { at: Date.now(), value });
  value.catch(() => cache.delete(leagueId));
  return value;
}

/**
 * Playoff odds with some remaining results picked (the "what if" machine).
 * Picks for games already played, or between teams that don't meet that week, are ignored.
 */
export async function getWhatIfOdds(leagueId: string, picks: WhatIfPick[]) {
  const g = await oddsBase(leagueId);
  const real = new Set(g.games.filter((x) => x.week >= g.week && x.week <= g.regularWeeks).map((x) => `${x.week}|${[x.a, x.b].sort().join("|")}`));
  const forced = picks.filter((p) => real.has(`${p.week}|${[p.winner, p.loser].sort().join("|")}`));
  const res = simulateOdds({ teams: g.teams, games: g.games, regularWeeks: g.regularWeeks, fieldSize: g.fieldSize, currentWeek: g.week, sims: 5000, forced, median: g.median, wildcards: g.wildcards });
  return { week: g.week, applied: forced.length, fieldSize: res.fieldSize, byes: res.byes, teams: res.teams.map(({ id, name, record, playoffPct, byePct, champPct, avgSeed, status, projWins, projLosses }) => ({ id, name, record, playoffPct, byePct, champPct, avgSeed, status, projWins, projLosses })) };
}

export type WhatIfOdds = Awaited<ReturnType<typeof getWhatIfOdds>>;

/** The remaining regular-season schedule, for the what-if picker. */
export async function remainingSchedule(leagueId: string) {
  const g = await oddsBase(leagueId);
  const name = new Map(g.teams.map((t) => [t.id, t.name]));
  return {
    week: g.week,
    regularWeeks: g.regularWeeks,
    games: g.games
      .filter((x) => x.week >= g.week && x.week <= g.regularWeeks && name.has(x.a) && name.has(x.b))
      .sort((x, y) => x.week - y.week)
      .map((x) => ({ week: x.week, a: x.a, b: x.b, aName: name.get(x.a)!, bName: name.get(x.b)! })),
  };
}
