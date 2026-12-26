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
 *        bump:<one>:<other>:<0|1|2>      land:<who>:<clean|stumble|fall>      ball:ground
 */

export const LEAP = {
  jump: { off: 0.07, peak: 0.35, len: 0.75 },
  /** Up and out: he takes off, lies flat in the air and comes down on his chest. */
  dive: { off: 0.05, peak: 0.3, len: 0.85 },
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
  /** What he takes on the run without a press: between these heights, this near; in front of him and to his sides as far as an arm goes. */
  chest: { lo: 0.32, hi: 0.86, near: 0.24, arm: 0.4 },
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
  /** The computer's defender: mostly he knocks it away. */
  plain?: boolean;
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
  /** What pulls it down, yards a second each second. */
  pull: number;
  /** Off somebody's hands already; and two men have had it at once. */
  loose: boolean;
  shared?: boolean;
}
export interface Air {
  t: number;
  men: Man[];
  ball: Ball | null;
  /** Who has it. */
  held: string | null;
  /** The ball is on the grass. */
  dead: boolean;
  events: string[];
  /** The ground: nobody gets past its sides or its two ends (yards; the near end is behind the passer). */
  left: number;
  right: number;
  near: number;
  far: number;
}

export const newAir = (men: Man[], g: Partial<Pick<Air, "left" | "right" | "near" | "far">> = {}): Air => ({ t: 0, men, ball: null, held: null, dead: false, events: [], left: 0, right: 53.3, near: -15, far: 90, ...g });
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
  stick: [0, 0], up: 0, leap: null, down: 0, slow: 0, spent: 0, near: 9, bumped: null, told: false,
});

const hyp = Math.hypot;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** How high his feet are `s` seconds after the press. */
export function feetAt(l: Leap, s: number): number {
  const c = LEAP[l.kind];
  if (l.from > 0) return s >= l.len ? 0 : l.from * Math.cos((Math.max(0, s) / l.len) * (Math.PI / 2));
  if (s <= c.off || s >= l.len) return 0;
  return s < c.peak ? l.top * Math.sin(((s - c.off) / (c.peak - c.off)) * (Math.PI / 2)) : l.top * Math.cos(((s - c.peak) / (l.len - c.peak)) * (Math.PI / 2));
}
/** How well timed this instant is for a man in the air: 2 at the top, 1 near it, 0 on the way. */
export function timing(l: Leap, s: number): 0 | 1 | 2 {
  if (l.kind === "dive") return s > 0.06 && s < l.len - 0.08 ? 2 : 0;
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
    if (b.z < lo || b.z > hi) return null;
    const front = flat > 0.01 ? (dx * Math.sin(m.dir) + dy * Math.cos(m.dir)) / flat : 1;
    return flat - (front > -0.35 ? BODY.chest.arm : BODY.chest.near) * T;
  }
  const s = t - m.leap.at;
  if (s < 0.05 || s > m.leap.len) return null;
  const [fx, fy] = [Math.sin(m.dir), Math.cos(m.dir)];
  if (m.leap.kind === "dive") {
    const [sx, sy, sz] = [mx + fx * BODY.lay.ahead * T, my + fy * BODY.lay.ahead * T, up + BODY.lay.shoulder * T];
    return hyp(b.x - sx, b.y - sy, b.z - sz) - BODY.lay.arm * T;
  }
  const dz = b.z - (up + BODY.shoulder * T), d = hyp(flat, dz) || 1;
  // Behind his back an arm is shorter.
  const ahead = flat > 0.01 ? ((dx * fx + dy * fy) / flat) * (flat / d) : 0;
  return d - T * (ahead >= 0 ? BODY.arm : BODY.arm + (BODY.arm - BODY.back) * ahead);
}
const snapOf = (m: Man) => m.tall * (BODY.snap[0] + (BODY.snap[1] - BODY.snap[0]) * m.hands);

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
  for (const m of w.men) [m.spent, m.near] = [0, 9];
}

