/**
 * Career — the night's goals pay (arcade look). They were shown before a game and twice after it, and reaching one gave nothing. Each one is
 * worth a part of a training point and a few followers: small, the smaller the more games a season has. It opens nothing: how far a rating can
 * go stays what it was, so no season gets past the records because of it. Pure.
 */
import type { Stage } from "./contract";
import type { Toward } from "./practice";

/** Of a training point, for each goal. A senior year is five games, a pro season eighty-two. */
export const GOAL: Record<Stage, number> = { hs: 0.2, college: 0.1, predraft: 0.1, pro: 0.03, retired: 0 };
/** Percent of his following, for each goal (less once he is far past what his play is worth, as with the week's answers). */
export const GOAL_FANS = 1;

export interface GoalPay {
  met: number;
  /** What one of them is worth, 0…1 of a training point. */
  each: number;
  toward: Toward;
}
/** Before the game: what they are for. */
export const goalWords = (stage: Stage, n: number) => {
  const p = Math.round(GOAL[stage] * 100);
  return p ? `${n > 1 ? "Each one" : "It"} is worth ${p >= 10 ? `${p}%` : "a small part"} of a training point and some followers.` : "";
};
