/**
 * Arcade: receiver against corner, the game inside the game (ONE-ON-ONE.md, Dec 26, 2026). Rules and numbers only; sim.ts moves the two men.
 *
 * There is one press for all of it, a flick of the right thumb, and what it does depends on what the corner is showing:
 *  1. AT THE LINE he stands inside, outside, or square in your face. Flick away from where he stands and you are by him; into him and he holds you
 *     up. Square in your face he punches: flick as his hands come and they are knocked away.
 *  2. THE BREAK. He has to turn his hips to run with you. Flick AWAY from his hips and he has to turn all the way round: wide open, most of it
 *     right after he has opened them. INTO his hips and he is on you. Hips square (he is still backing up): a half step, and now he opens that way,
 *     so the first flick is the fake for the second. The same break again and again, he opens that way before you make it.
 *  3. THE CATCH: safe hands, up over him, toes at the line, or on the run, and when.
 * The thumb decides who wins. Ratings make the window wider and the win bigger, never the other way round. What was read right and timed right has
 * no dice in it.
 */
import type { Player } from "../types";

/**
 * Off since Dec 26, 2026: Cory played it and wants free football instead (BB Players/FREE-FOOTBALL.md). Nobody meets anybody this way while this
 * is false, in career or in the Park; a test may turn it on.
 */
export const DUELS = { on: false };

/** Which way across the screen from behind the receiver: -1 left, 1 right. */
export type Way = -1 | 1;
export type Flick = "left" | "right" | "up" | "down" | "tap";
export type Grade = 2 | 1 | 0;

export const DUEL = {
  /** Held up, he is knocked this far off his path, away from the hands, in this long. */
  knock: [0.8, 0.4] as const,
  /** The ball to him is at least this long in the air: time to see where, choose, and press. */
  air: 1.15,
  /** Beaten off the line he runs him down this much faster than his legs, until he is a step or two behind. */
  chase: 1.28,
  /** At the line: the flick counts until here (seconds after the snap); up to `quick` it is a perfect one. */
  line: 0.85,
  quick: 0.42,
  /** Square in his face: when the hands come (from, to), and how close to it the flick has to be, perfect and good. */
  punch: [0.42, 0.72] as const,
  punchWin: [0.1, 0.19] as const,
  /** He shows it this long before. */
  tell: 0.24,
  /** Held up: seconds at the line. */
  jam: 0.6,
  /** Won at the line: the corner is a beat behind for this long (good, perfect), and the receiver's first steps. */
  by: [0.22, 0.42] as const,
  burst: 1.12,
  burstFor: 0.55,
  /** Between two breaks. Flicking sooner than that he trips over his own feet. */
  gap: 0.45,
  trip: 0.7,
  /** Nobody can have seen hips that opened less than this ago: a flick that lands on it is luck, and worth the least. */
  seen: 0.13,
  /** Hips just opened: up to here a break away from them is perfect, up to there good, later he is running with you and it is worth less. */
  fresh: [0.42, 0.85] as const,
  /** What a break away from his hips costs him (late, good, perfect), seconds; one against square hips; stopping on a man who is running. */
  turned: [0.24, 0.42, 0.66] as const,
  square: 0.12,
  stop: [0.2, 0.36, 0.5] as const,
  /** Up the field past a man who is still flat on his feet. */
  past: 0.36,
  /** He opens his hips this long after a flick at square hips, and changes them again after about this long. */
  opens: 0.2,
  holds: [0.95, 1.6] as const,
  /** Each break after the second takes this share of his speed for a while: nobody dances all day. */
  legs: 0.07,
} as const;

/** How the corner lines up: which side of you he stands on (0 = square), and whether he is up in your face or off. */
export interface Stance {
  side: Way | 0;
  up: boolean;
}
export type LineSays = "by" | "even" | "jammed";
/** One flick at the line. `at` = seconds after the snap, `punch` = when his hands come (square and up only). */
export function atLine(s: Stance, f: Flick, at: number, punch: number): { says: LineSays; grade: Grade } {
  if (!s.up) return { says: "even", grade: 0 };
  if (s.side === 0) {
    const off = Math.abs(at - punch);
    return off <= DUEL.punchWin[0] ? { says: "by", grade: 2 } : off <= DUEL.punchWin[1] ? { says: "by", grade: 1 } : { says: "jammed", grade: 0 };
  }
  const way = f === "left" ? -1 : f === "right" ? 1 : 0;
  if (way === 0) return { says: "even", grade: 0 };
  return way === s.side ? { says: "jammed", grade: 0 } : { says: "by", grade: at <= DUEL.quick ? 2 : 1 };
}

