/**
 * Free football: the ball in the air and the men who go up for it. Pure, no drawing, no dice. (BB Players/FREE-FOOTBALL.md, slice A.)
 *
 *  - A man's legs are his, from the snap to the whistle: any way, any time (`stick`).
 *  - JUMP or DIVE. A jump always runs by the same clock (LEAP); how HIGH it goes is his spring. He is carried on the way he was going.
 *  - The ball has a real height and real speed. It is caught when his hands reach it: where he is, how high he is at that instant, how near the top of his jump,
 *    and whether somebody else's hands were there. In: it snaps in. A bit off: a bobble that stays alive. Well off: off his hands, or nothing.
 *  - Both sides have the same body and the same rules. A defender's clean catch is a pick, anything less knocks it away.
 *
 * Yards everywhere, height too, on the scale the men are drawn in (`tall`). 60 steps a second.
 *
 * WHAT A PICTURE READS. Each step: `man.up` (feet above the grass), `man.leap` (kind, when he pressed, the speed he took with him, how high it goes, how long, and
 * `meets`: where and when the ball comes nearest to his hands, from the press on), `man.down` (seconds he still lies there), `ball` (x y z and its speed, also after a
 * tip). And one word at the step it happens, in `events`:
 *   up:<who>:<jump|dive>      hands:<who>:<snap:2|snap:1|pick:2|pick:1|bobble|off|swat|nothing> (2: at the top; nothing: he had his try and never touched it)
 *   rise:<who> (he starts to get up: `man.ground` says from when to when)
 *        bump:<one>:<other>:<0|1|2>      land:<who>:<clean|stumble|fall>      ball:ground
 */

import { settle, type Contact, type Plan } from "./contact";
import { type Feel, GRABS, LEGS, stride, TIMED } from "./feel";

export const LEAP = {
  jump: { off: 0, peak: 0.26, len: 0.56 },
  /** Up and out: he takes off, lies flat in the air and comes down on his chest. */
  dive: { off: 0, peak: 0.2, len: 0.6 },
  /** On his feet: this long before the ball is there his hands are on it, and the thumb comes too late to turn him off. */
  hands: 0.12,
  /** A press that comes too early (he is landing, or getting up) is kept this long and done the moment it can be. */
  keeps: 0.25,
  /** On the ground after a dive (after a knock in the air): so long he lies at least, and so long he needs to be up and running. JUMP gets him up in `quick`. */
  lies: 0.15,
  knocked: 0.5,
  rises: 0.35,
  quick: 0.18,
  /** The thumb is off the stick: he keeps lying, this long. */
  rests: 1.2,
  /** So long he may stay up instead, if that is what it takes. */
  hangs: [0.62, 0.68, 0.74] as const,
  /** Seconds from the top of the jump: perfect, good. */
  perfect: 0.09,
  good: 0.2,
  /** How high the feet go, in shares of his height: no spring at all, all of it. */
  high: [0.36, 0.54] as const,
  /** From a standstill he gets this share of it; all of it at a run of this speed (yards a second). */
  still: 0.8,
  run: 6,
  /** A dive carries him this many times as fast as he ran, and at least this fast. */
  lunge: [1.6, 7.5] as const,
  /** How high a dive takes his body, in shares of his height; how far to either side (radians) and how short it bends itself to get to the ball. */
  flat: 0.28,
  bend: 0.3,
  /** DIVE in the middle of a jump: he lays out from where he is, and is down this long after (from the grass up, from the top of a jump). */
  stretch: [0.3, 0.6] as const,
  /** Steering in the air, yards a second each second. */
  drift: 4,
} as const;
export const BODY = {
  /** Shares of his height: the shoulder, an arm in front, over him and to the side, an arm behind him. */
  shoulder: 0.82,
  arm: 0.38,
  back: 0.25,
  /** Laid out: his shoulders this high over his feet's height, this far ahead of them, and how far the arms go. */
  lay: { shoulder: 0.2, ahead: 0.36, arm: 0.44 },
  /** What he takes on the run without a press: between these heights, this near; in front of him and to his sides as far as an arm goes. Up to `over` he puts his arms up for it, `up` around him. */
  chest: { lo: 0.32, hi: 0.86, near: 0.24, arm: 0.4, over: 1.14, up: 0.2 },
  /** How far past his fingertips the ball still snaps in, in shares of his height: poor hands, the best. */
  snap: [0.07, 0.17] as const,
  /** Two men are never nearer than this. */
  wide: 0.25,
  /** Of the speed one had into the other: how much of it he loses, how much of it the other gets. */
  stops: 0.75,
  moves: 0.15,
} as const;
/** Gravity on the ball, yards a second each second. A little stronger than the real one: it hangs, and then it comes. */
export const PULL = 11.5;
/** A ball thrown to be longer in the air than this floats: the same height, and slower all the way. (Higher, it would only be out of the picture.) */
export const FLOAT = 1.9;

