/**
 * "Shadow their best receiver" (the game plan, gameplan.ts) in a franchise game played by hand (Dec 31, 2026; before, the switch said so and nothing happened).
 * Counted, 8,000 downs a call, nobody at the stick: in "zone" their best receiver catches 73 in 100 thrown to him instead of 77, three deep 80 for 84 and 10.0 yards a throw for 12.1; two deep nothing; in
 * man nothing, the first corner has the first receiver already. (In a simmed game the switch does nothing either: no team of the 32 has its best receiver anywhere but first.)
 * The top corner trades places with whoever stands over their best receiver, and has him man to man whatever is called. What it costs: in a zone his own place is empty. Pure.
 */
import type { Lineup } from "../depth";
import type { Player } from "../types";

/** THE SWITCH for games that begin now, in the new look. */
export const SHADOW = { on: true };

export interface Shadow {
  /** The corner's place he takes. */
  role: "CB1" | "CB2" | "CB3";
  slot: "WR1" | "WR2" | "SLOT";
}
const OVER = { WR1: "CB1", WR2: "CB2", SLOT: "CB3" } as const;

/** `men`: who stands where for them. `third`: the third corner's place is somebody else's in this front (a linebacker): nobody trades with him. */
export function shadowOf(men: readonly { role: string; p: Player }[], def: Lineup, third: boolean): Shadow | null {
  if (!def.CB[0]) return null;
  let best: { slot: Shadow["slot"]; ovr: number } | null = null;
  for (const slot of ["WR1", "WR2", "SLOT"] as const) {
    const p = men.find((m) => m.role === slot)?.p;
    if (p && p.p === "WR" && (!best || p.ovr > best.ovr)) best = { slot, ovr: p.ovr };
  }
  if (!best) return null;
  const role = OVER[best.slot];
  if ((role === "CB2" && !def.CB[1]) || (role === "CB3" && (third || !def.CB[2]))) return null;
  return { role, slot: best.slot };
}

/** The same man's place with and without the trade (and back): so whoever plays the top corner goes on playing him. */
export const traded = (s: Shadow | null, role: string): string => (!s || s.role === "CB1" ? role : role === "CB1" ? s.role : role === s.role ? "CB1" : role);
