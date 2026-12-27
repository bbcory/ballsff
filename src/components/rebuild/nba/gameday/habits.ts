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
  /** He doesn't get down into a stance for it: he stands and walks along upright. (Sliding, a man's arms go out wide, and he looks like everybody.) */
  tall?: boolean;
  /** How he stands with the ball himself. */
  handle?: string;
  /** The hand he has it in until he goes: 1 his left, -1 his right. (Crossing over to that side, it starts in the other one.) */
  hand?: 1 | -1;
  /** All of him, from his feet up, so that it is to be seen from the game's camera on a phone: back (radians), to his left (-: right), and out to the ball's side. */
  back?: number;
  side?: number;
  toBall?: number;
  /** He doesn't dribble while he stands there: he holds it like this (a wind-up, and how far into it). */
  hold?: readonly [string, number];
  /** Hops on the spot: how high (feet). */
  hop?: number;
}
/**
 * Seen from the game's camera he is a quarter of a phone's height, and whoever is right up on you is behind your own man. A hand held a
 * little differently says nothing there: it has to be the shape of all of him, or it has to stick out past your man.
 */
const ROOMY: Body = { guard: "i_hips", tall: true, back: 0.1 };
const WALL: Body = { guard: "gd_chest" };
const ON: Partial<Record<Habit, Body>> = {
  back: ROOMY,
  up: WALL,
  // (Out to the side the ball is on, an arm down at it.)
  reaches: { guard: "gd_low", toBall: 0.45, back: -0.1 },
  jumps: { guard: "w_toes", tall: true, hop: 0.5 },
};
const WITH: Partial<Record<Habit, Body>> = {
  // (Up at his forehead in both hands: he is not going anywhere.)
  shoots: { hold: ["t_pump", 0.3] },
  // (Bent right down at you, a foot stuck out: he wants you to come.)
  fakes: { handle: "o_jab", back: -0.3 },
  // (Seen from behind a man bent forward is only a shorter man. An arm straight up at the basket is to be seen over him: that is where he is going.
  //  Nobody else here has it.)
  rim: { handle: "o_call" },
  // (His own, and it promises nothing: what he does comes later, in the middle of his drive. One knows him again by it.)
  pulls: { handle: "o_sway" },
  waits: { handle: "o_yawn" },
  // (His weight and the ball are there before he goes.)
  left: { handle: "o_low", hand: 1, side: 0.36 },
  right: { handle: "o_low", hand: -1, side: -0.36 },
};

/** From here on it is room he gives (feet): the rules' two are 2.7 and 7. */
const ROOM = 4.8;

/**
 * `off`: he means to stand off his man just now (a man who has no way of guarding that is his alone changes, and it shows). `away`: how far
 * off he really is, in feet: on his way there, or by the rim where everybody guards close, he says neither.
 */
export function bodyOf(k: Habit | null, off: boolean, away: number, has: boolean): Body | null {
  if (!k) return null;
  if (has) return WITH[k] ?? {};
  const b = ON[k] ?? (k === "shadesLeft" || k === "shadesRight" ? {} : off ? ROOMY : WALL);
  return !b.guard || (b === ROOMY && away < ROOM) || (b === WALL && away >= ROOM) ? { guard: "guard" } : b;
}
/** Against a man who keeps reaching he has it out at his side, an arm before it: so one sees the ball, and what the other one is after. */
const AWAY: Body = { handle: "o_shield" };
/** Steps after a check in which nobody who guards stands up. */
export const DOWN_FIRST = 60;
/** What this man's body says, one on one; null in every other game, and for a person's man (but for the ball he keeps from a man who reaches). */
export function habitBody(sim: HoopSim, e: Ent): Body | null {
  const p = sim.park;
  if (!p?.rules.run) return null;
  const o = sim.ents[e.man];
  if (p.people.has(e.i)) return o && sim.handler()?.i === e.i && habitOf(sim, o.team) === "reaches" ? AWAY : null;
  const has = sim.handler()?.i === e.i, body = bodyOf(habitOf(sim, e.team), standsOff(sim, e.team), o ? Math.hypot(o.x - e.x, o.y - e.y) : 0, has);
  // (Straight from the check he is down in his stance like anybody: that he gives room, or waits on his toes, is seen once it has been live for a moment.)
  return body?.tall && !has && p.rules.court && sim.n - p.live < DOWN_FIRST ? { guard: "guard" } : body;
}