export type LeapKind = "jump" | "dive";
export interface Leap {
  kind: LeapKind;
  at: number;
  /** What he took with him. */
  speed: number;
  /** How high his feet get, and how long he is off his feet. */
  top: number;
  len: number;
  /** A dive out of a jump: how high he was as he laid out (0: from the grass). */
  from: number;
  /** A dive: the way he flies (radians; which way he FACES stays as it was, `dir`). */
  way: number;
  /** Where the ball is when it is nearest to his hands, and when (world seconds). Null: it never comes near. */
  meets: { x: number; y: number; z: number; t: number; gap: number } | null;
}
export interface Man {
  id: string;
  side: "o" | "d";
  tall: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Which way he faces (0 = up the field). */
  dir: number;
  /** Top speed (yards a second), how fast he gets there and stops. */
  top: number;
  accel: number;
  /** 0 to 1: spring, hands, how he holds on. */
  spring: number;
  hands: number;
  hold: number;
  /** The thumb: a direction, length 0 to 1. */
  stick: [number, number];
  /** B and C (feel.ts): the ball snaps in from only this share of the way, his hands reach this much farther (shares of his height). Not there: A. */
  grabs?: { snap: number; reach: number; spot: number };
  /** How far the thumb itself is pushed, where the way it points has been cut short (at the end of the field): enough to get him up. */
  asks?: number;
  up: number;
  leap: Leap | null;
  /** Seconds he still lies there, or can't run flat out. */
  down: number;
  slow: number;
  /** Hands that have just had their try: seconds until they can again. */
  spent: number;
  /** The nearest the ball has been on this try. */
  near: number;
  /** Bumped in this jump: how hard, when. */
  bumped: { hard: 0 | 1 | 2; at: number } | null;
  /** The ball is decided and he is done with it: he doesn't stand in the other one's way any more, he is the one who gives way, to the side. */
  yields?: boolean;
  /** B and C: beaten so clearly in this jump (when he pressed) that he comes down on his back and lies there. */
  mossed?: number | null;
  /** B and C: taken over somebody in this jump (when he pressed): he comes down clean. */
  clean?: number | null;
  /** B and C: after the man with the ball he is this many times as fast. */
  rush?: number;
  /** The contact he has been brought to already (its number). */
  placed?: number;
  /** His jumps for a ball he could take over his head: which one this is, and whether he takes this one so (contact.ts). */
  jumps?: { at: number | null; n: number; over: boolean | null };
  /** How much worse his jump may be timed than the receiver's and he still gets a hand on it (seconds). Between two people: he has to be a little better. */
  edge?: number;
  /**
   * A person's corner: `wide` seconds before and after a moment `late` after the top of his jump his hand gets a ball away that is within his reach. He holds on to it only `holds` seconds
   * around that moment, and if it comes as deep into his hands as `deep` (shares of his height). Without a press he takes none from a man who is at it.
   */
  slaps?: { late: number; wide: number; holds: number; deep: number };
  /** He saw it coming and was off before it was thrown (you-throw.ts): with his hands on it he holds on to it, whoever is beside him. */
  reads?: boolean;
  /** How good he is when both have a hand at it. */
  fights?: number;
  /** The computer's defender: mostly he knocks it away. */
  plain?: boolean;
  /** He lies: since when, when he is on his feet again (null: he stays down as long as the thumb is off the stick), after a dive or a knock. He gets up in the time before `up`. */
  ground: { at: number; up: number | null; from: number; why: "dive" | "knock" } | null;
  /** B and C, nobody near him: what his thumb pressed for this ball, and when. His body goes at the best moment for it; how well HE timed it is said by this. */
  asked?: { kind: LeapKind; at: number } | null;
  /** And his body went by itself: perfect it is only if his thumb says so too. */
  itself?: boolean;
  /** A press that is kept until it can be done. */
  wants: { kind: LeapKind; at: number } | null;
  /** His part in the ball that is coming (contact.ts); null: none. */
  contact: Contact | null;
  /** The thumb as it was when that was settled: it counts until the ball is there. And the short step the rules or the drawing have him take. */
  steer: [number, number] | null;
  slide: { vx: number; vy: number; until: number } | null;
  brought: number;
  /** Two men up for it: the one who gets it goes a little higher, the other a little less high (yards at `t`, from what it was at `at`). */
  lift: { at: number; was: number; by: number; t: number; until: number } | null;
  /** This ball was settled for him already, on his feet. */
  had: boolean;
  /** He has touched it, or been told that he didn't, in this jump. */
  told: boolean;
}
export interface Ball {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Where the passer meant it, how high, and when it gets there (world seconds). */
  aim: { x: number; y: number; z: number; t: number };
  /** What it will most likely take (a hint from the throw on, no promise). */
  needs?: "feet" | "jump" | "dive";
  /** What pulls it down, yards a second each second. */
  pull: number;
  /** Off somebody's hands already; and two men have had it at once. */
  loose: boolean;
  shared?: boolean;
}
export interface Air {
  t: number;
  /** How they run, all of them (feel.ts). Not there: A. */
  feel?: Feel;
  /** B and C: whoever has the ball next takes it over this man, who was up for it with his hands at it (contact.ts). */
  over?: string | null;
  men: Man[];
  ball: Ball | null;
  /** Who has it. */
  held: string | null;
  /** The ball is on the grass. */
  dead: boolean;
  events: string[];
  /** What will be done with the ball, and when (contact.ts). `stale`: something has changed, it has to be settled anew. */
  plan: Plan | null;
  /** Online: what the phone that runs the game has decided for this ball (null: nobody gets it). It is carried out as it is, until somebody presses. Not there: decided here. */
  given?: Plan | null | undefined;
  stale: boolean;
  /** This is a copy that looks ahead; who else had a hand on it when it hopped. */
  peek?: boolean;
  /** A copy in which what was settled is carried out (what the pictures get to know beforehand). */
  replay?: boolean;
  /** Two men up together: they keep the distance they have, from a moment before the contact to a moment after it. */
  hold: { a: string; b: string; from: number; until: number } | null;
  popped?: string | null;
  /** The ground: nobody gets past its sides or its two ends (yards; the near end is behind the passer). */
  left: number;
  right: number;
  near: number;
  far: number;
}

export const newAir = (men: Man[], g: Partial<Pick<Air, "left" | "right" | "near" | "far">> = {}): Air => ({ t: 0, men, ball: null, held: null, dead: false, events: [], plan: null, stale: false, hold: null, left: 0, right: 53.3, near: -15, far: 90, ...g });
export interface Body {
  id: string;
  side: "o" | "d";
  tall: number;
  x: number;
  y: number;
  dir?: number;
  spd: number;
  acc: number;
  agi: number;
  spring: number;
  hands: number;
  hold: number;
}
const share = (v: number) => Math.max(0, Math.min(1, (v - 55) / 42));
/** A man out of his ratings (55 to 97). */
export const newMan = (b: Body): Man => ({
  id: b.id, side: b.side, tall: b.tall, x: b.x, y: b.y, vx: 0, vy: 0, dir: b.dir ?? 0,
  top: 7.6 + share(b.spd) * 2.2, accel: 20 + share(b.acc) * 9 + share(b.agi) * 5,
  spring: share(b.spring), hands: share(b.hands), hold: share(b.hold),
  stick: [0, 0], up: 0, leap: null, down: 0, slow: 0, spent: 0, near: 9, bumped: null, contact: null, steer: null, slide: null, brought: 0, lift: null, had: false, ground: null, wants: null, told: false,
});

