/**
 * The free throw by hand against the computer (rules `aim`, never ranked or online): hit the gold and it goes in (Cory, Dec 26), the gold's size
 * shows the rating, and beside it the ball still drops more often the better the shooter. An ordinary thumb makes about what the rating says
 * (77: about 76 of 100, 90: about 89); a steady thumb is worth about 12 more, a shaky one about 6 fewer.
 */
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Half the gold, in steps of the release either side of the aim: a better shooter's is bigger (60: the aim step, 77: one either side, 90: two). */
export const ftGold = (rating: number) => clamp(rating <= 77 ? 0.9 + (rating - 60) * 0.0294 : 1.4 + (rating - 77) * 0.0462, 0.8, 2.4);

/** The chance of a release `err` steps off the aim. */
export function ftOdds(rating: number, err: number, gold: number): number {
  const off = Math.abs(err) - gold;
  if (off <= 0) return 1;
  const near = clamp(rating < 60 ? 0.66 + (rating - 60) * 0.006 : rating < 77 ? 0.66 + (rating - 60) * 0.0053 : 0.75 + (rating - 77) * 0.0092, 0.3, 0.93);
  return Math.max(near - 0.2, near - 0.02 * off);
}
