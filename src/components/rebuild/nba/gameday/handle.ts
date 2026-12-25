/**
 * Which way an arcade man handles the ball (clips from scripts/athlete/anim/arcade_handle.py). Like finishes.ts, every choice
 * comes from things both phones have: who he is and the game's step.
 */
import { roll } from "./finishes";

const STANDING = ["hset", "o_low", "o_shake", "o_jab", "o_tall", "o_point", "o_call", "o_wipe"] as const;
/** The standing dribble he is in: a new one every few seconds, in an order of his own, and never the one he has just done. */
export function handleOf(id: string, n: number): string {
  const at = Math.floor(n / 220 + roll("handle", id));
  const from = Math.floor(roll("first", id) * STANDING.length);
  const by = [1, 3, 5, 7][Math.floor(roll("way", id) * 4)]!;
  return STANDING[(from + at * by) % STANDING.length]!;
}