export type BreakSays = "open" | "step" | "covered";
/** One break. `hips`: which way his are open (0 = square), `since`: how long they have been. */
export function atBreak(f: Flick, hips: Way | 0, since: number, near: boolean): { says: BreakSays; grade: Grade; beat: number } {
  const grade: Grade = since < DUEL.seen ? 0 : since <= DUEL.fresh[0] ? 2 : since <= DUEL.fresh[1] ? 1 : 0;
  if (f === "down") return hips === 0 ? { says: "step", grade: 0, beat: DUEL.square } : { says: "open", grade, beat: DUEL.stop[grade] };
  // Up: past him while he is still square and you are on top of him; once his hips are open he runs with you.
  if (f === "up") return hips === 0 && near ? { says: "open", grade: 1, beat: DUEL.past } : { says: hips === 0 ? "step" : "covered", grade: 0, beat: 0 };
  const way = f === "left" ? -1 : 1;
  if (hips === 0) return { says: "step", grade: 0, beat: DUEL.square };
  return way === hips ? { says: "covered", grade: 0, beat: 0 } : { says: "open", grade, beat: DUEL.turned[grade] };
}

const a = (p: Player, k: "rte" | "agi" | "rel" | "man" | "prs" | "awr" | "cth" | "cit") => p.a[k] ?? 70;
/** A better route runner wins by more, a better corner loses by less (seconds). */
export const byMore = (r: Player, d: Player) => Math.max(-0.16, Math.min(0.2, (a(r, "rte") * 0.6 + a(r, "agi") * 0.4 - a(d, "man")) * 0.006));
export const lineMore = (r: Player, d: Player) => Math.max(-0.12, Math.min(0.16, (a(r, "rel") - a(d, "prs")) * 0.005));
/** How long his hips stay where they are: the better he is, the less there is to read. */
export const holdsFor = (d: Player, roll: number) => (DUEL.holds[0] + (DUEL.holds[1] - DUEL.holds[0]) * roll) * (1 - Math.max(-0.2, Math.min(0.3, (a(d, "man") - 78) * 0.012)));

/** How the last few corners stood on him, newest first: never the same picture three times running, and what he has just seen comes less. */
export function stands(press: number, stood: readonly Stance[], roll: number): Stance {
  const all: [Stance, number][] = [[{ side: 0, up: false }, 1 - press], [{ side: 0, up: true }, press * 0.34], [{ side: -1, up: true }, press * 0.33], [{ side: 1, up: true }, press * 0.33]];
  const w = all.map(([s, x]) => {
    const was = stood.slice(0, 3).map((o) => o.side === s.side && o.up === s.up);
    return was[0] && was[1] ? 0 : x * (was[0] ? 0.45 : 1) * (was[1] ? 0.7 : 1) * (was[2] ? 0.85 : 1);
  });
  let at = roll * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < all.length; i++) if ((at -= w[i]!) < 0) return { ...all[i]![0] };
  return { ...all[0]![0] };
}

/** Which way he opens first: the side he stands on, unless the last two breaks went one way: then he is waiting for it. */
export function opensTo(stance: Stance, seen: readonly Way[], roll: number): Way {
  const [x, y] = [seen[0], seen[1]];
  if (x && x === y) return x;
  if (stance.side !== 0) return roll < 0.72 ? stance.side : (-stance.side as Way);
  return roll < 0.5 ? -1 : 1;
}

/** 0 safe hands, 1 up over him, 2 on the run, 3 toes at the line. */
export type Hands = 0 | 1 | 2 | 3;
export const TIGHT = 1.1, OPEN = 2.3, EDGE = 1.5;
/**
 * The catch. `room` = how far his man is from the ball as it gets there, `edge` = the sideline is right there, `timing` 2 perfect, 1 good, 0 not pressed,
 * -1 far too soon. Right and in time it is a catch, whatever the dice would say; `roll` only speaks when he did nothing or half of it.
 */
