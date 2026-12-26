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
  /** The hand he has it in until he goes: 1 his left, -1 his right. (Crossing over to that side, it starts in the other one.) */
  hand?: 1 | -1;
}
const ON: Partial<Record<Habit, string>> = { back: "gd_back", up: "gd_chest", reaches: "gd_low", jumps: "w_toes" };
const WITH: Partial<Record<Habit, string>> = { shoots: "o_tall", fakes: "o_jab", rim: "o_ankle", waits: "o_yawn" };

/** From here on it is room he gives (feet): the rules' two are 2.7 and 7. */
const ROOM = 4.8;

/**
 * `off`: he means to stand off his man just now (a man who has no way of guarding that is his alone changes, and it shows). `away`: how far
 * off he really is, in feet: on his way there, or by the rim where everybody guards close, he says neither.
 */
export function bodyOf(k: Habit | null, off: boolean, away: number): Body | null {
  if (!k) return null;
  let guard = ON[k] ?? (k === "shadesLeft" || k === "shadesRight" ? "guard" : off ? "gd_back" : "gd_chest");
  if ((guard === "gd_back" && away < ROOM) || (guard === "gd_chest" && away >= ROOM)) guard = "guard";
  const handle = WITH[k];
  return { guard, ...(handle ? { handle } : {}), ...(k === "left" ? { hand: 1 } : k === "right" ? { hand: -1 } : {}) };
}
/** What this man's body says, one on one; null for a person's man and in every other game. */
export function habitBody(sim: HoopSim, e: Ent): Body | null {
  const p = sim.park;
  if (!p?.rules.run || p.people.has(e.i)) return null;
  const o = sim.ents[e.man];
  return bodyOf(habitOf(sim, e.team), standsOff(sim, e.team), o ? Math.hypot(o.x - e.x, o.y - e.y) : 0);
}
