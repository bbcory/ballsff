/**
 * Which way an arcade man handles the ball (clips from scripts/athlete/anim/arcade_handle.py). Like finishes.ts, every choice
 * comes from things both phones have: who he is and the game's step.
 */
import type { MoveKind } from "@/lib/rebuild/nba/play/sim";
import { BASKETBALL, fit, type Skills } from "../../gameday/fit";
import { roll } from "./finishes";

const STANDING = ["hset", "o_low", "o_shake", "o_jab", "o_tall", "o_point", "o_call", "o_wipe", "o_shield", "o_rock", "o_calm", "o_clear", "o_say", "o_hitch", "o_creep", "o_tap", "o_mine"] as const;
/** The standing dribble he is in: a new one every few seconds, in an order of his own, and never the one he has just done. */
export function handleOf(id: string, n: number): string {
  const at = Math.floor(n / 220 + roll("handle", id));
  const from = Math.floor(roll("first", id) * STANDING.length);
  // (Any step that shares no factor with how many there are goes through all of them.)
  const by = [2, 3, 5, 7][Math.floor(roll("way", id) * 4)]!;
  return STANDING[(from + at * by) % STANDING.length]!;
}

/** The dribble moves for each thing the game can call for. `cross`: the ones that take the ball to his other hand. */
const CROSS = ["m_cross", "m_xlow", "m_xwide", "m_shammy", "m_xhesi", "m_xpull", "m_xfloat", "m_xinout", "m_xaway", "m_xskip"] as const;
const MOVES: Record<Exclude<MoveKind, "spin">, readonly string[]> = {
  // (Going the way of the hand he has it in, there is nothing to cross: he sells it and stays.)
  cross: ["m_inout", "m_inoutlow", "m_xdouble", "m_half", "m_xtween", "m_shoulder"],
  between: ["m_between", "m_tweenlow", "m_tweentall", "m_tweentwo", "m_tweencross", "m_knee"],
  behind: ["m_behind", "m_behindlow", "m_btbcross", "m_wrapwide", "m_behindtween", "m_behindslide"],
  inout: ["m_inout", "m_inoutlow", "m_half", "m_inout2", "m_inoutwide"],
  hesi: ["m_hesi", "m_stutter", "m_lookoff", "m_hop", "m_hang", "m_rocker", "m_shimmy", "m_sky", "m_rattle"],
  back: ["m_back", "m_snatch", "m_backtween", "m_hopback", "m_retreat", "m_sidestep"],
  burst: ["m_push", "m_jab", "m_dip", "m_throwby"],
};
/** Which one: by the step the game called it on, how well he handles it (`sk`), and not the one he did last. */
export function dribbleOf(kind: MoveKind, across: boolean, id: string, n: number, last: string, sk?: Skills): string | null {
  if (kind === "spin") return null;
  const all = (kind === "cross" && across ? CROSS : MOVES[kind]).filter((m) => m !== last);
  return leaning(all, roll("dribble", n, id), sk);
}
/** One of them, by how well each fits him. `u`: 0…1. */
export function leaning(all: readonly string[], u: number, sk?: Skills): string {
  const w = all.map((m) => fit(BASKETBALL.get(m), sk));
  let x = u * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < all.length; i++) if ((x -= w[i]!) < 0) return all[i]!;
  return all[all.length - 1]!;
}
