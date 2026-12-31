/**
 * The end of a game at the Park, new look (Shore, Old Gym, Cage): the same moment as inside (night-end.ts), the winners round the man who decided it. What is different out
 * here: there may be one winner or three of them, and the card after it is as wide as its words.
 */
/** How far the picture stays off them (1 = a career game's): so many winners. Far enough that arms thrown up in a jump stay in it. */
export const backFor = (winners: number): number => (winners <= 1 ? 1 : winners <= 3 ? 1.15 : 1.3);
/** How far the picture moves over (of its width) so that they stand in the middle of what the card leaves free. */
export const besideCard = (card: number, wide: number): number => Math.min(0.225, Math.max(0, card) / Math.max(1, wide) / 2);
