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
}

export const POWER_WEIGHTS = { winPct: 0.25, ppg: 0.25, recent: 0.15, strength: 0.35 } as const;

function z(values: number[]) {
  const mean = values.reduce((a, b) => a + b, 0) / (values.length || 1);
  const sd = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / (values.length || 1)) || 1;
  return values.map((v) => (v - mean) / sd);
}

export function powerScores(teams: PowerInput[]) {
  const keys = Object.keys(POWER_WEIGHTS) as (keyof typeof POWER_WEIGHTS)[];
  const zs = Object.fromEntries(keys.map((k) => [k, z(teams.map((t) => t[k]))])) as Record<keyof typeof POWER_WEIGHTS, number[]>;
  return teams
    .map((t, i) => ({ id: t.id, score: keys.reduce((n, k) => n + POWER_WEIGHTS[k] * zs[k][i]!, 0) }))
    .sort((a, b) => b.score - a.score);
}