const hyp = Math.hypot;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** How high his feet are `s` seconds after the press. */
export function feetAt(l: Leap, s: number): number {
  const c = LEAP[l.kind];
  if (l.from > 0) return s >= l.len ? 0 : l.from * Math.cos((Math.max(0, s) / l.len) * (Math.PI / 2));
  if (s <= c.off || s >= l.len) return 0;
  // (Up: quick, but no quicker than a body goes: a jump's start is spread over its first pictures.)
  const up = (s - c.off) / (c.peak - c.off);
  return s < c.peak ? l.top * (l.kind === "jump" ? rise(up) : Math.sin(up * (Math.PI / 2))) : l.top * Math.cos(((s - c.peak) / (l.len - c.peak)) * (Math.PI / 2));
}
/** 0 to 1: at one speed for most of the way, soft at the top. */
const rise = (u: number) => (u < 0.6 ? u / 0.8 : 1 - (1 - u) ** 2 / 0.64);
/** No body goes up or down faster than this, yards a second. */
const FASTEST = 9.9;
/** What he is lifted or lowered by at this moment. */
export function lifted(m: Man, t: number) {
  const l = m.lift;
  if (!l) return 0;
  const soft = (k: number) => ((x) => x * x * (3 - 2 * x))(clamp(k, 0, 1));
  return t < l.t ? l.was + (l.by - l.was) * soft((t - l.at) / Math.max(0.01, l.t - l.at)) : l.by * (1 - soft((t - l.t) / Math.max(0.01, l.until - l.t)));
}
/** How well timed this instant is for a man in the air: 2 at the top, 1 near it, 0 on the way. */
export function timing(l: Leap, s: number): 0 | 1 | 2 {
  if (l.kind === "dive") return s > 0.03 && s < l.len - 0.04 ? 2 : 0;
  const off = Math.abs(s - LEAP.jump.peak);
  return off <= LEAP.perfect ? 2 : off <= LEAP.good ? 1 : 0;
}
/** How far the ball is from where his hands can be (0 or less: he can put them on it). Null: he has no hands for it now. */
export function reach(m: Man, b: { x: number; y: number; z: number }, t: number, up = m.up, mx = m.x, my = m.y): number | null {
  if (m.down > 0 || m.spent > 0) return null;
  const T = m.tall, dx = b.x - mx, dy = b.y - my, flat = hyp(dx, dy);
  if (!m.leap) {
    // On the run: only what comes to his chest.
    const lo = BODY.chest.lo * T, hi = BODY.chest.hi * T;
    if (b.z < lo || b.z > BODY.chest.over * T) return null;
    if (b.z > hi) return flat - BODY.chest.up * T;
    const front = flat > 0.01 ? (dx * Math.sin(m.dir) + dy * Math.cos(m.dir)) / flat : 1;
    return flat - (front > -0.35 ? BODY.chest.arm : BODY.chest.near) * T;
  }
  const s = t - m.leap.at;
  if (s < 0.03 || s > m.leap.len) return null;
  const [fx, fy] = [Math.sin(m.dir), Math.cos(m.dir)];
  if (m.leap.kind === "dive") {
    const [fx, fy] = [Math.sin(m.leap.way), Math.cos(m.leap.way)];
    const [sx, sy, sz] = [mx + fx * BODY.lay.ahead * T, my + fy * BODY.lay.ahead * T, up + BODY.lay.shoulder * T];
    return hyp(b.x - sx, b.y - sy, b.z - sz) - BODY.lay.arm * T;
  }
  const dz = b.z - (up + BODY.shoulder * T), d = hyp(flat, dz) || 1;
  // Behind his back an arm is shorter.
  const ahead = flat > 0.01 ? ((dx * fx + dy * fy) / flat) * (flat / d) : 0;
  return d - T * ((m.grabs?.reach ?? 0) + (ahead >= 0 ? BODY.arm : BODY.arm + (BODY.arm - BODY.back) * ahead));
}
export const snapOf = (m: Man) => m.tall * (m.grabs?.snap ?? 1) * (BODY.snap[0] + (BODY.snap[1] - BODY.snap[0]) * m.hands);

/** B and C: the computer's corner has to be better by this much (what `worth` counts in); about equal, it is the receiver's. */
const CLEAR = 0.3;
/** B and C: nobody of the other side at it, and he is there: then his hands go to it as far as they really do (yards). */
const FREE = 0.5;
/** Where the ball is `s` seconds from now if nobody touches it. */
export const ballIn = (b: Ball, s: number) => ({ x: b.x + b.vx * s, y: b.y + b.vy * s, z: b.z + b.vz * s - (b.pull * s * s) / 2 });
/** Seconds until it comes down to this height (its way down; null: it never gets there). */
export function fallsTo(b: Ball, z: number): number | null {
  const q = b.vz * b.vz + 2 * b.pull * (b.z - z);
  return q < 0 ? null : (b.vz + Math.sqrt(q)) / b.pull;
}
/** Throws it from a hand at this height so that it is at `to` after `time` seconds. */
export function throwBall(w: Air, from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, time: number) {
  const pull = PULL * Math.min(1, (FLOAT / time) ** 2);
  w.ball = { ...from, pull, vx: (to.x - from.x) / time, vy: (to.y - from.y) / time, vz: (to.z - from.z) / time + (pull * time) / 2, aim: { ...to, t: w.t + time }, loose: false };
  [w.held, w.dead] = [null, false];
  for (const m of w.men) [m.spent, m.near, m.asked, m.itself] = [0, 9, null, false];
}

/** B or C, and not as it always was. */
const quickOf = (w: Air) => (w.feel && w.feel !== "A" ? w.feel : null);
/** Seconds his press was off the best moment for a ball that is at him at `t` (over 0: too early). Null: he isn't off his feet. */
export const offBy = (m: Man, t: number) => (m.leap ? t - (m.asked?.at ?? m.leap.at) - LEAP[m.leap.kind].peak : null);
/** The rare one (feel.ts TIMED). */
export function perfectTouch(m: Man, b: { x: number; y: number }, t: number): boolean {
  const o = m.leap?.from || (m.itself && !m.asked) ? null : offBy(m, t);
  return o !== null && Math.abs(o) <= TIMED.perfect && (m.leap!.kind === "dive" || hyp(b.x - m.x, b.y - m.y) <= (m.grabs?.spot ?? 0) * m.tall);
}
/** How long he lies there when he has been beaten like that, seconds. */
const MOSSED = 1.5;
/** How they run and catch from now on, all of them. */
export function setFeel(w: Air, men: readonly Man[], f: Feel) {
  if (f === "A") delete w.feel;
  else w.feel = f;
  for (const m of men) if (f === "A") delete m.grabs;
  else m.grabs = { snap: GRABS[f].snap, reach: GRABS[f].reach, spot: GRABS[f].spot };
}

