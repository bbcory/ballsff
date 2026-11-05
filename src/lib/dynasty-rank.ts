/**
 * Dynasty age model (client-safe). A player's dynasty worth is today's value
 * carried forward over the next five seasons along his position's age curve,
 * discounted the further out it goes.
 */

type Curve = { rampFrom: number; peakStart: number; peakEnd: number; decline: number };

const CURVES: Record<string, Curve> = {
  QB: { rampFrom: 21, peakStart: 25, peakEnd: 33, decline: 0.09 },
  RB: { rampFrom: 20, peakStart: 22, peakEnd: 26, decline: 0.16 },
  WR: { rampFrom: 20, peakStart: 24, peakEnd: 29, decline: 0.13 },
  TE: { rampFrom: 21, peakStart: 25, peakEnd: 30, decline: 0.13 },
  K: { rampFrom: 21, peakStart: 25, peakEnd: 38, decline: 0.04 },
  // Basketball (all positions share a curve; bigs age a touch faster).
  NBA: { rampFrom: 15, peakStart: 24, peakEnd: 30, decline: 0.1 },
  NBA_C: { rampFrom: 15, peakStart: 24, peakEnd: 29, decline: 0.12 },
};

const YEAR_WEIGHTS = [1, 0.8, 0.64, 0.5, 0.4];

export function ageCurve(key: string, age: number): number {
  const c = CURVES[key];
  if (!c) return 1;
  if (age < c.peakStart) {
    const t = Math.max(0, (age - c.rampFrom) / Math.max(1, c.peakStart - c.rampFrom));
    return 0.72 + 0.28 * t;
  }
  if (age <= c.peakEnd) return 1;
  return Math.max(0, 1 - c.decline * (age - c.peakEnd));
}

/**
 * Multiplier on current value for dynasty purposes. ~1.0 for a player in the
 * middle of his prime, above 1 for young risers, well below 1 for players near
 * the cliff. Team defenses don't age.
 */
export function dynastyAgeMultiplier(curveKey: string, age: number | null | undefined, experience?: number | null) {
  if (curveKey === "DEF" || !CURVES[curveKey]) return 1;
  const a = age && age > 15 ? age : 25;
  // The curve is read RELATIVE to today. Current value already reflects how
  // good he is at his current age, so year 0 is always 1 and each later year is
  // (level at that age) / (level today). Reading the curve's absolute level
  // instead cut a productive 30-year-old back to 36% of himself before a single
  // future year was counted, and credited young players' growth twice.
  const now = Math.max(0.05, ageCurve(curveKey, a));
  let sum = 0;
  let w = 0;
  YEAR_WEIGHTS.forEach((wy, y) => {
    sum += wy * (ageCurve(curveKey, a + y) / now);
    w += wy;
  });
  let mult = sum / w;
  // Young players with little tape carry extra upside the numbers don't show yet.
  if (experience != null && experience <= 1 && a <= 23) mult *= 1.08;
  return Math.min(1.7, Math.max(0.25, mult));
}

export function nbaCurveKey(positions: string[]) {
  return positions.length === 1 && positions[0] === "C" ? "NBA_C" : "NBA";
}

export interface DynastyRankRow {
  id: string;
  name: string;
  position: string;
  team: string | null;
  age: number | null;
  headshot: string | null;
  redraftRank: number;
  dynastyRank: number;
  score: number;
  market: number | null;
  model: number;
  ageMult: number;
}