export function theCatch(r: Player, room: number, edge: boolean, hands: Hands, timing: 2 | 1 | 0 | -1, roll: number): { got: boolean; run: boolean } {
  const sure = Math.max(-0.12, Math.min(0.14, (a(r, "cth") - 80) * 0.008)), up = Math.max(-0.12, Math.min(0.14, (a(r, "cit") - 78) * 0.008));
  if (edge && hands !== 3) return { got: roll < 0.15, run: false };
  if (edge) return { got: timing === 2 || (timing === 1 && (room > TIGHT || roll < 0.6 + sure)), run: false };
  if (room >= OPEN) return { got: timing >= 0 ? timing > 0 || roll < 0.93 + sure : roll < 0.6 + sure, run: hands === 2 && timing > 0 };
  if (room >= TIGHT) {
    if (timing === 2) return { got: true, run: hands === 2 };
    if (timing === 1) return { got: hands !== 2 || roll < 0.6 + sure, run: hands === 2 };
    return { got: roll < (timing === 0 ? 0.5 : 0.25) + sure, run: false };
  }
  // He is on your back: only going up for it beats him.
  if (hands === 1) return { got: timing === 2 || (timing === 1 && roll < 0.62 + up), run: false };
  return { got: roll < (timing === 2 ? 0.45 : timing === 1 ? 0.3 : 0.12) + sure, run: false };
}

// ---------------------------------------------------------------- the corner's side (a person's): the receiver is the computer's

/**
 * Before the snap he picks his side (a flick; up = square, down = give ground). Then he answers what the receiver does:
 *  - off the line: a flick the way he goes, as he goes, and he has both hands on him;
 *  - on the way: his HEAD goes first, real or not. A real break and his HIPS sink a moment after. A flick that way on the real one and he is in his
 *    pocket; on the fake he has bitten and the man is gone the other way; nothing at all on the real one and he is a step late.
 *  - the ball: swat it, go for the pick, or hit him as it gets there. Right and in time, no dice.
 */
export const GUARD = {
  /** The receiver goes off the line in here (seconds after the snap), and shows it this long before. */
  off: [0.36, 0.62] as const,
  lean: 0.2,
  /** How close to it the hands have to come: perfect, good. */
  hands: [0.11, 0.21] as const,
  contact: 0.13,
  /** Beaten at the line: nothing done, wrong side. */
  late: 0.4,
  wrong: 0.55,
  /** Breaks: the first one comes in here, the next this long after. */
  first: [0.95, 1.35] as const,
  next: [0.6, 0.95] as const,
  /** Head first; if it is real the hips follow this much later (a better route runner hides it longer); he breaks this long after the head. */
  sink: 0.24,
  goes: 0.68,
  /** After he has gone, a flick still counts as good for this long. */
  after: 0.12,
  fakes: 0.45,
  /** What it costs: too slow on a real one, bitten on a fake, the wrong way, a flick at nothing. */
  slow: 0.55,
  bit: 0.8,
  lost: 0.9,
  jumpy: 0.26,
} as const;

export interface Lean {
  way: Way;
  real: boolean;
  /** When the head goes, when the hips sink (real only), when he breaks. */
  at: number;
  sinks: number;
  goes: number;
  answered: boolean;
}
export type GuardSays = "read" | "bit" | "wrong" | "jumpy";
/** His flick, against what the receiver is showing. */
export function atGuard(way: Way | 0, lean: Lean | null, t: number): { says: GuardSays; grade: Grade } {
  if (!lean || lean.answered || t < lean.at || t > lean.goes + GUARD.after || way === 0) return { says: "jumpy", grade: 0 };
  if (!lean.real) return { says: way === lean.way ? "bit" : "wrong", grade: 0 };
  return way === lean.way ? { says: "read", grade: t <= lean.goes ? 2 : 1 } : { says: "wrong", grade: 0 };
}

/** 0 swat, 1 pick, 2 hit. */
export type Play = 0 | 1 | 2;
export type BallSays = "swat" | "pick" | "hit" | "caught" | "past";
/** The ball gets there. `room` = how far he is from it. */
export function theBall(d: Player, room: number, play: Play | null, timing: 2 | 1 | 0, roll: number): BallSays {
  const more = Math.max(-0.12, Math.min(0.14, ((d.a.bsk ?? 70) - 76) * 0.008));
  if (room >= OPEN || play === null || timing === 0) return play === null && room < TIGHT && roll < 0.42 + more ? "swat" : play === 1 && timing > 0 ? "past" : "caught";
  if (play === 0) return room < TIGHT || timing === 2 ? "swat" : roll < 0.45 + more ? "swat" : "caught";
  if (play === 1) return room < TIGHT && (timing === 2 || roll < 0.35 + more) ? "pick" : "past";
  return timing === 2 && (room < TIGHT || roll < 0.6) ? "hit" : timing === 1 && room < TIGHT && roll < 0.55 + more ? "hit" : "caught";
}
