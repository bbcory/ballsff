/**
 * What a real front office would never do in a trade (both franchises). One word for all of it: off, the computer
 * trades as it did. Only the computer's side is held to these; what you offer of your own is yours to give.
 * No saved franchise is touched: the rules are asked at the moment of the deal.
 */
export const TRADE_SENSE = { on: false };

/* ---- football ---- */

/** A starter this good, or better, is somebody a team counts on. */
export const GOOD = 75;

/**
 * The least a starter is worth to anybody, whatever he earns (football's trade points; a 1st is about 1150, a 2nd 420).
 * `talent` is his worth on the field alone, weighed by his position.
 */
export function starterFloor(qb: boolean, ovr: number, talent: number): number {
  // (76: the new overalls read a good starter in the high seventies.)
  if (qb && ovr >= 76) return Math.max(talent, 1_150);
  if (qb && ovr >= 72) return Math.max(talent * 0.6, 420);
  return ovr >= 85 ? talent : 0;
}

/** No first-round pick for a man over 31. */
export const tooOldForAFirst = (age: number) => age > 31;

/* ---- basketball ---- */

/** How many firsts the computer gives for the best man coming to it (`undefined`: nobody is coming). */
export function firstsFor(best: { ovr: number; age: number } | undefined): number {
  if (!best) return 9;
  if (best.age >= 33) return 0;
  return best.ovr >= 88 ? 9 : 2;
}

/** A top-five pick in his first season. */
export const prizeRookie = (p: { exp: number; draft?: readonly number[] | undefined }) =>
  p.exp === 0 && !!p.draft && p.draft[1] === 1 && p.draft[2]! <= 5;