/** JUMP or DIVE. A jump goes the way he was going. A dive goes where the thumb points, a good deal faster, and DIVE pressed in a jump lays him out from there. */
export function leap(w: Air, m: Man, kind: LeapKind): boolean {
  const out = kind === "dive" && m.leap?.kind === "jump" && !m.told && w.t - m.leap.at > 0.08;
  if ((m.leap && !out) || m.down > 0) return false;
  const v = hyp(m.vx, m.vy), from = out ? Math.max(0.05, m.up) : 0;
  const lean = LEAP.still + (1 - LEAP.still) * Math.min(1, v / LEAP.run);
  const l: Leap = kind === "jump"
    ? { kind, at: w.t, speed: v, top: m.tall * (LEAP.high[0] + (LEAP.high[1] - LEAP.high[0]) * m.spring) * lean, len: LEAP.jump.len, from: 0, meets: null }
    : { kind, at: w.t, speed: v, top: out ? m.up : m.tall * LEAP.flat * lean, len: out ? LEAP.stretch[0] + (LEAP.stretch[1] - LEAP.stretch[0]) * Math.min(1, from / (0.5 * m.tall)) : LEAP.dive.len, from, meets: null };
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
        [m.vx, m.vy, m.dir] = [Math.sin(way) * go, Math.cos(way) * go, way];
        const gap = meeting(w, m)?.gap ?? 9;
        if (best.gap > -0.15 && gap < best.gap - 0.05) best = { a: way, go, gap };
      }
    // (Nothing gets him there: then he goes where he pointed.)
    if (best.gap > snapOf(m) + 0.3) best = { a, go: full, gap: 9 };
    [m.vx, m.vy, m.dir] = [Math.sin(best.a) * best.go, Math.cos(best.a) * best.go, best.a];
  }
  l.meets = meeting(w, m);
  w.events.push(`up:${m.id}:${kind}`);
  return true;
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
  for (const m of w.men) legs(w, m, dt);
  bodies(w);
  const b = w.ball;
  if (!b || w.held || w.dead) {
    if (w.held && b) {
      // In his hands: at his chest, or over his head while he is still up there.
      const m = w.men.find((x) => x.id === w.held)!, z = m.up + m.tall * (m.leap ? 0.9 : m.down > 0 ? 0.15 : 0.6);
      [b.x, b.y, b.z, b.vx, b.vy, b.vz] = [m.x + Math.sin(m.dir) * 0.3, m.y + Math.cos(m.dir) * 0.3, b.z + (z - b.z) * Math.min(1, dt * 12), m.vx, m.vy, 0];
    }
    return;
  }
  b.vz -= b.pull * dt;
  [b.x, b.y, b.z] = [b.x + b.vx * dt, b.y + b.vy * dt, b.z + b.vz * dt];
  hands(w);
  for (const m of w.men) if (m.leap) m.leap.meets = meeting(w, m);
  if (!w.held && b.z <= 0.12) {
    w.dead = true;
    [b.z, b.vz] = [0.12, 0];
    w.events.push("ball:ground");
  }
}

