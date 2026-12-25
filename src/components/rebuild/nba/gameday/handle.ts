/**
 * Which way an arcade man handles the ball (clips from scripts/athlete/anim/arcade_handle.py). Like finishes.ts, every choice
 * comes from things both phones have: who he is and the game's step.
 */
import type { MoveKind } from "@/lib/rebuild/nba/play/sim";
import { roll } from "./finishes";

const STANDING = ["hset", "o_low", "o_shake", "o_jab", "o_tall", "o_point", "o_call", "o_wipe"] as const;
/** The standing dribble he is in: a new one every few seconds, in an order of his own, and never the one he has just done. */
export function handleOf(id: string, n: number): string {
  const at = Math.floor(n / 220 + roll("handle", id));
  const from = Math.floor(roll("first", id) * STANDING.length);
  const by = [1, 3, 5, 7][Math.floor(roll("way", id) * 4)]!;
  return STANDING[(from + at * by) % STANDING.length]!;
}

/** The dribble moves for each thing the game can call for. `cross`: the ones that take the ball to his other hand. */
const CROSS = ["m_cross", "m_xlow", "m_xwide", "m_shammy", "m_inoutcross"] as const;
const MOVES: Record<Exclude<MoveKind, "spin">, readonly string[]> = {
  // (Going the way of the hand he has it in, there is nothing to cross: he sells it and stays.)
  cross: ["m_inout", "m_inoutlow", "m_xdouble", "m_xtween"],
  between: ["m_between", "m_tweenlow", "m_tween3"],
  behind: ["m_behind", "m_behindlow", "m_btbcross"],
  inout: ["m_inout", "m_inoutlow", "m_inoutcross"],
  hesi: ["m_hesi", "m_stutter", "m_lookoff"],
  back: ["m_back", "m_snatch", "m_backtween"],
  burst: ["m_push", "m_jab"],
};
/** Which one: by the step the game called it on, and not the one he did last. */
export function dribbleOf(kind: MoveKind, across: boolean, id: string, n: number, last: string): string | null {
  if (kind === "spin") return null;
  const all = (kind === "cross" && across ? CROSS : MOVES[kind]).filter((m) => m !== last);
  return all[Math.floor(roll("dribble", n, id) * all.length)]!;
}
