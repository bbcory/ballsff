/** League playoff odds: shared ranking inputs (roster strength, schedule, results) fed into the pure simulator. */
import { simulateOdds, type OddsTeam } from "./playoff-odds";

const cache = new Map<string, { at: number; value: Promise<unknown> }>();

async function build(leagueId: string) {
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
  const base = { teams, games: g.games, regularWeeks: g.regularWeeks, fieldSize: g.fieldSize };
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