function legs(w: Air, m: Man, dt: number) {
  m.spent = Math.max(0, m.spent - dt);
  m.slow = Math.max(0, m.slow - dt);
  if (m.down > 0) {
    m.down = Math.max(0, m.down - dt);
    const k = Math.max(0, 1 - dt * 6);
    [m.vx, m.vy] = [m.vx * k, m.vy * k];
  } else {
    const [sx, sy] = m.stick, n = hyp(sx, sy), len = Math.min(1, n);
    if (m.leap) {
      if (n > 0.2 && m.leap.kind === "jump") [m.vx, m.vy] = [m.vx + (sx / n) * LEAP.drift * dt, m.vy + (sy / n) * LEAP.drift * dt];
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
  const [x, y] = [m.x + m.vx * dt, m.y + m.vy * dt];
  [m.x, m.y] = [clamp(x, w.left + 0.4, w.right - 0.4), clamp(y, w.near + 0.4, w.far - 0.4)];
  // (At a side or an end he stops there: his legs don't go on running into it.)
  if (m.x !== x) m.vx = 0;
  if (m.y !== y) m.vy = 0;
  const l = m.leap;
  if (!l) return void (m.up = 0);
  const s = w.t - l.at;
  m.up = feetAt(l, s);
  // His try is over: past the time his hands are any good, and nothing.
  if (!m.told && s > (l.kind === "dive" ? l.len - 0.1 : LEAP.jump.peak + 0.28) && w.held !== m.id) (m.told = true), w.events.push(`hands:${m.id}:nothing`);
  if (s < l.len) return;
  const how = l.kind === "dive" || m.bumped?.hard === 2 ? "fall" : m.bumped?.hard === 1 ? "stumble" : "clean";
  m.leap = null;
  m.up = 0;
  if (how === "fall") m.down = l.kind === "dive" ? 0.75 : 0.95;
  else m.slow = how === "stumble" ? 0.55 : 0.12;
  w.events.push(`land:${m.id}:${how}`);
}

const touched = new WeakMap<Man, Map<string, number>>();
function bodies(w: Air) {
  for (let i = 0; i < w.men.length; i++)
    for (let j = i + 1; j < w.men.length; j++) {
      const [a, b] = [w.men[i]!, w.men[j]!], dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy), min = ((a.tall + b.tall) / 2) * BODY.wide;
      if (d >= min || Math.abs(a.up - b.up) > 0.8 * a.tall || a.down > 0 || b.down > 0) continue;
      const [nx, ny] = d > 0.01 ? [dx / d, dy / d] : [1, 0], push = min - d, sa = hyp(a.vx, a.vy) + 0.5, sb = hyp(b.vx, b.vy) + 0.5, ka = sa / (sa + sb);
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
/** The one place where it is decided. */
function hands(w: Air) {
  const b = w.ball!;
  type Try = { m: Man; gap: number; snap: number; time: 0 | 1 | 2; took: boolean; close: boolean };
  const tries: Try[] = [];
  for (const m of w.men) {
    const gap = reach(m, b, w.t);
    if (gap === null) {
      m.near = 9;
      continue;
    }
    const time = m.leap ? timing(m.leap, w.t - m.leap.at) : 1;
    const snap = snapOf(m) * (m.bumped && m.bumped.hard > 0 && w.t - m.bumped.at < 0.25 ? 0.6 : 1);
    // Nobody in it but him: hands on the ball are a catch, whenever he jumped. (He waits for the better moment while there is one coming.)
    const free = !fought(w, m);
    const later = !!m.leap?.meets && time < 2 && timing(m.leap, m.leap.meets.t - m.leap.at) === 2 && gap > 0 && gap <= m.near;
    // With a man at it too: at the top, his whole reach and a bit more; near it, only what his hands are really on; on the way up or down he only gets fingers to it.
    const took = free ? (m.leap ? gap <= snap && !later : gap <= 0) : m.leap ? (time === 2 ? gap <= snap : time === 1 ? gap <= -snap * 0.3 : false) : gap <= 0;
    // It is going away from him again: that was as near as it gets.
    const past = gap > m.near + 1e-4;
    m.near = Math.min(m.near, gap);
    tries.push({ m, gap, snap, time, took, close: !free && past && m.near <= snap });
  }
  // The man who times it best gets it. A receiver whose hands will be on it at the top of his jump goes over a defender who is farther from the top of his own,
  // also when the ball passes the defender first. Beaten to it by better timing, he has it knocked away, never picked.
  const over = w.men.find((m) => m.side === "o" && m.leap?.kind === "jump" && m.leap.meets && m.leap.meets.gap <= snapOf(m) && timing(m.leap, m.leap.meets.t - m.leap.at) === 2 && w.t <= m.leap.meets.t + 0.05);
  const off = (m: Man, t: number) => (m.leap?.kind === "jump" ? Math.abs(t - m.leap.at - LEAP.jump.peak) : 9);
  if (over) for (const t of tries) if (t.m.side === "d" && off(t.m, w.t) > off(over, over.leap!.meets!.t) - 0.02) t.took = t.close = false;
  const took = tries.filter((t) => t.took);
  if (took.length) {
    const worth = (t: Try) => t.time * 0.5 + (t.m.up / t.m.tall) * 0.9 - (t.gap / t.m.tall) * 1.1 + t.m.hands * 0.2 + (t.m.leap ? 0 : -0.35);
    took.sort((p, q) => worth(q) - worth(p));
    const best = took[0]!, foe = tries.filter((t) => t.m.side !== best.m.side && (t.took || t.gap <= t.snap)).sort((p, q) => worth(q) - worth(p))[0];
    const lead = foe ? worth(best) - worth(foe) : 9;
    // Two pairs of hands on it at once and nobody clearly better: up it goes again.
    // (Once. The second time the better of the two has it, however little better.)
    if (lead < 0.16 && !b.shared && !(over && best.m === over)) return (b.shared = true), pop(w, best.m, "bobble", foe?.m);
    // With a receiver at his side a defender only gets a hand on it, unless he is right at the very top of his jump.
    const rule = best.m.plain ? BESIDE.plain : BESIDE;
    const beside = best.m.side === "d" && w.men.some((m) => m.side === "o" && hyp(m.x - best.m.x, m.y - best.m.y) < rule.near);
    if (best.m.side === "d" && (over || best.time < 2 || (beside && off(best.m, best.m.leap?.meets?.t ?? w.t) > rule.top)) && (best.m.leap || beside)) return away(w, best.m);
    w.held = best.m.id;
    b.loose = false;
    best.m.told = true;
    w.events.push(`hands:${best.m.id}:${best.m.side === "d" ? "pick" : "snap"}:${best.m.leap && best.time === 2 ? 2 : 1}`);
    return;
  }
  for (const t of tries) {
    if (!t.close) continue;
    if (t.m.side === "d") return away(w, t.m);
    // Hands on it, but not right: his to save. Fingertips: it goes on, turned a little.
    return pop(w, t.m, t.m.near <= 0 || t.time > 0 ? "bobble" : "off");
  }
}
function pop(w: Air, m: Man, how: "bobble" | "off", other?: Man) {
  const b = w.ball!, out = hyp(b.x - m.x, b.y - m.y) || 1, [ox, oy] = [(b.x - m.x) / out, (b.y - m.y) / out];
  if (how === "bobble") [b.vx, b.vy, b.vz] = [m.vx * 0.75 + ox * 0.9, m.vy * 0.75 + oy * 0.9, 4.2];
  else [b.vx, b.vy, b.vz] = [b.vx * 0.45 + ox * 1.6, b.vy * 0.45 + oy * 1.6, Math.max(1.4, b.vz * -0.2)];
  b.loose = true;
  b.pull = PULL;
  for (const x of other ? [m, other] : [m]) [x.spent, x.near, x.told] = [0.22, 9, true];
  w.events.push(`hands:${m.id}:${how}`);
}
/** A defender's hand on it. */
function away(w: Air, m: Man) {
  const b = w.ball!, v = hyp(m.vx, m.vy);
  const [dx, dy] = v > 1 ? [m.vx / v, m.vy / v] : [Math.sin(m.dir), Math.cos(m.dir)];
  [b.vx, b.vy, b.vz] = [dx * 5 - b.vx * 0.15, dy * 5 - b.vy * 0.15, 1.2];
  b.loose = true;
  b.pull = PULL;
  [m.spent, m.near, m.told] = [0.4, 9, true];
  w.events.push(`hands:${m.id}:swat`);
}
