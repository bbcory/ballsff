/**
 * Order of teams inside one standings group (division, conference). Pure, tested in tests/standings-order.test.ts.
 *
 * Dec 21, 2026: ESPN's standings feed stopped sending groups in standings order: NBA divisions came worst-first,
 * NFL divisions alphabetical (Scores showed the 1-13 Dolphins second in the AFC East, ahead of the 7-6 Patriots).
 * Every pro league sends each team's playoff seed, which already carries the tiebreakers, so that comes first.
 * Hockey and soccer rank by points and keep the feed's order when seeds are missing; college keeps the feed's
 * order (conference record decides there, not overall record).
 */
export interface OrderInput {
  /** Playoff seed from the feed, 0 or missing when it has none. */
  seed: number;
  winPct: number;
  wins: number;
  points: number;
}

const BY_RECORD = new Set(["nfl", "nba", "wnba", "mlb"]);
const BY_POINTS = new Set(["nhl", "soccer"]);

/** Indexes of `rows` in standings order (best first). Ties keep the feed's order. */
export function standingsOrder(sport: string, rows: OrderInput[]): number[] {
  const idx = rows.map((_, i) => i);
  const seeds = rows.map((r) => r.seed);
  const seeded = rows.length > 1 && seeds.every((s) => Number.isFinite(s) && s > 0) && new Set(seeds).size === seeds.length;
  if (seeded) return idx.sort((a, b) => rows[a]!.seed - rows[b]!.seed || a - b);
  if (BY_RECORD.has(sport)) return idx.sort((a, b) => rows[b]!.winPct - rows[a]!.winPct || rows[b]!.wins - rows[a]!.wins || a - b);
  if (BY_POINTS.has(sport)) return idx.sort((a, b) => rows[b]!.points - rows[a]!.points || a - b);
  return idx;
}