/** The oldest press that still counts from when it was made, in steps. */
export const LATE = 18;
/** How high his feet get in a jump on the run, in shares of his height. */
export const topOf = (m: Man) => LEAP.high[0] + (LEAP.high[1] - LEAP.high[0]) * m.spring;
/** JUMP or DIVE. A jump goes the way he was going. A dive goes where the thumb points, a good deal faster, and DIVE pressed in a jump lays him out from there. */
export function leap(w: Air, m: Man, kind: LeapKind, /** Steps ago (online: a press that was on its way; at most LATE). He is then where he would be by now. */ ago = 0): boolean {
  const out = kind === "dive" && m.leap?.kind === "jump" && !m.told && w.t - m.leap.at > 0.08;
  if ((m.leap && !out) || m.down > 0) return false;
  w.stale = true;
  // (A new situation: what the other phone said before doesn't hold for it.)
  w.given = undefined;
  w.plan = m.contact = m.steer = m.slide = null;
  m.brought = 0;
  const was = [m.vx, m.vy] as const, v = hyp(m.vx, m.vy), from = out ? Math.max(0.05, m.up) : 0;
  const lean = LEAP.still + (1 - LEAP.still) * Math.min(1, v / LEAP.run);
  const l: Leap = kind === "jump"
    ? { kind, at: w.t, speed: v, top: m.tall * (LEAP.high[0] + (LEAP.high[1] - LEAP.high[0]) * m.spring) * lean, len: LEAP.jump.len, from: 0, way: m.dir, meets: null }
    : { kind, at: w.t, speed: v, top: out ? m.up : m.tall * LEAP.flat * lean, len: out ? LEAP.stretch[0] + (LEAP.stretch[1] - LEAP.stretch[0]) * Math.min(1, from / (0.5 * m.tall)) : LEAP.dive.len, from, way: m.dir, meets: null };
  m.leap = l;
  [m.near, m.bumped, m.spent, m.told] = [9, null, Math.min(m.spent, 0.02), false];
  if (kind === "dive") {
    const [sx, sy] = hyp(...m.stick) > 0.3 ? m.stick : v > 1 ? [m.vx, m.vy] : [Math.sin(m.dir), Math.cos(m.dir)], a = Math.atan2(sx, sy);
    const full = Math.max(LEAP.lunge[1], v * (out ? 1.35 : LEAP.lunge[0]));
    // Where the thumb points, all the way, if that gets him to the ball. A thumb isn't that exact: else a little to either side, or not quite as far (a man who
    // stands on the spot goes down on it, he doesn't fly over it).
    let best = { a, go: full, gap: 9 };
    if (w.ball && !w.held && !w.dead)
      for (const k of [1, 0.8, 0.6, 0.42, 0.26, 0.12]) for (const t of [0, -0.5, 0.5, -1, 1]) {
        const way = a + t * LEAP.bend, go = full * k;
        [m.vx, m.vy, l.way] = [Math.sin(way) * go, Math.cos(way) * go, way];
        const gap = meeting(w, m)?.gap ?? 9;
        if (best.gap > -0.15 && gap < best.gap - 0.05) best = { a: way, go, gap };
      }
    // (Nothing gets him there: then he goes where he pointed.)
    if (best.gap > snapOf(m) + 0.3) best = { a, go: full, gap: 9 };
    [m.vx, m.vy, l.way] = [Math.sin(best.a) * best.go, Math.cos(best.a) * best.go, best.a];
  }
  if (ago > 0) {
    const late = Math.min(LATE, ago) / 60;
    l.at -= late;
    [m.x, m.y] = [clamp(m.x + (m.vx - was[0]) * late, w.left + 0.4, w.right - 0.4), clamp(m.y + (m.vy - was[1]) * late, w.near + 0.4, w.far - 0.4)];
    m.up = feetAt(l, w.t - l.at);
  }
  // Pressed early: he hangs a little longer if that gets him to it. (Not the computer's man.)
  if (kind === "jump" && w.ball && !m.plain && !quickOf(w) && (meeting(w, m)?.gap ?? 9) > snapOf(m) * 0.6)
    for (const len of LEAP.hangs) {
      l.len = len;
      if ((meeting(w, m)?.gap ?? 9) <= snapOf(m) * 0.6) break;
      l.len = LEAP.jump.len;
    }
  l.meets = meeting(w, m);
  w.events.push(`up:${m.id}:${kind}`);
  return true;
}
/** The button. Done now if he can, else kept for a moment; JUMP while he lies gets him up. True: something comes of it. */
export function press(w: Air, m: Man, kind: LeapKind, ago = 0): boolean {
  // (It is in his hands in the next moment anyway.)
  if (!m.leap && m.contact?.ends === "caught" && m.contact.t - w.t < 0.1 && w.plan) return true;
  // (Up by himself already, or not yet: what he presses says how well he timed it, and his body does the rest.)
  if (untouched(w, m) || (!m.asked && !m.told && untouched(w, m, true))) return (m.asked ??= { kind, at: w.t - ago / 60 }), (w.stale = true);
  if (leap(w, m, kind, ago)) return true;
  const g = m.ground;
  if (g && kind === "jump" && (g.up === null || g.up - w.t > LEAP.keeps)) {
    if (g.up === null) w.events.push(`rise:${m.id}`);
    g.from = Math.max(w.t, g.at + 0.06);
    g.up = g.from + LEAP.quick;
    m.down = g.up - w.t;
    return true;
  }
  m.wants = { kind, at: w.t };
  return true;
}
/** B and C: a ball is coming to him, he is on his feet, and nobody of the other side can be at it with him. */
const NOBODY = 1.6;
function untouched(w: Air, m: Man, /** Off his feet already, by himself. */ up = false): boolean {
  const b = w.ball;
  if (!quickOf(w) || m.side !== "o" || !b || b.loose || w.held || w.dead || !!m.leap !== up || m.down > 0) return false;
  const left = b.aim.t - w.t;
  return left > -0.1 && hyp(b.aim.x - m.x, b.aim.y - m.y) < m.top * Math.max(0, left) + 4.5 && w.men.every((x) => x.side === m.side || x.down > 0.5 || hyp(x.x - b.aim.x, x.y - b.aim.y) - x.top * Math.max(0, left) > NOBODY);
}
/**
 * Alone with it he does himself what the ball asks for, at the best moment: up for a high one, whether the thumb said so, or when, or not at all; and laid out for one that he can't get on his feet, if
 * the thumb pressed anything. There, with nobody near, it is a catch (Cory, Dec 27). Not there: no jump of his helps.
 */
function byHimself(w: Air, m: Man) {
  const b = w.ball!, left = b.aim.t - w.t;
  if (left > LEAP.jump.peak + 0.02) return;
  const up = b.aim.z > m.tall * BODY.chest.over, tries: LeapKind[] = up ? ["jump"] : [];
  if (m.asked) tries.push("dive");
  for (const kind of tries) {
    if (left > LEAP[kind].peak + 0.012) continue;
    const c: Man = { ...m, stick: [...m.stick], leap: null }, a: Air = { ...w, men: [c], events: [] };
    // (On his feet he would have it anyway: then he stays on them.)
    if (kind === "dive" && [0, 0.05, 0.1, 0.15, 0.2, 0.25].some((s) => (reach(m, ballIn(b, s), w.t + s, 0, m.x + m.vx * s, m.y + m.vy * s) ?? 9) <= FREE * 0.5)) return;
    if (leap(a, c, kind) && (c.leap!.meets?.gap ?? 9) <= FREE) return void ((m.itself = true), leap(w, m, kind));
  }
}
/** Where and when the ball will be nearest to his hands in the jump he is in. */
function meeting(w: Air, m: Man): Leap["meets"] {
  const b = w.ball, l = m.leap;
  if (!b || !l || w.held) return null;
  let best: Leap["meets"] = null;
  const from = w.t - l.at;
  for (let s = 0; s + from < l.len; s += 1 / 60) {
    const p = ballIn(b, s), g = reach({ ...m, spent: 0 }, p, w.t + s, feetAt(l, s + from), m.x + m.vx * s, m.y + m.vy * s);
    if (g !== null && (!best || g < best.gap)) best = { ...p, t: w.t + s, gap: g };
  }
  return best;
}

