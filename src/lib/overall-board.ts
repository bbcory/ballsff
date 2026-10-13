/**
 * Puts players of different positions on one overall scale.
 *
 * Raw projected points flood the top with quarterbacks (they score the most
 * but only one starts). Instead each player is valued by points above the
 * last startable player at his position, so a QB12 at 16 is roughly a waiver
 * body while a TE1 at 20 is a big edge.
 */
const BASELINE_RANK: Record<string, number> = { QB: 13, RB: 30, WR: 36, TE: 12, K: 10, DEF: 10 };
/** Kickers and defenses are streamable, so their edge counts less. */
const POSITION_WEIGHT: Record<string, number> = { K: 0.4, DEF: 0.5 };

export function overallValueOrder<T extends { position: string; points: number }>(items: T[]): T[] {
  const byPos = new Map<string, number[]>();
  for (const it of items) byPos.set(it.position, [...(byPos.get(it.position) ?? []), it.points]);
  const baseline = new Map<string, number>();
  for (const [pos, pts] of byPos) {
    const sorted = [...pts].sort((a, b) => b - a);
    const idx = Math.min((BASELINE_RANK[pos] ?? 12) - 1, sorted.length - 1);
    baseline.set(pos, sorted[Math.max(idx, 0)] ?? 0);
  }
  const value = (it: T) => (it.points - (baseline.get(it.position) ?? 0)) * (POSITION_WEIGHT[it.position] ?? 1);
  return [...items].sort((a, b) => value(b) - value(a) || b.points - a.points);
}
