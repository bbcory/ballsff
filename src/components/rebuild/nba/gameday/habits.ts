/**
 * One on one at the Cage: each man has one thing he always does (lib/park/game/stand.ts), and it is to be seen in his body before anybody has
 * found it out. So he doesn't go through all the ways of standing as everybody else does: he has one, and keeps it.
 * Only what the rules really do is shown. A habit with nothing drawn that says it (or that shows in where he stands) gives nothing here.
 */
import { habitOf, standsOff, type Habit } from "@/lib/park/game/stand";
import type { Ent, HoopSim } from "@/lib/rebuild/nba/play/sim";

export interface Body {
  /** How he stands on the man with the ball. */
  guard?: string;
  /** How he stands with the ball himself. */
  handle?: string;
  /** The hand he keeps it in while he stands there: 1 his left, -1 his right. */
  hand?: 1 | -1;
}
const ON: Partial<Record<Habit, string>> = { back: "gd_back", up: "gd_chest", reaches: "gd_low" };
const WITH: Partial<Record<Habit, string>> = { shoots: "o_tall", fakes: "o_jab", rim: "o_ankle" };

/** `off`: he stands off his man just now (a man who has no way of guarding that is his alone changes, and it shows). */
export function bodyOf(k: Habit | null, off: boolean): Body | null {
  if (!k) return null;
  const guard = ON[k] ?? (k === "jumps" || k === "shadesLeft" || k === "shadesRight" ? undefined : off ? "gd_back" : "gd_chest");
  const handle = WITH[k];
  return { ...(guard ? { guard } : {}), ...(handle ? { handle } : {}), ...(k === "left" ? { hand: 1 } : k === "right" ? { hand: -1 } : {}) };
}
/** What this man's body says, one on one; null for a person's man and in every other game. */
export function habitBody(sim: HoopSim, e: Ent): Body | null {
  const p = sim.park;
  return !p?.rules.run || p.people.has(e.i) ? null : bodyOf(habitOf(sim, e.team), standsOff(sim, e.team));
}