export function stepAir(w: Air, dt = 1 / 60) {
  w.t += dt;
  for (const m of w.men) {
    legs(w, m, dt);
    if (!w.peek && !w.replay) {
      if (untouched(w, m)) byHimself(w, m);
      // (Somebody is there after all: what he pressed is done now.)
      else if (m.asked && !m.leap && m.down <= 0 && w.ball && !w.held && !w.ball.loose && w.ball.aim.t > w.t && w.t - m.asked.at < LEAP.keeps) leap(w, m, m.asked.kind);
    }
    if (m.wants && w.t - m.wants.at > LEAP.keeps) m.wants = null;
    if (m.wants && leap(w, m, m.wants.kind)) m.wants = null;
  }
  const n0 = w.events.length;
  bodies(w);
  if (w.events.length > n0) w.stale = true;
  const h = w.hold;
  if (h && w.t > h.until) w.hold = null;
  else if (h && w.t >= h.from) {
    const [a, b] = [w.men.find((m) => m.id === h.a), w.men.find((m) => m.id === h.b)];
    if (a?.leap && b?.leap) [a.vx, a.vy, b.vx, b.vy] = [(a.vx + b.vx) / 2, (a.vy + b.vy) / 2, (a.vx + b.vx) / 2, (a.vy + b.vy) / 2];
  }
  const b = w.ball;
  if (!b || w.held || w.dead) {
    if (w.held && b) {
      // In his hands: at his chest, or over his head while he is still up there.
      const m = w.men.find((x) => x.id === w.held);
      // (A corner who has it and isn't in the next play: he simply keeps it.)
      if (!m) return;
      const z = m.up + m.tall * (m.leap ? 0.9 : m.down > 0 ? 0.15 : 0.6);
      [b.x, b.y, b.z, b.vx, b.vy, b.vz] = [m.x + Math.sin(m.dir) * 0.3, m.y + Math.cos(m.dir) * 0.3, b.z + (z - b.z) * Math.min(1, dt * 12), m.vx, m.vy, 0];
    }
    return;
  }
  b.vz -= b.pull * dt;
  [b.x, b.y, b.z] = [b.x + b.vx * dt, b.y + b.vy * dt, b.z + b.vz * dt];
  if (w.peek) hands(w);
  else carry(w);
  for (const m of w.men) if (m.leap) m.leap.meets = meeting(w, m);
  if (!w.held && b.z <= 0.12) {
    w.dead = true;
    [b.z, b.vz] = [0.12, 0];
    w.events.push("ball:ground");
  }
  if (!w.peek && !w.replay) for (const m of w.men) turnsOff(w, m);
  if (!w.peek && !w.replay && !w.held && !w.dead && (w.stale || (!w.plan && w.men.some((m) => !m.leap && m.down <= 0 && nearSoon(b, m))))) settle(w);
}
/**
 * On his feet his thumb still counts: held clearly away from the ball and from the way he goes, he turns off and it is settled anew. Off the stick, or roughly that way, he is
 * brought to it. (Not in the last moment: his hands are on it then.)
 */
function turnsOff(w: Air, m: Man) {
  const c = m.contact, [sx, sy] = m.stick, n = hyp(sx, sy);
  // (B and C: where the thumb goes he goes, to the last picture. Another way than it was settled for: settled anew.)
  if (quickOf(w)) {
    // (In the air too, up to the last moment: his hands are on it then.)
    if (!c || !m.steer || c.t <= w.t + (m.leap ? 0.1 : 0) || m.leap?.kind === "dive" || hyp(sx - m.steer[0], sy - m.steer[1]) < 0.12) return;
    m.steer = null;
    w.plan = null;
    w.stale = true;
    return;
  }
  if (!c || m.leap || !m.steer || c.ends === "short" || n < 0.25 || c.t - w.t < LEAP.hands) return;
  const off = (x: number, y: number) => ((d) => (d < 0.3 ? 9 : Math.acos(clamp((x * sx + y * sy) / d / n, -1, 1))))(hyp(x, y));
  const p = c.ball;
  if (Math.min(off(p.x - m.x, p.y - m.y), off(m.steer[0], m.steer[1]), off(m.vx, m.vy)) < Math.PI / 3) return;
  m.contact = m.steer = m.slide = null;
  w.plan = null;
  w.stale = true;
}
/** Does the ball come by this man on his feet within the next moment. */
function nearSoon(b: Ball, m: Man) {
  for (const s of [0.08, 0.2, 0.33]) {
    const p = ballIn(b, s);
    if (p.z < 1.3 * m.tall && hyp(p.x - m.x - m.vx * s, p.y - m.y - m.vy * s) < 3) return true;
  }
  return false;
}
/** What was settled is done, at its moment. Nothing else ever happens to the ball in the air. */
function carry(w: Air) {
  const p = w.plan;
  if (!p) return;
  // (Somebody on his feet has got to it meanwhile, whom nobody reckoned with: that is a new situation.)
  if (w.given === undefined && w.men.some((m) => m.id !== p.who && m.id !== p.other && !m.leap && !m.contact && (reach(m, w.ball!, w.t) ?? 9) <= 0)) return void (w.stale = true);
  if (w.t < p.t - 1e-6) return;
  const m = w.men.find((x) => x.id === p.who)!;
  w.plan = null;
  w.given = undefined;
  for (const x of w.men) x.steer = x.slide = null;
  if (p.what === "swat") away(w, m);
  else if (p.what === "bobble" || p.what === "off") pop(w, m, p.what, w.men.find((x) => x.id === p.other));
  else {
    w.held = m.id;
    w.ball!.loose = false;
    m.told = true;
    w.events.push(`hands:${m.id}:${p.what}:${p.clean ? 2 : 1}`);
  }
  if (!w.held) w.stale = true;
}

