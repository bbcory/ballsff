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

/** Draft-market overall pick for each position rank (index 0 = the position's #1), e.g. QB: [22, 31, 47, …]. */
export type MarketAnchors = Partial<Record<string, number[]>>;

/** How much the market's position placement counts vs our own value order. */
export const MARKET_WEIGHT = 0.5;

export function overallValueOrder<T extends { position: string; points: number }>(items: T[], anchors?: MarketAnchors): T[] {
  const byPos = new Map<string, number[]>();
  for (const it of items) byPos.set(it.position, [...(byPos.get(it.position) ?? []), it.points]);
  const baseline = new Map<string, number>();
  for (const [pos, pts] of byPos) {
    const sorted = [...pts].sort((a, b) => b - a);
    const idx = Math.min((BASELINE_RANK[pos] ?? 12) - 1, sorted.length - 1);
    baseline.set(pos, sorted[Math.max(idx, 0)] ?? 0);
  }
  const value = (it: T) => (it.points - (baseline.get(it.position) ?? 0)) * (POSITION_WEIGHT[it.position] ?? 1);
  const ours = [...items].sort((a, b) => value(b) - value(a) || b.points - a.points);
  if (!anchors) return ours;

  // Reference the draft market for *where* each position's Nth player belongs —
  // never which player — so QBs land near where they're actually drafted.
  const posSeen = new Map<string, number>();
  const keyed = ours.map((it, i) => {
    const k = posSeen.get(it.position) ?? 0;
    posSeen.set(it.position, k + 1);
    const curve = anchors[it.position];
    const slot = curve && curve.length ? (curve[k] ?? curve[curve.length - 1]! + (k - curve.length + 1) * 6) : null;
    return { it, key: slot === null ? i + 1 : (i + 1) * (1 - MARKET_WEIGHT) + slot * MARKET_WEIGHT, i };
  });
  return keyed.sort((a, b) => a.key - b.key || a.i - b.i).map((x) => x.it);
}

/** Overall draft-market slots per position from Sleeper ADP. Empty when the feed has none. */
export function anchorsFromAdp(rows: { position: string; adp: number | null }[]): MarketAnchors {
  const all = rows.filter((r) => r.adp !== null && r.adp > 0 && r.adp < 999).sort((a, b) => a.adp! - b.adp!);
  const out: Record<string, number[]> = {};
  all.forEach((r, i) => (out[r.position] ??= []).push(i + 1));
  return out;
}

/**
 * Overall order from the rank assistant: our position order, each position put on
 * one scale by Sleeper's next-4-weeks points, then nudged toward draft-market placement.
 */
export function overallFromAssist<R extends { player_id: string; position: string; enginePosRank: number; sleeperNext4: number; proj_ppr: number }>(rows: R[], anchors?: MarketAnchors): R[] {
  const byPos = new Map<string, R[]>();
  for (const r of rows) byPos.set(r.position, [...(byPos.get(r.position) ?? []), r]);
  const scored: { row: R; position: string; points: number }[] = [];
  for (const [pos, list] of byPos) {
    const scale = list.map((r) => (r.sleeperNext4 > 0 ? r.sleeperNext4 : r.proj_ppr * 4)).sort((a, b) => b - a);
    [...list].sort((a, b) => a.enginePosRank - b.enginePosRank).forEach((r, i) => scored.push({ row: r, position: pos, points: scale[i] ?? 0 }));
  }
  return overallValueOrder(scored, anchors).map((x) => x.row);
}
