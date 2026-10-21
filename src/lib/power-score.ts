/** Power score: record and points count, but roster strength and form matter too. */
export interface PowerInput {
  id: string;
  winPct: number;
  /** Points per game this season. */
  ppg: number;
  /** Average of the last three weeks. */
  recent: number;
  /** Projected weekly points from the healthy best starters. */
  strength: number;
  /** Share of all other teams outscored each week (luck-free record), 0-1. */
  allPlay?: number;
  /** Average points per game of opponents already faced (higher = tougher). */
  sosPast?: number;
  /** Average projected strength of the next few opponents (higher = tougher). */
  sosFuture?: number;
}

/** Weights on z-scores. Negative = a tougher upcoming schedule lowers the score. */
export const POWER_WEIGHTS = { winPct: 0.3, allPlay: 0.1, ppg: 0.12, recent: 0.08, strength: 0.25, sosPast: 0.08, sosFuture: -0.07 } as const;

type Game = { week: number; a: string; b: string };

/** All-play record, past strength of schedule and upcoming schedule for every team. */
export function scheduleMetrics(
  ids: string[],
  games: Game[],
  scoreOf: (team: string, week: number) => number,
  strengthOf: (team: string) => number,
  last: number,
  week: number,
) {
  const ppg = new Map(ids.map((id) => {
    const w = Array.from({ length: Math.max(0, last) }, (_, i) => scoreOf(id, i + 1)).filter((x) => x > 0);
    return [id, w.length ? w.reduce((a, b) => a + b, 0) / w.length : 0];
  }));
  const out = new Map<string, { allPlay: number; sosPast: number; sosFuture: number }>();
  for (const id of ids) {
    let beat = 0, faced = 0;
    for (let w = 1; w <= last; w++) {
      const mine = scoreOf(id, w);
      if (!(mine > 0)) continue;
      for (const o of ids) if (o !== id && scoreOf(o, w) > 0) { faced++; if (mine > scoreOf(o, w)) beat++; else if (mine === scoreOf(o, w)) beat += 0.5; }
    }
    const oppOf = (g: Game) => (g.a === id ? g.b : g.b === id ? g.a : null);
    const past = games.filter((g) => g.week <= last && oppOf(g)).map((g) => ppg.get(oppOf(g)!) ?? 0);
    const next = games.filter((g) => g.week >= week && g.week < week + 3 && oppOf(g)).map((g) => strengthOf(oppOf(g)!));
    const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
    out.set(id, { allPlay: faced ? beat / faced : 0.5, sosPast: avg(past), sosFuture: avg(next) });
  }
  return out;
}

function z(values: number[]) {
  const mean = values.reduce((a, b) => a + b, 0) / (values.length || 1);
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / (values.length || 1)) || 1;
  return values.map((v) => (v - mean) / sd);
}

export function powerScores(teams: PowerInput[]) {
  const keys = Object.keys(POWER_WEIGHTS) as (keyof typeof POWER_WEIGHTS)[];
  const zs = Object.fromEntries(keys.map((k) => [k, z(teams.map((t) => t[k] ?? 0))])) as Record<keyof typeof POWER_WEIGHTS, number[]>;
  return teams
    .map((t, i) => ({ id: t.id, score: keys.reduce((n, k) => n + POWER_WEIGHTS[k] * zs[k][i]!, 0) }))
    .sort((a, b) => b.score - a.score);
}