/** How quick on his feet most men are (`accel`). */
const QUICK = 28;
/** One man's legs for one step (also for one who isn't in it: he runs, lands and gets up by the same rules). */
export function legs(w: Air, m: Man, dt: number) {
  m.spent = Math.max(0, m.spent - dt);
  m.slow = Math.max(0, m.slow - dt);
  if (m.down > 0) {
    m.down = Math.max(0, m.down - dt);
    const g = m.ground;
    if (g) {
      const least = g.at + (g.why === "dive" ? LEAP.lies : LEAP.knocked);
      if (g.up === null && (Math.max(hyp(...m.stick), m.asks ?? 0) > 0.25 || w.t > g.at + LEAP.rests)) (g.from = Math.max(w.t, least)), (g.up = g.from + LEAP.rises), w.events.push(`rise:${m.id}`);
      m.down = g.up === null ? 9 : Math.max(0, g.up - w.t);
      if (m.down <= 0.001) {
        // Up, and on his way already.
        const n = hyp(...m.stick), go = n > 0.25 ? m.top * 0.4 : 0;
        [m.down, m.ground, m.vx, m.vy] = [0, null, n ? (m.stick[0] / n) * go : 0, n ? (m.stick[1] / n) * go : 0];
        return void (m.up = 0);
      }
    }
    const k = Math.max(0, 1 - dt * 6);
    [m.vx, m.vy] = [m.vx * k, m.vy * k];
  } else {
    const f = quickOf(w), quick = f ? LEGS[f] : null, drift = f ? GRABS[f].drift : LEAP.drift;
    // (In B and C the thumb is never taken from him; what was settled is settled anew: `turnsOff`.)
    const [sx, sy] = (quick ? null : m.steer) ?? m.stick, n = hyp(sx, sy), len = Math.min(1, n);
    if (m.leap) {
      if (n > 0.2 && m.leap.kind === "jump") [m.vx, m.vy] = [m.vx + (sx / n) * drift * dt, m.vy + (sy / n) * drift * dt];
    } else if (quick) {
      const most = m.top * quick.top * (m.rush ?? 1), go = most * len * (m.slow > 0.06 ? 0.62 : 1), want = n > 0.08;
      [m.vx, m.vy] = stride(quick, m.vx, m.vy, want ? (sx / n) * go : 0, want ? (sy / n) * go : 0, most, Math.sqrt(m.accel / QUICK), dt);
      // He faces where the thumb points, at once; standing, he looks for the ball.
      const b = w.ball, look = want ? Math.atan2(sx, sy) : b && !w.held && !w.dead ? Math.atan2(b.x - m.x, b.y - m.y) : m.dir, a = Math.atan2(Math.sin(look - m.dir), Math.cos(look - m.dir)), most1 = ((want ? 1 : 0.4) * Math.PI * dt) / quick.face;
      m.dir += clamp(a, -most1, most1);
    } else {
      const go = m.top * len * (m.slow > 0 ? 0.62 : 1), [wx, wy] = n > 0.08 ? [(sx / n) * go, (sy / n) * go] : [0, 0];
      const [dx, dy] = [wx - m.vx, wy - m.vy], d = hyp(dx, dy);
      // He stops and cuts harder than he gets going.
      const back = m.vx * dx + m.vy * dy < 0 ? 1.45 : 1, step = Math.min(d, m.accel * back * dt);
      if (d > 0.001) [m.vx, m.vy] = [m.vx + (dx / d) * step, m.vy + (dy / d) * step];
      const v = hyp(m.vx, m.vy);
      // Running he faces where he goes; standing, or with the ball coming down on him, he looks for it.
      const b = w.ball, look = b && !w.held && !w.dead && v < 3.2 ? Math.atan2(b.x - m.x, b.y - m.y) : v > 0.6 ? Math.atan2(m.vx, m.vy) : m.dir;
      let a = look - m.dir;
      while (a > Math.PI) a -= 2 * Math.PI;
      while (a < -Math.PI) a += 2 * Math.PI;
      m.dir += clamp(a, -11 * dt, 11 * dt);
    }
  }
  if (m.slide && w.t > m.slide.until + 1e-6) m.slide = null;
  const [x, y] = [m.x + (m.vx + (m.slide?.vx ?? 0)) * dt, m.y + (m.vy + (m.slide?.vy ?? 0)) * dt];
  [m.x, m.y] = [clamp(x, w.left + 0.4, w.right - 0.4), clamp(y, w.near + 0.4, w.far - 0.4)];
  // (At a side or an end he stops there: his legs don't go on running into it.)
  if (m.x !== x) m.vx = 0;
  if (m.y !== y) m.vy = 0;
  const l = m.leap;
  if (!l) return void (m.up = 0);
  const s = w.t - l.at;
  m.up = clamp(Math.max(0, feetAt(l, s) + lifted(m, w.t)), m.up - FASTEST * dt, m.up + FASTEST * dt);
  // His try is over: past the time his hands are any good, and nothing.
  if (!m.told && s > (l.kind === "dive" ? l.len - 0.06 : l.len - 0.08) && w.held !== m.id) (m.told = true), w.events.push(`hands:${m.id}:nothing`);
  // (Down when he is down: a picture later if that would be a drop no body makes.)
  if (s < l.len || m.up > FASTEST * dt) return;
  // (Said at the contact, and kept.)
  const said = m.contact && m.contact.press === l.at && w.t >= m.contact.t ? m.contact.after : null;
  const how = said === "stumble" ? "stumble" : said === "feet" ? "clean" : l.kind === "dive" || m.bumped?.hard === 2 ? "fall" : m.bumped?.hard === 1 ? "stumble" : "clean";
  const mossed = m.mossed === l.at, clean = m.clean === l.at;
  m.leap = m.lift = null;
  m.up = 0;
  // He slides on a little.
  if (l.kind === "dive") [m.vx, m.vy] = [m.vx * 0.5, m.vy * 0.5];
  if (mossed) [m.down, m.ground, m.vx, m.vy, m.mossed] = [MOSSED, { at: w.t, from: w.t + MOSSED - LEAP.rises, up: w.t + MOSSED, why: "knock" }, m.vx * 0.4, m.vy * 0.4, null];
  else if (how === "fall" && !clean) [m.down, m.ground] = [9, { at: w.t, from: 0, up: null, why: l.kind === "dive" ? "dive" : "knock" }];
  else m.slow = how === "stumble" && !clean ? 0.4 : 0.05;
  w.events.push(`land:${m.id}:${mossed ? "fall" : clean ? "clean" : how}`);
}

const touched = new WeakMap<Man, Map<string, number>>();
function bodies(w: Air) {
  for (let i = 0; i < w.men.length; i++)
    for (let j = i + 1; j < w.men.length; j++) {
      const [a, b] = [w.men[i]!, w.men[j]!], dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy), min = ((a.tall + b.tall) / 2) * BODY.wide;
      if (d >= min || Math.abs(a.up - b.up) > 0.8 * a.tall || a.down > 0 || b.down > 0) continue;
      if (a.yields !== b.yields && !a.leap && !b.leap) {
        // Apart, across the way the other one runs; that one loses nothing.
        const [he, by] = a.yields ? [a, b] : [b, a], v = hyp(by.vx, by.vy), [rx, ry] = v > 1 ? [by.vy / v, -by.vx / v] : d > 0.01 ? [(he.x - by.x) / d, (he.y - by.y) / d] : [1, 0];
        const side = (he.x - by.x) * rx + (he.y - by.y) * ry >= 0 ? 1 : -1, go = Math.min(min - d, 0.09);
        [he.x, he.y] = [clamp(he.x + rx * side * go, w.left + 0.4, w.right - 0.4), clamp(he.y + ry * side * go, w.near + 0.4, w.far - 0.4)];
        continue;
      }
      const [nx, ny] = d > 0.01 ? [dx / d, dy / d] : [1, 0], push = Math.min(min - d, 0.1), sa = hyp(a.vx, a.vy) + 0.5, sb = hyp(b.vx, b.vy) + 0.5, ka = sa / (sa + sb);
      [a.x, a.y, b.x, b.y] = [a.x - nx * push * ka, a.y - ny * push * ka, b.x + nx * push * (1 - ka), b.y + ny * push * (1 - ka)];
      const into = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (into <= 0) continue;
      // Whoever runs into the other loses most of what he had; a man who was there first, or is already going straight up, keeps his place.
      const [ran, got] = Math.abs(a.vx * nx + a.vy * ny) >= Math.abs(b.vx * nx + b.vy * ny) ? [a, b] : [b, a], way = ran === a ? 1 : -1;
      const lost = into * BODY.stops, given = into * BODY.moves;
      [ran.vx, ran.vy] = [ran.vx - nx * way * lost, ran.vy - ny * way * lost];
      [got.vx, got.vy] = [got.vx + nx * way * given, got.vy + ny * way * given];
      const seen = touched.get(a) ?? touched.set(a, new Map()).get(a)!;
      if (w.t - (seen.get(b.id) ?? -9) < 0.4) continue;
      const hard = into > 6.5 ? 2 : into > 2.5 ? 1 : 0;
      if (!a.leap && !b.leap && !hard) continue;
      seen.set(b.id, w.t);
      for (const m of [a, b]) if (m.leap && (!m.bumped || m.bumped.hard < hard)) m.bumped = { hard, at: w.t };
      w.events.push(`bump:${a.id}:${b.id}:${hard}`);
    }
}

/** Is somebody of the other side in this: his hands at the ball now or a moment from now, or his body into this man just before? */
function fought(w: Air, m: Man): boolean {
  if (m.bumped && m.bumped.hard > 0 && w.t - m.bumped.at < 0.3) return true;
  return w.men.some((x) => {
    if (x.side === m.side || x.down > 0) return false;
    const now = reach(x, w.ball!, w.t), then = x.leap?.meets;
    return (now !== null && now <= snapOf(x)) || (!!then && then.gap <= snapOf(x) && Math.abs(then.t - w.t) < 0.12);
  });
}
/** A receiver this near (yards), and a defender only holds on to it if he is this near the very top of his jump (seconds). The computer's man (`plain`) more seldom. */
export const BESIDE = { near: 2.2, top: 0.04, plain: { near: 3, top: 0.015 } };
/** B and C: up in time with a man on him, and nearer to where it comes down than that man: his hands get to it from so far (yards), and in a close one it is his. */
const FIRST = 0.35;
function first(w: Air, m: Man): boolean {
  const b = w.ball!;
  if (!quickOf(w) || m.side !== "o" || w.men.some((x) => x.slaps || x.reads)) return false;
  const mine = hyp(m.x - b.aim.x, m.y - b.aim.y);
  return w.men.every((x) => x.side === m.side || hyp(x.x - b.aim.x, x.y - b.aim.y) > mine - 0.15);
}
/**
 * B and C, a receiver against the computer's corner (Cory, Dec 27: a tip should be "a mis timed jump and thats clear", or one of the two wins it): in time and at the spot, it is HIS. Only a corner who
 * is clearly in front of him, between him and the ball, and in time himself, can still take it from him.
 *  `spot`, `feet`: this near to where it comes down (yards), up for it or on his feet. `ahead`, `beside`: the corner is so far before him on the ball's way, and no farther from that way. `sharp`: in time, for the corner (seconds).
 */
const HIS = { spot: 1.7, feet: 1.2, ahead: 0.95, beside: 0.6, sharp: 0.07 } as const;
/** Is he in time and there for it, whatever the other one does. */
function claims(w: Air, m: Man): boolean {
  const b = w.ball;
  if (!quickOf(w) || !b || b.loose || m.side !== "o" || m.down > 0 || m.spent > 0 || w.men.some((x) => x.slaps || x.reads)) return false;
  // (At his chest he needs no jump, over his head he does, and at his face either will do.)
  if (m.leap ? m.leap.kind !== "jump" || b.aim.z < m.tall * BODY.chest.hi || Math.abs(offBy(m, b.aim.t)!) > TIMED.good : b.aim.z > m.tall * BODY.chest.over) return false;
  const left = Math.max(0, b.aim.t - w.t);
  return hyp(m.x + m.vx * left - b.aim.x, m.y + m.vy * left - b.aim.y) <= (m.leap ? HIS.spot : HIS.feet);
}
/** The corner who is clearly in front of him and in time himself; null: nobody. */
export function inFrontOf(w: Air, m: Man): Man | null {
  const b = w.ball;
  if (!b || b.loose) return null;
  const left = Math.max(0, b.aim.t - w.t), v = hyp(b.vx, b.vy) || 1, [ux, uy] = [b.vx / v, b.vy / v], high = b.aim.z > m.tall * BODY.chest.over, at = (x: Man) => [x.x + x.vx * left, x.y + x.vy * left] as const, [mx, my] = at(m);
  return w.men.find((x) => {
    if (x.side === m.side || x.down > 0 || (high && (x.leap?.kind !== "jump" || Math.abs(offBy(x, b.aim.t)!) > HIS.sharp))) return false;
    const [cx, cy] = at(x);
    return (mx - cx) * ux + (my - cy) * uy >= HIS.ahead && Math.abs((b.aim.x - cx) * uy - (b.aim.y - cy) * ux) <= HIS.beside;
  }) ?? null;
}
/** The one place where it is decided. */
function hands(w: Air) {
  const b = w.ball!;
  type Try = { m: Man; gap: number; snap: number; time: 0 | 1 | 2; took: boolean; close: boolean };
  const tries: Try[] = [], owner = w.men.find((m) => claims(w, m) && !inFrontOf(w, m)) ?? null;
  for (const m of w.men) {
    // (It is the receiver's: the corner's hand comes to nothing.)
    if (owner && m.side !== owner.side) {
      m.near = 9;
      continue;
    }
    const gap = reach(m, b, w.t);
    if (gap === null) {
      m.near = 9;
      continue;
    }
    const time = m.leap ? timing(m.leap, w.t - m.leap.at) : 1;
    const snap = snapOf(m) * (m.bumped && m.bumped.hard > 0 && w.t - m.bumped.at < 0.25 ? 0.6 : 1);
    // Nobody in it but him: hands on the ball are a catch, whenever he jumped. (He waits for the better moment while there is one coming.)
    const free = m === owner || !fought(w, m);
    const later = !!m.leap?.meets && time < 2 && timing(m.leap, m.leap.meets.t - m.leap.at) === 2 && gap > 0 && gap <= m.near;
    // (As it goes away from him again, and not before: until then it may still come right into his hands.)
    const far = free && !!quickOf(w) && !b.loose && gap > m.near + 1e-4 && m.near <= (m.leap ? FREE : FREE * 0.5) && gap <= FREE + 0.25;
    // With a man at it too: at the top, his whole reach and a bit more; near it, only what his hands are really on; on the way up or down he only gets fingers to it.
    const slap = m.slaps !== undefined && m.leap?.kind === "jump" && Math.abs(w.t - m.leap.at - LEAP.jump.peak - m.slaps.late) <= m.slaps.wide;
    const took = !free && m.slaps !== undefined && !m.leap ? false : slap && !free ? gap <= snap : free ? (m.leap ? (gap <= snap && !later) || far : gap <= 0 || far) : m.leap ? (time === 2 ? gap <= snap || (gap > m.near + 1e-4 && m.near <= FIRST && gap <= FIRST + 0.25 && first(w, m)) : time === 1 ? gap <= (quickOf(w) ? snap * 0.5 : -snap * 0.3) : false) : gap <= 0;
    // It is going away from him again: that was as near as it gets.
    const past = gap > m.near + 1e-4;
    m.near = Math.min(m.near, gap);
    tries.push({ m, gap, snap, time, took, close: !free && past && m.near <= snap });
  }
  // The man who times it best gets it. A receiver whose hands will be on it at the top of his jump goes over a defender who is farther from the top of his own,
  // also when the ball passes the defender first. Beaten to it by better timing, he has it knocked away, never picked.
  const over = w.men.find((m) => m.side === "o" && m.leap?.kind === "jump" && m.leap.meets && m.leap.meets.gap <= snapOf(m) && timing(m.leap, m.leap.meets.t - m.leap.at) === 2 && w.t <= m.leap.meets.t + 0.05);
  const off = (m: Man, t: number) => (m.leap?.kind === "jump" ? Math.abs(t - m.leap.at - LEAP.jump.peak) : 9);
  if (over) for (const t of tries) if (t.m.side === "d" && t.m.slaps === undefined && off(t.m, w.t) > off(over, over.leap!.meets!.t) + (t.m.edge ?? -0.02)) t.took = t.close = false;
  const took = tries.filter((t) => t.took);
  if (took.length) {
    const worth = (t: Try) => t.time * 0.5 + (t.m.up / t.m.tall) * 0.9 - (t.gap / t.m.tall) * 1.1 + t.m.hands * 0.2 + (t.m.leap ? 0 : -0.35) + (t.m.fights ?? 0) + (quickOf(w) && t.m.side === "o" && t.time > 0 && !w.men.some((x) => x.slaps || x.reads) ? CLEAR * (first(w, t.m) ? 2 : 1) : 0);
    took.sort((p, q) => worth(q) - worth(p));
    const best = took[0]!, foe = tries.filter((t) => t.m.side !== best.m.side && (t.took || t.gap <= t.snap)).sort((p, q) => worth(q) - worth(p))[0];
    const lead = foe ? worth(best) - worth(foe) : 9;
    // The computer's corner has a hand at it too, and the better claim: he gets it away before it is in.
    if (foe && foe.m.side === "d" && foe.m.fights !== undefined && foe.m.leap && lead < 0) return foe.m.reads && foe.took ? hold(w, foe.m, foe.time) : away(w, foe.m);
    // Two pairs of hands on it at once and nobody clearly better: up it goes again.
    // (Once. The second time the better of the two has it, however little better.)
    // (B and C: no. The better of the two has it, at once: he wins it or the corner does, and it is seen who.)
    if (!quickOf(w) && lead < 0.16 && !b.shared && !(over && best.m === over)) return (b.shared = true), pop(w, best.m, "bobble", foe?.m);
    // With a receiver at his side a defender only gets a hand on it, unless he is right at the very top of his jump.
    const rule = best.m.plain ? BESIDE.plain : BESIDE;
    // (A person's corner has his own rule for it.)
    const y = best.m.slaps;
    if (y && best.m.leap && w.men.some((m) => m.side === "o" && hyp(m.x - best.m.x, m.y - best.m.y) < 8)) return best.m.leap?.kind === "jump" && Math.abs((best.m.leap.meets?.t ?? w.t) - best.m.leap.at - LEAP.jump.peak - y.late) <= y.holds && (best.m.leap.meets?.gap ?? 0) <= -y.deep * best.m.tall ? hold(w, best.m, best.time) : away(w, best.m);
    if (best.m.reads && best.m.side === "d") return hold(w, best.m, best.time);
    const beside = best.m.side === "d" && w.men.some((m) => m.side === "o" && hyp(m.x - best.m.x, m.y - best.m.y) < rule.near);
    if (best.m.side === "d" && (over || best.time < 2 || (beside && off(best.m, best.m.leap?.meets?.t ?? w.t) > rule.top)) && (best.m.leap || beside)) return away(w, best.m);
    return hold(w, best.m, best.time);
  }
  for (const t of tries) {
    if (!t.close) continue;
    if (t.m.side === "d") return away(w, t.m);
    // Hands on it, but not right: his to save. (Not really on it, and at the wrong moment: it goes past him untouched. Nothing ever bounces off a man whose hands aren't there.)
    // (B and C: his or not his. It hops only between two pairs of hands.)
    if (quickOf(w)) {
      const foe = w.men.find((x) => x.side !== t.m.side && (reach(x, b, w.t) ?? 9) <= snapOf(x));
      // (Both have a hand at it and he isn't right: the corner's.)
      if (foe && t.time > 0) return away(w, foe);
      continue;
    }
    if (t.m.near <= 0 || t.time > 0) return pop(w, t.m, "bobble");
  }
}
function hold(w: Air, m: Man, time: number) {
  w.held = m.id;
  w.ball!.loose = false;
  m.told = true;
  w.events.push(`hands:${m.id}:${m.side === "d" ? "pick" : "snap"}:${(quickOf(w) ? perfectTouch(m, w.ball!, w.t) : m.leap && time === 2) ? 2 : 1}`);
}
function pop(w: Air, m: Man, how: "bobble" | "off", other?: Man) {
  const b = w.ball!, out = hyp(b.x - m.x, b.y - m.y) || 1, [ox, oy] = [(b.x - m.x) / out, (b.y - m.y) / out];
  if (how === "bobble") [b.vx, b.vy, b.vz] = [m.vx * 0.75 + ox * 0.9, m.vy * 0.75 + oy * 0.9, 4.2];
  else [b.vx, b.vy, b.vz] = [b.vx * 0.45 + ox * 1.6, b.vy * 0.45 + oy * 1.6, Math.max(1.4, b.vz * -0.2)];
  b.loose = true;
  b.pull = PULL;
  w.popped = other?.id ?? null;
  for (const x of other ? [m, other] : [m]) [x.spent, x.near, x.told] = [0.22, 9, true];
  w.events.push(`hands:${m.id}:${how}`);
}
/** So long after it was knocked away nobody of the other side has it again (seconds). */
const AGAIN = 0.25;
/** Would he have his hands on it within that time, knocked away like this? */
function again(w: Air, m: Man, [vx, vy, vz]: readonly [number, number, number]): boolean {
  const b = w.ball!;
  for (let s = 1 / 60; s <= AGAIN; s += 1 / 60) {
    const up = m.leap ? Math.max(0, feetAt(m.leap, w.t + s - m.leap.at)) : 0;
    const gap = reach(m, { x: b.x + vx * s, y: b.y + vy * s, z: b.z + vz * s - (PULL * s * s) / 2 }, w.t + s, up, m.x + m.vx * s, m.y + m.vy * s);
    if (gap !== null && gap <= (m.leap ? snapOf(m) : 0)) return true;
  }
  return false;
}
/** A defender's hand on it. */
function away(w: Air, m: Man) {
  const b = w.ball!, v = hyp(m.vx, m.vy);
  const [dx, dy] = v > 1 ? [m.vx / v, m.vy / v] : [Math.sin(m.dir), Math.cos(m.dir)], off = [dx * 5 - b.vx * 0.15, dy * 5 - b.vy * 0.15, 1.2] as const;
  // A man of the other side who has his hands on it in the very next moment all the same: knocked out of his hands and in them again is nothing anybody has seen.
  // Against the computer's corner it is his and that hand came too late; a person's corner has knocked it away, and it stays away.
  for (const x of w.men) {
    if (x.side === m.side || x.down > 0 || x.spent > 0) continue;
    if (m.slaps) x.spent = AGAIN;
    else if (again(w, x, off) && again(w, x, [b.vx, b.vy, b.vz])) return void ([m.spent, m.near, m.told] = [2.5, 9, true]);
  }
  // (B and C: hard and down. It is over, nobody plucks it out of the air again.)
  if (quickOf(w)) {
    [b.vx, b.vy, b.vz] = [dx * 6.5, dy * 6.5, -5];
    for (const x of w.men) x.spent = Math.max(x.spent, 1.2);
  } else [b.vx, b.vy, b.vz] = off;
  b.loose = true;
  b.pull = PULL;
  // (Done with it: he doesn't slap the same ball again and again.)
  [m.spent, m.near, m.told] = [2.5, 9, true];
  w.events.push(`hands:${m.id}:swat`);
}
