/**
 * The arcade games' sounds, made from what makes them: a struck thing rings in a few short, uneven tones, starts with a
 * scrape or a slap, and is never twice the same. A crowd is many separate voices and many separate pairs of hands.
 * Nothing here knows about the phone or the game: a name, a rate and a random go in, a stretch of sound comes out. So the
 * same code plays in the app (mix.ts) and is written to files to be looked at and listened to (scripts/sound/render.ts).
 *
 * A phone's speaker gives next to nothing under about 250 Hz. What has to be heard is put at 250 to 4000.
 */
export type Rand = () => number;
/** Sound per second: enough for everything here (nothing is above 11 kHz), and half the memory of a phone's own rate. */
export const RATE = 24000;

const between = (r: Rand, a: number, b: number) => a + (b - a) * r();
/** A little off, up or down. */
const near = (r: Rand, v: number, by: number) => v * (1 + (r() * 2 - 1) * by);
const len = (s: number) => new Float32Array(Math.round(s * RATE));

/** One tone of a struck body: starts within `rise` seconds, gone (60 dB down) after `gone`. */
export function ring(
  o: Float32Array,
  at: number,
  f: number,
  gone: number,
  amp: number,
  rise = 0.0012,
  bend = 0,
) {
  const n0 = Math.max(0, Math.round(at * RATE));
  const k = Math.exp(-6.91 / (gone * RATE));
  const up = Math.max(1, Math.round(rise * RATE));
  let env = amp;
  let ph = 0;
  for (let n = n0, i = 0; n < o.length && env > 1e-4; n++, i++) {
    ph += (2 * Math.PI * f * (1 + bend * Math.exp(-i / (0.012 * RATE)))) / RATE;
    o[n]! += Math.sin(ph) * env * (i < up ? 0.5 - 0.5 * Math.cos((Math.PI * i) / up) : 1);
    env *= k;
  }
}

/** A band filter that is stepped sample by sample (two poles, unity at its middle). */
export class Band {
  private a1 = 0;
  private a2 = 0;
  private g = 0;
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;
  constructor(f: number, q: number) {
    this.set(f, q);
  }
  set(f: number, q: number) {
    const w = (2 * Math.PI * Math.min(f, RATE * 0.46)) / RATE;
    const al = Math.sin(w) / (2 * q);
    this.g = al / (1 + al);
    this.a1 = (-2 * Math.cos(w)) / (1 + al);
    this.a2 = (1 - al) / (1 + al);
  }
  run(x: number) {
    const y = this.g * (x - this.x2) - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

/**
 * A deep blow for a small speaker, which has no deep: what is heard is the overtones of a note too low for it, falling as a struck thing's
 * does, and the ear puts the low one in. Pressed together so that it is full, not only high.
 */
function blow(o: Float32Array, r: Rand, at: number, low: number, gone: number, amp: number) {
  const n0 = Math.round(at * RATE);
  const f0 = near(r, low, 0.04);
  let ph = 0;
  for (let i = 0; n0 + i < o.length && i < gone * RATE; i++) {
    const t = i / RATE;
    ph += (2 * Math.PI * f0 * (1 + 0.7 * Math.exp(-t / 0.014))) / RATE;
    const e = Math.min(1, t / 0.0008) * Math.exp((-5.5 * t) / gone);
    const x =
      Math.sin(ph) * 0.5 + Math.sin(2 * ph) + Math.sin(3 * ph) * 0.8 + Math.sin(4 * ph) * 0.45;
    o[n0 + i]! += Math.tanh(x * e * 1.5) * amp;
  }
}
/** Air pushed out of a man all at once: "hah", no voice in it, only a mouth and a chest. */
function gasp(o: Float32Array, r: Rand, at: number, amp: number) {
  const n0 = Math.round(at * RATE);
  const N = Math.round(near(r, 0.21, 0.12) * RATE);
  const own = near(r, 1, 0.08);
  const [chest, a, b] = [
    new Band(430 * own, 1.6),
    new Band(860 * own, 3),
    new Band(1520 * own, 3.4),
  ];
  for (let i = 0; i < N && n0 + i < o.length; i++) {
    const u = i / N;
    if (!(i & 31)) (a.set((900 - 260 * u) * own, 3), b.set((1600 - 330 * u) * own, 3.4));
    const x = r() * 2 - 1;
    const e = Math.min(1, i / (0.012 * RATE)) * Math.pow(1 - u, 1.7);
    o[n0 + i]! += (chest.run(x) * 1.1 + a.run(x) * 2.6 + b.run(x) * 1.7) * e * amp;
  }
}
/** The ball hitting two gloves so that it is felt: a crack, the leather, the blow under it. */
function thump(o: Float32Array, r: Rand, low: number, gone: number, press: number) {
  slap(o, r, 0, 7, near(r, 2700, 0.08), 1.9);
  slap(o, r, 0, 20, near(r, 1500, 0.08), 1);
  blow(o, r, 0, low, gone, 0.75);
  ring(o, 0, near(r, 640, 0.05), 0.06, 0.4, 0.0008, 0.1);
  slap(o, r, near(r, 0.013, 0.2), 8, near(r, 1800, 0.1), 0.35);
  // (Pressed together: else the crack takes all the room there is, and what makes it heavy is left quiet.)
  for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i]! * press);
}

/** A rush of air, cloth or a scrape: noise in a band that may slide, up fast or slow and away again. */
export function rush(
  o: Float32Array,
  r: Rand,
  at: number,
  T: number,
  f0: number,
  f1: number,
  q: number,
  amp: number,
  rise = 0.15,
  fall = 2,
) {
  const n0 = Math.max(0, Math.round(at * RATE));
  const N = Math.round(T * RATE);
  const b = new Band(f0, q);
  const boost = Math.sqrt(q) * 2.2;
  for (let i = 0; i < N && n0 + i < o.length; i++) {
    const u = i / N;
    if (!(i & 15)) b.set(f0 * Math.pow(f1 / f0, u), q);
    const e =
      u < rise ? Math.sin((Math.PI / 2) * (u / rise)) : Math.pow(1 - (u - rise) / (1 - rise), fall);
    o[n0 + i]! += b.run(r() * 2 - 1) * e * amp * boost;
  }
}

/** A slap or crack: a few thousandths of a second of noise. */
export const slap = (
  o: Float32Array,
  r: Rand,
  at: number,
  ms: number,
  f: number,
  amp: number,
  q = 0.7,
) => rush(o, r, at, ms / 1000, f, f * 0.7, q, amp, 0.06, 3);

/** A leather ball on something. `hard` 0 to 1. The ball's own air rings at about 940 Hz whatever it lands on: that is the "pong" in it. */
function ball(
  o: Float32Array,
  r: Rand,
  at: number,
  hard: number,
  on: "wood" | "stone" | "sand",
  amp = 1,
) {
  const size = near(r, 1, 0.025);
  const bright = 0.45 + 0.55 * hard;
  const rise = 0.0035 - 0.0022 * hard;
  if (on === "sand") {
    ring(o, at, 190 * size, 0.06, 0.8 * amp, 0.004);
    rush(o, r, at, 0.09, 900, 500, 0.6, 0.35 * amp, 0.05, 2.5);
    return;
  }
  // The floor: boards give, a street doesn't.
  const floor =
    on === "wood"
      ? ([
          [132, 0.08, 0.4],
          [216, 0.09, 0.62],
          [324, 0.085, 0.9],
          [478, 0.065, 0.68],
          [702, 0.045, 0.36],
        ] as const)
      : ([
          [150, 0.05, 0.3],
          [276, 0.055, 0.75],
          [428, 0.045, 0.68],
          [745, 0.03, 0.42],
        ] as const);
  for (const [f, gone, a] of floor)
    ring(
      o,
      at,
      near(r, f, 0.05),
      near(r, gone, 0.15),
      near(r, a, 0.2) * amp * (f > 300 ? bright : 1),
      rise,
      0.05,
    );
  ring(
    o,
    at,
    942 * size,
    near(r, on === "wood" ? 0.13 : 0.16, 0.15),
    (on === "wood" ? 0.26 : 0.34) * bright * amp,
    rise,
  );
  ring(o, at, 1715 * size, 0.06, 0.07 * bright * amp, rise);
  slap(
    o,
    r,
    at,
    on === "wood" ? 7 : 10,
    on === "wood" ? 2100 : 3000,
    (on === "wood" ? 0.2 : 0.34) * bright * amp,
  );
}

/** The hoop: a steel ring on a spring. Its tones don't fit each other, which is why it clanks and doesn't sing. */
function iron(o: Float32Array, r: Rand, at: number, hard: number, amp = 1) {
  const k = near(r, 1, 0.03);
  for (const [f, gone, a] of [
    [286, 0.16, 0.6],
    [447, 0.24, 0.8],
    [731, 0.3, 0.62],
    [1093, 0.26, 0.42],
    [1618, 0.2, 0.3],
    [2290, 0.13, 0.18],
    [3170, 0.08, 0.1],
  ] as const)
    ring(
      o,
      at,
      near(r, f * k, 0.012),
      near(r, gone, 0.25),
      near(r, a, 0.35) * amp * (f > 900 ? 0.4 + 0.6 * hard : 1),
      0.0016,
    );
  slap(o, r, at, 6, 2400, 0.22 * amp * hard);
}
/** The backboard: thick glass in a padded frame, a dull knock. */
function board(o: Float32Array, r: Rand, at: number, amp = 1) {
  for (const [f, gone, a] of [
    [172, 0.12, 0.7],
    [263, 0.12, 0.9],
    [401, 0.09, 0.7],
    [628, 0.06, 0.4],
    [958, 0.05, 0.2],
  ] as const)
    ring(o, at, near(r, f, 0.04), near(r, gone, 0.2), near(r, a, 0.25) * amp, 0.002);
  slap(o, r, at, 6, 1500, 0.16 * amp);
}
/** Cord: a long soft "shh" with the strands snapping back in it. */
function cord(o: Float32Array, r: Rand, at: number, amp = 1) {
  rush(o, r, at, near(r, 0.2, 0.15), 2700, 4300, 0.75, 0.6 * amp, 0.22, 1.7);
  rush(o, r, at + 0.03, near(r, 0.24, 0.15), 1300, 900, 0.9, 0.34 * amp, 0.2, 2);
  for (let i = 0; i < 9; i++)
    slap(
      o,
      r,
      at + 0.02 + r() * 0.16,
      4 + r() * 6,
      between(r, 1700, 4600),
      between(r, 0.1, 0.32) * amp,
      1.4,
    );
}
/** Chain: many small steel links knocking on each other, close together at first, then fewer. `size` = how big the links are (bigger = lower). */
function links(
  o: Float32Array,
  r: Rand,
  at: number,
  T: number,
  many: number,
  size: number,
  amp = 1,
) {
  for (let i = 0; i < many; i++) {
    const u = Math.pow(r(), 1.7);
    const a = amp * between(r, 0.25, 1) * Math.pow(1 - u, 1.3);
    const f = between(r, 1500, 3900) / size;
    for (const [k, gone, g] of [
      [1, 0.05, 0.5],
      [1.51, 0.04, 0.35],
      [2.27, 0.026, 0.2],
    ] as const)
      ring(o, at + u * T, f * k, near(r, gone, 0.4), a * g, 0.0006);
  }
}
/** Football pads: hard plastic shells over foam. `hard` 0 to 1. */
function pads(o: Float32Array, r: Rand, at: number, hard: number, amp = 1) {
  const clacks = 1 + Math.round(hard * 2 + r());
  for (let i = 0; i < clacks; i++) {
    const t = at + (i ? between(r, 0.006, 0.05) : 0);
    const a = amp * (i ? between(r, 0.3, 0.6) : 1);
    for (const [f, gone, g] of [
      [216, 0.07, 0.5],
      [345, 0.065, 0.9],
      [570, 0.05, 0.8],
      [905, 0.034, 0.55],
      [1420, 0.024, 0.36],
    ] as const)
      ring(
        o,
        t,
        near(r, f, 0.09),
        near(r, gone, 0.25),
        near(r, g, 0.3) * a * (f > 500 ? 0.35 + 0.65 * hard : 1),
        0.0015,
        0.06,
      );
    slap(o, r, t, 9, near(r, 1700, 0.2), (0.25 + 0.4 * hard) * a);
  }
}
/** Cleats, cloth and a man on the grass. */
const grass = (o: Float32Array, r: Rand, at: number, T: number, amp: number) => (
  rush(o, r, at, T, near(r, 1500, 0.15), 800, 0.55, amp, 0.12, 1.8),
  rush(o, r, at, T * 0.7, near(r, 3400, 0.15), 2400, 0.8, amp * 0.35, 0.1, 2.2)
);
/** A man landing: soft and wide, no tone to it. */
function body(o: Float32Array, r: Rand, at: number, amp = 1) {
  for (const [f, gone, a] of [
    [120, 0.09, 0.4],
    [198, 0.09, 0.8],
    [292, 0.08, 0.9],
    [440, 0.05, 0.5],
  ] as const)
    ring(o, at, near(r, f, 0.1), near(r, gone, 0.2), near(r, a, 0.25) * amp, 0.005, 0.1);
  rush(o, r, at, 0.06, 700, 400, 0.6, 0.3 * amp, 0.1, 2.5);
}

/** The mouth's shapes: where a voice is loud. */
const MOUTH = {
  ah: [760, 1220, 2600],
  oh: [500, 880, 2500],
  oo: [350, 780, 2300],
  eh: [560, 1750, 2550],
} as const;
type Mouth = keyof typeof MOUTH;
/**
 * One person in the stands. `line` = how high he is at the start, the middle and the end. Written round the end of the
 * stretch when `loop` (so the murmur has no seam).
 */
export function voice(
  o: Float32Array,
  r: Rand,
  at: number,
  T: number,
  line: readonly [number, number, number],
  from: Mouth,
  to: Mouth,
  amp: number,
  loop = false,
) {
  const n0 = Math.round(at * RATE);
  const N = Math.round(T * RATE);
  const own = near(r, 1, 0.1);
  const fs = [0, 1, 2].map((k) => new Band(MOUTH[from][k]! * own, 5 + k * 2));
  let ph = r();
  let soft = 0;
  let wob = 0;
  const vib = between(r, 4.2, 6.4);
  for (let i = 0; i < N; i++) {
    const n = n0 + i;
    if (!loop && n >= o.length) break;
    const u = i / N;
    if (!(i & 31)) {
      for (let k = 0; k < 3; k++)
        fs[k]!.set((MOUTH[from][k]! + (MOUTH[to][k]! - MOUTH[from][k]!) * u) * own, 5 + k * 2);
      wob = wob * 0.96 + (r() - 0.5) * 0.012;
    }
    const f =
      (u < 0.4
        ? line[0] + (line[1] - line[0]) * (u / 0.4)
        : line[1] + (line[2] - line[1]) * ((u - 0.4) / 0.6)) *
      (1 + wob + 0.012 * Math.sin((2 * Math.PI * vib * i) / RATE));
    ph += f / RATE;
    if (ph >= 1) ph -= 1;
    // (A throat: a buzz with the edge taken off it, and some breath.)
    soft += ((ph * 2 - 1) * 0.8 + (r() - 0.5) * 0.35 - soft) * 0.42;
    const e = Math.min(1, u / 0.12) * Math.min(1, (1 - u) / 0.35);
    o[loop ? n % o.length : n]! +=
      (fs[0]!.run(soft) + fs[1]!.run(soft) * 0.62 + fs[2]!.run(soft) * 0.3) * e * e * amp;
  }
}
/** One pair of hands. */
function clap(o: Float32Array, r: Rand, at: number, amp: number, loop = false) {
  const n0 = Math.round(at * RATE);
  const f = between(r, 750, 2100);
  const [a, b] = [new Band(f, 1.5), new Band(f * 2.3, 1.2)];
  const N = Math.round(0.022 * RATE);
  for (let i = 0; i < N; i++) {
    const n = n0 + i;
    if (!loop && n >= o.length) break;
    const x = (r() * 2 - 1) * Math.exp(-i / (0.0035 * RATE));
    o[loop ? n % o.length : n]! += (a.run(x) + b.run(x) * 0.5) * amp * 2.4;
  }
}

/** The low note under a thing done exactly right: what a small speaker can't play is left to its overtones. */
const under = (o: Float32Array, at: number, amp: number) => {
  for (const [f, gone, a] of [
    [164.8, 0.6, 0.5],
    [329.6, 0.55, 0.62],
    [494.4, 0.42, 0.34],
    [659.2, 0.26, 0.14],
  ] as const)
    ring(o, at, f, gone, a * amp, 0.005);
};
/** One person right behind the fence, who can't help himself. `kind` 0 "ohhh", 1 "wooo", 2 "hey!", 3 "ohh-ho". */
function shout(o: Float32Array, r: Rand, at: number, kind: number, amp: number) {
  const own = r() < 0.35 ? between(r, 1.45, 1.75) : between(r, 0.9, 1.15);
  const say = (
    t: number,
    T: number,
    line: readonly [number, number, number],
    a: Mouth,
    b: Mouth,
    k = 1,
  ) => {
    const up = near(r, 1, 0.05) * own;
    voice(o, r, at + t, T, [line[0] * up, line[1] * up, line[2] * up], a, b, amp * k);
  };
  if (kind === 0) say(0, between(r, 0.8, 1.25), [205, 300, 175], "oh", "oh");
  else if (kind === 1) say(0, between(r, 0.6, 0.95), [260, 430, 360], "oo", "oo", 1.3);
  else if (kind === 2) {
    rush(o, r, at, 0.05, 1500, 1900, 0.8, 0.12 * amp, 0.4, 1.5);
    say(0.03, between(r, 0.26, 0.4), [250, 330, 240], "eh", "eh");
  } else {
    say(0, 0.42, [220, 310, 250], "oh", "oh");
    say(0.45, 0.5, [270, 300, 170], "oh", "ah", 0.9);
  }
}
/** A flat hand on a chain-link fence. */
function onFence(o: Float32Array, r: Rand, at: number, amp: number) {
  slap(o, r, at, 9, near(r, 1300, 0.15), 0.4 * amp);
  for (const f of [168, 257, 372] as const) ring(o, at, near(r, f, 0.07), 0.08, 0.34 * amp, 0.002);
  links(o, r, at, 0.3, 22, 1.4, 0.5 * amp);
}

/** A sound in the making: every `yield` is a place to stop and let the game draw a frame. */
type Making = Generator<void, Float32Array, void>;
type Maker = (r: Rand) => Making;
const whole = (T: number, f: (o: Float32Array, r: Rand) => void): Maker =>
  function* (r) {
    const o = len(T);
    f(o, r);
    yield;
    return o;
  };

interface Crowd {
  T: number;
  people: number;
  /** Seconds over which they come in, and how long each goes on. */
  over: number;
  hold: readonly [number, number];
  /** How high (a man's; a third of them are an octave-less-a-bit up), as three points. */
  line: readonly [number, number, number];
  mouth: readonly (readonly [Mouth, Mouth])[];
  /** Pairs of hands, and claps a second each. */
  hands?: number;
}
const crowd = (c: Crowd): Maker =>
  function* (r) {
    const o = len(c.T);
    for (let i = 0; i < c.people; i++) {
      const up = r() < 0.38 ? between(r, 1.5, 1.85) : between(r, 0.8, 1.2);
      const [a, b] = c.mouth[Math.floor(r() * c.mouth.length)]!;
      // (Far more of them are far away than near.)
      voice(
        o,
        r,
        Math.pow(r(), 1.4) * c.over,
        Math.min(c.T * 0.96, between(r, ...c.hold)),
        [c.line[0] * up, c.line[1] * up, c.line[2] * up],
        a,
        b,
        0.25 + 0.75 * Math.pow(r(), 3),
      );
      yield;
    }
    for (let i = 0; i < (c.hands ?? 0); i++) {
      const every = between(r, 0.17, 0.27);
      const loud = 0.12 + 0.6 * Math.pow(r(), 4);
      const stop = c.T * between(r, 0.55, 0.95);
      for (let t = between(r, 0.1, 0.55); t < stop; t += near(r, every, 0.09))
        clap(o, r, t, loud * Math.min(1, (stop - t) / 0.7));
      if (i % 4 === 3) yield;
    }
    // Nobody stops all at once.
    const N = Math.round(0.4 * RATE);
    for (let i = 0; i < N; i++) o[o.length - 1 - i]! *= i / N;
    return o;
  };
/** People talking, no word of it to be made out: goes round without a seam. */
const murmur = (T: number, people: number): Maker =>
  function* (r) {
    const o = len(T);
    for (let i = 0; i < people; i++) {
      const base = r() < 0.4 ? between(r, 175, 240) : between(r, 95, 145);
      const loud = 0.2 + 0.8 * Math.pow(r(), 2.5);
      const M = Object.keys(MOUTH) as Mouth[];
      for (let t = r() * 0.8; t < T - 0.1;) {
        // A few syllables, then a breath.
        for (let k = 2 + Math.floor(r() * 7); k > 0 && t < T - 0.1; k--) {
          const d = between(r, 0.1, 0.26);
          const f = near(r, base, 0.14);
          voice(
            o,
            r,
            t,
            d * 1.2,
            [f, f * 1.05, f * 0.93],
            M[Math.floor(r() * 4)]!,
            M[Math.floor(r() * 4)]!,
            loud,
            true,
          );
          t += d;
          yield;
        }
        t += between(r, 0.25, 1.5);
      }
    }
    return o;
  };

/** The ball's last stretch, in seconds: how long it is heard, and when in it to jump (`LEAP.jump.peak` before it is in his hands). */
export const RUSH = { len: 0.5, top: 0.24 } as const;

/** How long the people rise with a ball in the air, at the most (seconds). */
export const RISE = 2.2;

/** Everything the two games can sound like. How many different takes there are of each: `TAKES`. */
export const MAKERS = {
  // ── basketball ──
  woodHard: whole(0.22, (o, r) => ball(o, r, 0.001, 1, "wood")),
  woodSoft: whole(0.2, (o, r) => ball(o, r, 0.001, 0.25, "wood")),
  stoneHard: whole(0.2, (o, r) => ball(o, r, 0.001, 1, "stone")),
  stoneSoft: whole(0.18, (o, r) => ball(o, r, 0.001, 0.25, "stone")),
  /** A cross-over: quick and low, one hand slapping it on. */
  woodCross: whole(
    0.22,
    (o, r) => (slap(o, r, 0.001, 9, 1300, 0.3), ball(o, r, 0.045, 0.9, "wood")),
  ),
  stoneCross: whole(
    0.2,
    (o, r) => (slap(o, r, 0.001, 9, 1300, 0.3), ball(o, r, 0.045, 0.9, "stone")),
  ),
  hands: whole(0.12, (o, r) => {
    ring(o, 0.001, near(r, 330, 0.08), 0.045, 0.6, 0.002);
    ring(o, 0.001, near(r, 940, 0.03), 0.05, 0.16, 0.002);
    slap(o, r, 0.001, 14, near(r, 1250, 0.12), 0.6);
  }),
  /** The ball taken off a man in the middle of his dribble: a flat hand on it, it is dragged out of his, and it lands in the other's. */
  taken: whole(0.36, (o, r) => {
    slap(o, r, 0.001, 10, near(r, 1900, 0.1), 1.1);
    ring(o, 0.001, near(r, 430, 0.05), 0.05, 0.7, 0.001, 0.12);
    ring(o, 0.001, near(r, 942, 0.025), 0.1, 0.42, 0.001);
    rush(o, r, 0.03, near(r, 0.09, 0.12), 1900, 850, 1.3, 0.34, 0.3, 1.5);
    const his = near(r, 0.17, 0.1);
    slap(o, r, his, 13, near(r, 1200, 0.1), 0.5);
    ring(o, his, near(r, 330, 0.07), 0.045, 0.55, 0.002);
    ring(o, his, near(r, 942, 0.025), 0.05, 0.14, 0.002);
  }),
  /** A pass that never gets there: it smacks into a hand reaching across it, and is pulled in to the other one. */
  pickedOff: whole(0.26, (o, r) => {
    slap(o, r, 0.001, 9, near(r, 1700, 0.1), 0.9);
    ring(o, 0.001, near(r, 365, 0.06), 0.055, 0.8, 0.0012, 0.15);
    ring(o, 0.001, near(r, 942, 0.025), 0.12, 0.36, 0.0012);
    const two = near(r, 0.085, 0.12);
    slap(o, r, two, 12, near(r, 1150, 0.1), 0.42);
    ring(o, two, near(r, 320, 0.07), 0.04, 0.4, 0.002);
  }),
  /** Let go exactly right: the cord snaps, short and crisp, and a low note stands under it. */
  netPerfect: whole(0.7, (o, r) => {
    slap(o, r, 0.002, 7, near(r, 3400, 0.08), 0.95, 1);
    slap(o, r, near(r, 0.022, 0.2), 9, near(r, 2300, 0.1), 0.6);
    rush(o, r, 0.006, near(r, 0.15, 0.1), 3000, 5200, 0.8, 0.5, 0.12, 2);
    under(o, 0.004, 0.62);
  }),
  /** The same through chain. */
  chainPerfect: whole(0.7, (o, r) => {
    links(o, r, 0.002, 0.11, 34, 0.9, 0.62);
    slap(o, r, 0.002, 7, near(r, 3000, 0.08), 0.6);
    links(o, r, near(r, 0.17, 0.1), 0.16, 8, 1, 0.2);
    under(o, 0.004, 0.62);
  }),
  /** Round the iron before it drops: quick light knocks, closer and closer. The net is a sound of its own after it. */
  rolls: whole(0.42, (o, r) => {
    let t = 0.001;
    for (let i = 0, gap = near(r, 0.075, 0.12); i < 4; i++, t += gap, gap *= 0.76)
      iron(o, r, t, 0.35, 0.55 * 0.82 ** i);
  }),
  /** A dunk: both hands and the ball through the iron, the glass behind it takes it, and all of it shakes until it stands still. */
  jam: whole(1, (o, r) => {
    slap(o, r, 0, 12, 2300, 2.4);
    slap(o, r, 0, 20, 1200, 1.2);
    iron(o, r, 0, 1, 1.25);
    board(o, r, 0.003, 0.7);
    for (const [f, gone, a] of [
      [131, 0.16, 0.3],
      [262, 0.2, 0.8],
      [393, 0.17, 0.7],
    ] as const)
      ring(o, 0.001, near(r, f, 0.03), gone, a, 0.0015, 0.5);
    // (There and back seven times a second, as the rim does in the picture: the glass in its frame, a bolt that has some play.)
    for (let i = 0, t = 0.075; i < 9; i++, t += near(r, 0.068, 0.06)) {
      const a = 0.5 * 0.76 ** i;
      board(o, r, t, a * 0.8);
      for (const f of [1093, 1618, 2290] as const)
        ring(o, t, near(r, f, 0.02), 0.1, 0.36 * a, 0.001);
      slap(o, r, t, 7, near(r, 2700, 0.15), 1.5 * a);
    }
    for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i]! * 0.8);
  }),
  // ── the court's own rules (the park) ──
  /** Let go in the gold: the ball off his fingertips and one small clear wooden note, gone at once. Nothing of a net in it, that comes later. */
  gold: whole(0.2, (o, r) => {
    slap(o, r, 0.001, 5, near(r, 3000, 0.06), 0.45);
    for (const [f, gone, a] of [
      [587.3, 0.05, 0.3],
      [1174.7, 0.1, 0.55],
      [1760, 0.075, 0.34],
      [2349.3, 0.04, 0.14],
    ] as const)
      ring(o, 0.001, near(r, f, 0.004), gone, a, 0.0012, 0.04);
  }),
  /** A hand in his face as he shoots: an arm through the air close by, dull, and no hit in it. */
  contest: whole(0.24, (o, r) => {
    rush(o, r, 0.002, near(r, 0.19, 0.12), 1250, 480, 0.8, 0.6, 0.3, 1.8);
    rush(o, r, 0.03, near(r, 0.1, 0.15), 2300, 1300, 0.9, 0.16, 0.3, 2);
  }),
  /** One of them by the fence: "out!" */
  out: whole(0.46, (o, r) => {
    const own = near(r, 1, 0.12);
    voice(o, r, 0.004, near(r, 0.3, 0.1), [290 * own, 345 * own, 235 * own], "ah", "oo", 1);
    slap(o, r, 0.315, 9, near(r, 3900, 0.08), 0.1);
  }),
  /** The ball smacked with a flat hand, and held: here we go. */
  live: whole(0.2, (o, r) => {
    slap(o, r, 0.001, 11, near(r, 1550, 0.1), 0.95);
    ring(o, 0.001, near(r, 405, 0.05), 0.05, 0.75, 0.001, 0.1);
    ring(o, 0.001, near(r, 942, 0.025), 0.09, 0.4, 0.001);
  }),
  /** Somebody by the fence. */
  shout: whole(1.4, (o, r) => shout(o, r, 0.01, Math.floor(r() * 4), 1)),
  /** He has lost: it goes out of them all, and that is all there is to say. */
  fenceAww: crowd({
    T: 1.35,
    people: 6,
    over: 0.22,
    hold: [0.6, 1.05],
    line: [225, 195, 118],
    mouth: [
      ["ah", "oh"],
      ["oh", "oo"],
    ],
  }),
  /** One more basket and it is over: they lean on the fence, and it gets low and tight among them. */
  gamePoint: whole(1.5, (o, r) => {
    for (const t of [0.01, near(r, 0.2, 0.2)]) onFence(o, r, t, between(r, 0.35, 0.55));
    for (let i = 0; i < 6; i++) {
      const up = between(r, 0.85, 1.25);
      voice(
        o,
        r,
        0.1 + r() * 0.3,
        between(r, 0.8, 1.05),
        [135 * up, 165 * up, 225 * up],
        "oo",
        "oh",
        between(r, 0.4, 0.8),
      );
    }
  }),
  /** The gate in the chain link: somebody pushes it open, and it falls to behind him. */
  gate: whole(1.1, (o, r) => {
    links(o, r, 0.002, 0.3, 26, 1.4, 0.34);
    // (A dry hinge, short.)
    for (let i = 0, t = 0.05; i < 7; i++, t += near(r, 0.021, 0.2))
      ring(o, t, near(r, 720 + i * 24, 0.02), 0.03, 0.1, 0.002);
    const shut = near(r, 0.62, 0.08);
    for (const [f, gone, a] of [
      [212, 0.12, 0.5],
      [468, 0.2, 0.5],
      [1140, 0.16, 0.34],
      [1905, 0.1, 0.2],
    ] as const)
      ring(o, shut, near(r, f, 0.03), gone, a, 0.001);
    links(o, r, shut, 0.28, 30, 1.4, 0.4);
  }),
  /**
   * The ball is on its way to him, and the few at the fence see it coming: one after another they start, higher and higher, and then all of them
   * hold their breath at once. What follows has the silence to itself. `RISE` seconds long, and its end is what counts: a short ball gets only that.
   */
  fenceRise: function* (r) {
    const o = len(RISE);
    for (let i = 0; i < 20; i++) {
      const u = Math.pow(i / 19, 0.62);
      const up = r() < 0.35 ? between(r, 1.45, 1.75) : between(r, 0.85, 1.2);
      const f = (150 + 130 * u) * up;
      voice(
        o,
        r,
        u * (RISE - 0.42),
        between(r, 0.6, 1),
        [f, f * 1.14, f * 1.26],
        r() < 0.5 ? "oo" : "oh",
        "oh",
        (0.25 + 0.75 * u) * between(r, 0.5, 1),
      );
      yield;
    }
    const N = Math.round(0.07 * RATE);
    for (let i = 0; i < o.length; i++)
      o[i]! *= Math.pow((i + 1) / o.length, 0.9) * Math.min(1, (o.length - i) / N);
    return o;
  },
  /** One hand on it. */
  fenceHand: whole(0.4, (o, r) => onFence(o, r, 0.001, 1)),
  /** They have hold of it and shake it. */
  fenceHands: whole(2.2, (o, r) => {
    for (let who = 0; who < 3; who++) {
      const every = between(r, 0.15, 0.23);
      const stop = between(r, 1.1, 1.8);
      for (let t = between(r, 0, 0.25); t < stop; t += near(r, every, 0.15))
        onFence(o, r, t, between(r, 0.45, 0.8) * (1 - 0.55 * (t / stop)));
    }
  }),
  /** Somebody has been dunked on in front of them. Every one of them for himself: nobody is in time with anybody. */
  wild: function* (r) {
    const o = len(3.2);
    for (let i = 0; i < 11; i++) {
      shout(
        o,
        r,
        i < 4 ? r() * 0.12 : between(r, 0.1, 1.5),
        i < 3 ? 0 : Math.floor(r() * 4),
        between(r, 0.45, 1),
      );
      yield;
    }
    for (let i = 0; i < 4; i++) {
      const every = between(r, 0.17, 0.26);
      for (let t = between(r, 0.5, 1); t < 2.7; t += near(r, every, 0.1))
        clap(o, r, t, 0.5 * Math.min(1, 2.9 - t));
      yield;
    }
    const N = Math.round(0.5 * RATE);
    for (let i = 0; i < N; i++) o[o.length - 1 - i]! *= i / N;
    return o;
  },
  swish: whole(0.34, (o, r) => cord(o, r, 0.004)),
  rimNet: whole(0.6, (o, r) => (iron(o, r, 0.001, 0.35, 0.5), cord(o, r, near(r, 0.1, 0.2), 0.8))),
  /** The street's net is chain: the ball drags it down and it swings back. */
  chainNet: whole(0.5, (o, r) => {
    links(o, r, 0.004, 0.2, 34, 1, 0.5);
    links(o, r, near(r, 0.2, 0.15), 0.22, 14, 1, 0.24);
  }),
  /** Somebody, or a ball, into a chain-link fence: the whole sheet shakes, and its posts give a dull knock. */
  chainFence: whole(0.9, (o, r) => {
    for (const f of [168, 257, 372] as const) ring(o, 0.002, near(r, f, 0.06), 0.12, 0.5, 0.003);
    links(o, r, 0.002, 0.7, 80, 1.5, 0.42);
    rush(o, r, 0.002, 0.45, 2300, 1500, 0.6, 0.22, 0.04, 2);
  }),
  rim: whole(
    0.5,
    (o, r) => (
      iron(o, r, 0.001, 0.8),
      ring(o, 0.001, 940, 0.09, 0.25),
      r() < 0.4 && iron(o, r, between(r, 0.12, 0.2), 0.4, 0.45)
    ),
  ),
  glass: whole(0.3, (o, r) => (board(o, r, 0.001), ring(o, 0.001, 940, 0.09, 0.2))),
  /** The hoop pulled down on its spring and let go, the ball through it. */
  dunk: whole(0.8, (o, r) => {
    iron(o, r, 0.001, 1, 0.9);
    board(o, r, 0.004, 0.7);
    slap(o, r, 0.001, 16, 1200, 0.5);
    cord(o, r, 0.05, 0.45);
    // (The spring: a few smaller knocks as it shakes itself still.)
    for (let i = 0, t = near(r, 0.16, 0.12); i < 4; i++, t += near(r, 0.085, 0.12))
      iron(o, r, t, 0.3, 0.36 * Math.pow(0.6, i));
  }),
  /** Rubber catching on a clean floor: it sticks and lets go some two thousand times a second. */
  squeak: whole(0.16, (o, r) => {
    const T = between(r, 0.05, 0.12);
    const N = Math.round(T * RATE);
    const [f0, f1] = [between(r, 2100, 2900), between(r, 0.86, 1.22)];
    let ph = 0;
    let shake = 0;
    for (let i = 0; i < N; i++) {
      const u = i / N;
      if (!(i & 15)) shake = shake * 0.7 + (r() - 0.5) * 0.05;
      ph += (f0 * Math.pow(f1, u) * (1 + shake)) / RATE;
      const e = Math.min(1, u / 0.18) * Math.pow(1 - u, 0.8) * (0.75 + 0.25 * r());
      const p = 2 * Math.PI * ph;
      o[i]! += (Math.sin(p) + 0.42 * Math.sin(2 * p + 0.6) + 0.18 * Math.sin(3 * p)) * e * 0.5;
    }
    rush(o, r, 0, T, 3600, 3000, 0.9, 0.16, 0.2, 1.5);
  }),
  shoe: whole(
    0.1,
    (o, r) => (
      ring(o, 0.001, near(r, 240, 0.12), 0.05, 0.7, 0.003),
      ring(o, 0.001, near(r, 390, 0.12), 0.035, 0.45, 0.003),
      slap(o, r, 0.001, 12, 1100, 0.3)
    ),
  ),
  /** A man on the boards. */
  fallWood: whole(
    0.4,
    (o, r) => (
      body(o, r, 0.002),
      ring(o, 0.002, 318, 0.12, 0.4),
      body(o, r, near(r, 0.11, 0.2), 0.5),
      rush(o, r, 0.1, 0.2, 2400, 1500, 0.8, 0.12)
    ),
  ),
  /** The same on a street court: no boards to boom, his clothes and hands scrape. */
  fallStreet: whole(0.42, (o, r) => {
    body(o, r, 0.002);
    body(o, r, near(r, 0.1, 0.2), 0.42);
    rush(o, r, 0.03, 0.26, 2500, 1500, 0.7, 0.2, 0.12, 1.6);
  }),
  /** The table's horn: a low reed, on and off like a switch. */
  horn: whole(1.05, (o, r) => {
    const T = 0.85;
    const f = near(r, 277, 0.004);
    for (let i = 0; i < T * RATE; i++) {
      const t = i / RATE;
      const e = Math.min(1, t / 0.012) * Math.min(1, (T - t) / 0.05);
      let x = 0;
      for (let k = 1; k <= 9; k++)
        x +=
          (Math.sin(2 * Math.PI * f * k * t) +
            0.7 * Math.sin(2 * Math.PI * f * 1.006 * k * t + k)) *
          [0.5, 0.8, 1, 0.75, 0.5, 0.36, 0.22, 0.13, 0.08][k - 1]!;
      o[i]! += x * e * 0.2;
    }
  }),
  /** A knuckle on wood: the last seconds of a clock, a meter stopped. */
  tap: whole(
    0.08,
    (o, r) => (
      ring(o, 0.001, near(r, 640, 0.03), 0.04, 0.7),
      ring(o, 0.001, near(r, 1010, 0.03), 0.028, 0.4),
      slap(o, r, 0.001, 5, 1500, 0.2)
    ),
  ),
  // ── football ──
  padsSoft: whole(0.2, (o, r) => pads(o, r, 0.001, 0.15)),
  pads: whole(0.24, (o, r) => pads(o, r, 0.001, 0.55)),
  padsHard: whole(0.34, (o, r) => (pads(o, r, 0.001, 1), body(o, r, 0.008, 0.6))),
  /** The two lines meeting: a handful of hits within a third of a second. */
  line: whole(0.6, (o, r) => {
    for (let i = 0; i < 7; i++)
      pads(o, r, Math.pow(r(), 0.8) * 0.34, between(r, 0.1, 0.55), between(r, 0.25, 0.8));
    grass(o, r, 0.02, 0.4, 0.14);
  }),
  turf: whole(0.4, (o, r) => (body(o, r, 0.002), grass(o, r, 0.01, near(r, 0.26, 0.2), 0.3))),
  /** The same on a parking lot: no grass under him, his pads scrape. */
  fallStone: whole(
    0.4,
    (o, r) => (
      body(o, r, 0.002),
      pads(o, r, 0.004, 0.3, 0.4),
      rush(o, r, 0.03, 0.22, 2600, 1600, 0.7, 0.2, 0.1, 1.6)
    ),
  ),
  scuff: whole(0.2, (o, r) => grass(o, r, 0.002, near(r, 0.13, 0.25), 0.7)),
  cleat: whole(
    0.1,
    (o, r) => (
      ring(o, 0.001, near(r, 230, 0.15), 0.035, 0.5, 0.004),
      grass(o, r, 0.001, 0.06, 0.4)
    ),
  ),
  // ── two on two: the quarterback ──
  /** "Hike!": one man, short and low, the k bitten off. */
  hike: whole(0.34, (o, r) => {
    const own = near(r, 1, 0.07);
    voice(o, r, 0.004, near(r, 0.17, 0.12), [150 * own, 175 * own, 132 * own], "ah", "eh", 1);
    slap(o, r, near(r, 0.21, 0.08), 8, near(r, 2600, 0.1), 0.12);
  }),
  /** Thrown hard: the fingers snap off the leather and it rips away. */
  throwHard: whole(0.3, (o, r) => {
    slap(o, r, 0.001, 9, near(r, 2200, 0.1), 0.9);
    ring(o, 0.001, near(r, 310, 0.07), 0.035, 0.5, 0.0015);
    rush(o, r, 0.008, near(r, 0.22, 0.12), 2100, 700, 1, 0.4, 0.08, 1.7);
  }),
  /** Put up softly: it rolls off his hand, a low brush of air and hardly any leather. */
  throwSoft: whole(0.34, (o, r) => {
    slap(o, r, 0.001, 14, near(r, 900, 0.1), 0.3);
    rush(o, r, 0.004, near(r, 0.29, 0.12), 1000, 520, 0.7, 0.34, 0.3, 1.7);
  }),
  /** The same between the two. */
  toss: whole(0.3, (o, r) => {
    slap(o, r, 0.001, 11, near(r, 1500, 0.1), 0.6);
    ring(o, 0.001, near(r, 290, 0.07), 0.035, 0.35, 0.002);
    rush(o, r, 0.006, near(r, 0.24, 0.12), 1500, 640, 0.9, 0.36, 0.18, 1.7);
  }),
  // ── the ball in the air (free football) ──
  /** The ball snapping into two hands at the top of a jump: a dry crack, the leather's own short note under it, the second hand a hair later. */
  snapIn: whole(0.24, (o, r) => {
    slap(o, r, 0.001, 7, near(r, 2700, 0.06), 1);
    slap(o, r, 0.001, 16, near(r, 1150, 0.06), 0.75);
    for (const [f, gone, a] of [
      [318, 0.07, 0.62],
      [604, 0.06, 0.6],
      [985, 0.045, 0.42],
      [1610, 0.03, 0.26],
    ] as const)
      ring(o, 0.001, near(r, f, 0.03), near(r, gone, 0.12), a, 0.0009, 0.08);
    const two = near(r, 0.014, 0.25);
    slap(o, r, two, 9, near(r, 1900, 0.08), 0.5);
    ring(o, two, near(r, 420, 0.05), 0.04, 0.3, 0.001);
    // (The grip closing on it: a short creak of glove, far under the rest.)
    rush(o, r, 0.035, 0.09, 1500, 1050, 2.2, 0.05, 0.3, 1.5);
  }),
  /** A foot put in the ground for a hard turn: it digs, and what is under it gives. Short: he is gone the other way already. */
  plantGrass: whole(0.15, (o, r) => {
    ring(o, 0.001, near(r, 310, 0.1), 0.035, 0.55, 0.002, 0.15);
    slap(o, r, 0.001, 10, near(r, 1300, 0.15), 0.4);
    grass(o, r, 0.006, near(r, 0.085, 0.2), 0.6);
  }),
  plantStone: whole(0.13, (o, r) => {
    ring(o, 0.001, near(r, 335, 0.1), 0.03, 0.55, 0.0015, 0.1);
    slap(o, r, 0.001, 9, near(r, 1600, 0.15), 0.45);
    rush(o, r, 0.006, near(r, 0.075, 0.2), 2500, 1700, 1, 0.42, 0.12, 1.8);
  }),
  /** A step at full speed: only the front of the foot, light and quick. */
  stride: whole(0.07, (o, r) => {
    ring(o, 0.001, near(r, 330, 0.14), 0.022, 0.5, 0.002);
    grass(o, r, 0.001, near(r, 0.035, 0.2), 0.45);
  }),
  strideStone: whole(0.06, (o, r) => {
    ring(o, 0.001, near(r, 360, 0.12), 0.02, 0.6, 0.0015);
    slap(o, r, 0.001, 8, near(r, 1500, 0.15), 0.35);
  }),
  /**
   * The corner throws himself forward: his whole weight off one foot, and the air goes out of him. The answer to it is a cut within three tenths of a second, so all that
   * tells it from a step is in its first few hundredths: it is deep, and somebody is in it.
   */
  lungeGrass: whole(0.34, (o, r) => {
    blow(o, r, 0, 142, 0.1, 0.5);
    slap(o, r, 0, 12, near(r, 1300, 0.12), 0.7);
    grass(o, r, 0.004, near(r, 0.12, 0.15), 0.4);
    gasp(o, r, 0.012, 1);
  }),
  lungeStone: whole(0.34, (o, r) => {
    blow(o, r, 0, 150, 0.09, 0.5);
    slap(o, r, 0, 10, near(r, 1700, 0.12), 0.8);
    rush(o, r, 0.004, near(r, 0.09, 0.15), 2500, 1700, 1, 0.24, 0.12, 1.8);
    gasp(o, r, 0.012, 1);
  }),
  /** He has been left standing: his feet go from under him the way he was going, and he catches himself. */
  slipGrass: whole(0.52, (o, r) => {
    rush(o, r, 0.002, near(r, 0.26, 0.12), 1900, 900, 0.7, 0.55, 0.12, 1.5);
    rush(o, r, 0.002, near(r, 0.18, 0.12), 3600, 2300, 0.9, 0.2, 0.1, 2);
    for (const [t, a] of [
      [near(r, 0.25, 0.1), 0.6],
      [near(r, 0.38, 0.08), 0.4],
    ] as const) {
      ring(o, t, near(r, 285, 0.1), 0.04, 0.6 * a, 0.003);
      grass(o, r, t, 0.07, 0.4 * a);
    }
  }),
  slipStone: whole(0.48, (o, r) => {
    rush(o, r, 0.002, near(r, 0.24, 0.12), 3000, 1500, 1.1, 0.5, 0.1, 1.5);
    for (const [t, a] of [
      [near(r, 0.23, 0.1), 0.6],
      [near(r, 0.35, 0.08), 0.4],
    ] as const) {
      ring(o, t, near(r, 310, 0.1), 0.035, 0.7 * a, 0.002);
      slap(o, r, t, 10, near(r, 1400, 0.15), 0.4 * a);
    }
  }),
  // ── the catch hits (BB Players/FEEL.md) ──
  thump: whole(0.24, (o, r) => thump(o, r, 158, 0.15, 1.5)),
  /** The same with more under it, and one short bright note on top. */
  thumpBest: whole(0.46, (o, r) => {
    thump(o, r, 138, 0.25, 2.4);
    const f = near(r, 1480, 0.015);
    ring(o, 0.006, f, 0.34, 0.34, 0.002);
    ring(o, 0.006, f * 1.5, 0.24, 0.17, 0.002);
    ring(o, 0.006, f * 2.76, 0.09, 0.08, 0.001);
  }),
  /** Over him: chest into chest and pads, a hair apart. */
  bodies: whole(0.34, (o, r) => {
    blow(o, r, 0.001, 122, 0.16, 0.6);
    pads(o, r, 0.002, 0.7, 0.55);
    const two = between(r, 0.045, 0.075);
    blow(o, r, two, 134, 0.12, 0.34);
    pads(o, r, two, 0.35, 0.35);
  }),
  /** Not his: a dull nothing. */
  miss: whole(0.14, (o, r) => {
    ring(o, 0.001, near(r, 262, 0.05), 0.07, 0.7, 0.006, 0.25);
    ring(o, 0.001, near(r, 390, 0.05), 0.045, 0.3, 0.006, 0.25);
    rush(o, r, 0.001, 0.06, 620, 380, 0.7, 0.2, 0.2, 2);
  }),
  // ── ONE ON ONE's end (one-end.ts) ── their notes are exact: they are played beside each other
  /** A ball counted: a hard mallet on a short bar, C. Played quicker for the higher ones. */
  oneBall: whole(0.26, (o, r) => {
    slap(o, r, 0, 5, near(r, 2600, 0.1), 0.5);
    ring(o, 0, 523.3, 0.17, 0.8, 0.001);
    ring(o, 0, 1046.5, 0.12, 0.42, 0.001);
    ring(o, 0, 523.3 * 3.93, 0.05, near(r, 0.24, 0.2), 0.0008);
    ring(o, 0, near(r, 330, 0.04), 0.035, 0.4, 0.001, 0.2);
  }),
  /** On top of it when it was the most a ball can be: it rings on. */
  oneGold: whole(0.62, (o, r) => {
    for (const [f, gone, a] of [
      [1569.9, 0.55, 0.5],
      [2093, 0.5, 0.45],
      [3139.6, 0.3, 0.22],
      [4186, 0.18, 0.1],
    ] as const)
      ring(o, near(r, 0.012, 0.5), f, gone, a, 0.002);
  }),
  /** One that was nothing: a finger on a table. */
  oneNone: whole(0.1, (o, r) => {
    ring(o, 0.001, near(r, 285, 0.03), 0.045, 0.7, 0.004, 0.15);
    slap(o, r, 0.001, 9, 700, 0.18);
  }),
  /** The whole number stands: one hit, low, no edge to it (the fourth ball has that). */
  oneTotal: whole(0.24, (o, r) => {
    blow(o, r, 0.001, 131, 0.18, 0.8);
    slap(o, r, 0.001, 14, 620, 0.4);
  }),
  /** Hit hard, the board in its frame goes on shaking for a moment: a bolt with some play, as often as it swings in the picture (off-board.ts), less each time. */
  shiver: whole(0.5, (o, r) => {
    for (let i = 0, t = 0.078; i < 5; i++, t += near(r, 0.0785, 0.05)) {
      const a = 0.62 ** i;
      board(o, r, t, a * 0.7);
      for (const f of [1093, 1618] as const) ring(o, t, near(r, f, 0.02), 0.07, 0.2 * a, 0.001);
      slap(o, r, t, 6, near(r, 2500, 0.15), 0.6 * a);
    }
  }),
  /** A drive run into a man who is there: chest on chest, dull and short, and the air out of one of them. */
  chest: whole(0.24, (o, r) => {
    for (const [f, gone, a] of [
      [196, 0.07, 0.7],
      [298, 0.06, 0.85],
      [452, 0.04, 0.45],
    ] as const)
      ring(o, 0.001, near(r, f, 0.09), gone, near(r, a, 0.2), 0.004, 0.08);
    slap(o, r, 0.001, 16, near(r, 850, 0.12), 0.45);
    rush(o, r, 0.012, near(r, 0.12, 0.15), 1300, 700, 0.8, 0.16, 0.12, 2);
  }),
  // ── the run after a catch ──
  /** Held off: the heel of a hand into the front of his pads, and it stays there. */
  stiff: whole(0.2, (o, r) => {
    pads(o, r, 0.001, 0.3, 0.8);
    slap(o, r, 0.001, 13, near(r, 1150, 0.1), 0.6);
    ring(o, 0.001, near(r, 268, 0.06), 0.06, 0.5, 0.002, 0.1);
  }),
  /** Brought down, and the other one with him: the man, the one on top of him, and what is left of their run. */
  downGrass: whole(0.62, (o, r) => {
    body(o, r, 0.002);
    const two = near(r, 0.085, 0.2);
    body(o, r, two, 0.6);
    pads(o, r, two, 0.3, 0.35);
    grass(o, r, 0.02, near(r, 0.42, 0.15), 0.34);
  }),
  downStone: whole(0.56, (o, r) => {
    body(o, r, 0.002);
    pads(o, r, 0.004, 0.35, 0.4);
    const two = near(r, 0.085, 0.2);
    body(o, r, two, 0.6);
    pads(o, r, two, 0.3, 0.3);
    rush(o, r, 0.03, near(r, 0.32, 0.15), 2700, 1600, 0.7, 0.22, 0.1, 1.6);
  }),
  /** He left him standing, and they all draw a breath: in, not out, and nobody says anything. */
  breath: whole(0.62, (o, r) => {
    for (let i = 0; i < 7; i++) {
      const own = between(r, 0.8, 1.3);
      const [at, T] = [r() * 0.09, between(r, 0.3, 0.44)];
      const amp = between(r, 0.3, 0.7);
      rush(o, r, at, T, 620 * own, 1050 * own, 2.2, amp, 0.72, 1.6);
      rush(o, r, at, T, 1700 * own, 2500 * own, 2.4, amp * 0.55, 0.78, 1.6);
    }
  }),
  /** A new best: it slams in, the chord the balls were climbing to stands, and two rings go out. */
  oneBest: whole(0.95, (o, r) => {
    thump(o, r, 131, 0.24, 1.9);
    for (const [f, gone, a] of [
      [523.3, 0.6, 0.3],
      [784, 0.62, 0.26],
      [1046.5, 0.7, 0.3],
      [1318.5, 0.55, 0.16],
      [2093, 0.4, 0.12],
    ] as const)
      ring(o, 0.004, f, gone, a, 0.002);
    for (const t of [0.03, 0.12]) rush(o, r, t, 0.5, 700, 2600, 1.1, 0.035, 0.22, 2);
  }),
  /** On his feet, into two hands: palms and leather, the second hand a hair behind the first. Short and dry. */
  catchTwo: whole(0.16, (o, r) => {
    const two = between(r, 0.009, 0.022);
    for (const [t, a] of [
      [0.001, 1],
      [two, between(r, 0.5, 0.8)],
    ] as const) {
      ring(o, t, near(r, 305, 0.08), 0.045, 0.6 * a, 0.0016);
      ring(o, t, near(r, 610, 0.07), 0.032, 0.36 * a, 0.0014);
      slap(o, r, t, 11, near(r, 1500, 0.12), 0.6 * a);
    }
  }),
  /** One hand: a single flat smack, higher and thinner, and the fingers closing on it. */
  catchOne: whole(0.2, (o, r) => {
    slap(o, r, 0.001, 8, near(r, 2300, 0.1), 0.9);
    ring(o, 0.001, near(r, 430, 0.07), 0.04, 0.5, 0.001);
    ring(o, 0.001, near(r, 905, 0.07), 0.028, 0.34, 0.001);
    rush(o, r, between(r, 0.03, 0.05), near(r, 0.08, 0.2), 1700, 1150, 2, 0.09, 0.35, 1.6);
  }),
  /**
   * The ball coming, its last half second: air over leather. It swells for the first half of it and is fullest `RUSH.top` seconds in,
   * the moment to jump; from there it dies away into the hands, so that the catch has the silence to itself.
   */
  ballIn: whole(0.52, (o, r) => {
    const [N, top] = [Math.round(RUSH.len * RATE), RUSH.top / RUSH.len];
    const [low, high] = [new Band(500, 0.9), new Band(1200, 1.3)];
    const [f, turn] = [near(r, 1, 0.08), near(r, 13, 0.1)];
    for (let i = 0; i < N; i++) {
      const u = i / N;
      const k = Math.min(1, u / top);
      if (!(i & 15)) (low.set((430 + 420 * k) * f, 0.9), high.set((900 + 1000 * k) * f, 1.3));
      const e = u < top ? k * k * (3 - 2 * k) : Math.pow(1 - (u - top) / (1 - top), 1.6);
      // (It turns in the air: a flutter, no tone.)
      const spin = 0.84 + 0.16 * Math.sin((2 * Math.PI * turn * i) / RATE);
      const x = r() * 2 - 1;
      o[i]! += (low.run(x) + high.run(x) * 0.7) * e * spin;
    }
  }),
  /** Down on his feet after a jump: one foot, then the other, the ground giving under them. */
  landGrass: whole(0.24, (o, r) => {
    const two = between(r, 0.02, 0.05);
    for (const [t, a] of [
      [0.001, 1],
      [two, between(r, 0.55, 0.85)],
    ] as const) {
      ring(o, t, near(r, 290, 0.1), 0.05, 0.75 * a, 0.004, 0.1);
      ring(o, t, near(r, 425, 0.1), 0.035, 0.5 * a, 0.004, 0.1);
      grass(o, r, t, near(r, 0.1, 0.2), 0.34 * a);
    }
  }),
  landStone: whole(0.2, (o, r) => {
    const two = between(r, 0.02, 0.05);
    for (const [t, a] of [
      [0.001, 1],
      [two, between(r, 0.55, 0.85)],
    ] as const) {
      ring(o, t, near(r, 245, 0.1), 0.045, 0.7 * a, 0.0025);
      ring(o, t, near(r, 405, 0.1), 0.032, 0.45 * a, 0.0025);
      slap(o, r, t, 12, near(r, 1200, 0.15), 0.32 * a);
    }
  }),
  /** Getting up: hands into the ground, cloth and pads moving, then a foot under him. */
  getUpGrass: whole(0.4, (o, r) => {
    grass(o, r, 0.002, near(r, 0.2, 0.15), 0.4);
    rush(o, r, 0.06, 0.16, 800, 1300, 0.9, 0.2, 0.4, 1.6);
    const foot = near(r, 0.24, 0.1);
    ring(o, foot, near(r, 235, 0.1), 0.045, 0.5, 0.005);
    grass(o, r, foot, 0.09, 0.34);
  }),
  getUpStone: whole(0.38, (o, r) => {
    rush(o, r, 0.002, near(r, 0.17, 0.15), 2300, 1700, 0.8, 0.36, 0.25, 1.7);
    rush(o, r, 0.06, 0.15, 850, 1300, 0.9, 0.2, 0.4, 1.6);
    const foot = near(r, 0.23, 0.1);
    ring(o, foot, near(r, 250, 0.1), 0.04, 0.55, 0.003);
    slap(o, r, foot, 12, near(r, 1150, 0.15), 0.3);
  }),
  /** Off one hand, then the other: soft pats that don't agree. */
  bobble: whole(0.42, (o, r) => {
    for (let i = 0, t = 0.001; i < 3; i++, t += between(r, 0.075, 0.13)) {
      const a = [0.8, 0.6, 0.42][i]!;
      ring(o, t, near(r, 330, 0.12), 0.035, 0.6 * a, 0.0025);
      ring(o, t, near(r, 590, 0.12), 0.025, 0.3 * a, 0.0025);
      slap(o, r, t, 10, near(r, 1050, 0.2), 0.45 * a);
    }
  }),
  /** A flat hand through a hard ball: a slap, and the hollow "pock" of it. */
  swatAway: whole(0.16, (o, r) => {
    slap(o, r, 0.001, 9, near(r, 2000, 0.1), 0.9);
    ring(o, 0.001, near(r, 455, 0.05), 0.05, 0.7, 0.0012, 0.12);
    ring(o, 0.001, near(r, 890, 0.05), 0.032, 0.36, 0.0012);
  }),
  /** Both feet pushing off: the ground gives, then a little of it flies. */
  upGrass: whole(0.24, (o, r) => {
    ring(o, 0.001, near(r, 262, 0.08), 0.05, 0.7, 0.005);
    ring(o, 0.001, near(r, 395, 0.08), 0.035, 0.4, 0.005);
    rush(o, r, 0.004, near(r, 0.13, 0.15), 1100, 2300, 0.7, 0.42, 0.25, 2);
  }),
  upStone: whole(0.2, (o, r) => {
    ring(o, 0.001, near(r, 285, 0.08), 0.045, 0.7, 0.003);
    ring(o, 0.001, near(r, 455, 0.08), 0.03, 0.45, 0.003);
    rush(o, r, 0.002, near(r, 0.07, 0.2), 2100, 3300, 1.1, 0.32, 0.2, 1.8);
  }),
  /** A dive: chest first, then he slides. */
  slideGrass: whole(0.62, (o, r) => {
    body(o, r, 0.002, 0.9);
    pads(o, r, 0.006, 0.1, 0.35);
    grass(o, r, 0.03, near(r, 0.5, 0.12), 0.42);
  }),
  slideStone: whole(0.56, (o, r) => {
    body(o, r, 0.002, 0.8);
    pads(o, r, 0.004, 0.5, 0.55);
    rush(o, r, 0.03, near(r, 0.42, 0.12), 2900, 1700, 0.8, 0.34, 0.08, 1.5);
    for (let i = 0; i < 5; i++) pads(o, r, between(r, 0.06, 0.32), 0.2, 0.12);
  }),
  /** Two men into each other in the air: chest to chest, no ground under it. */
  bump: whole(0.2, (o, r) => {
    for (const [f, gone, a] of [
      [205, 0.06, 0.6],
      [310, 0.06, 0.9],
      [468, 0.04, 0.5],
    ] as const)
      ring(o, 0.001, near(r, f, 0.09), gone, near(r, a, 0.2), 0.004, 0.08);
    pads(o, r, 0.004, 0.2, 0.5);
    rush(o, r, 0.001, 0.05, 900, 600, 0.6, 0.25, 0.1, 2.4);
  }),
  leather: whole(0.14, (o, r) => {
    ring(o, 0.001, near(r, 290, 0.08), 0.04, 0.6, 0.0015);
    ring(o, 0.001, near(r, 620, 0.06), 0.03, 0.35, 0.0015);
    slap(o, r, 0.001, 12, near(r, 1700, 0.12), 0.8);
  }),
  ballTurf: whole(
    0.2,
    (o, r) => (
      ring(o, 0.001, near(r, 255, 0.08), 0.06, 0.8, 0.003),
      ring(o, 0.001, near(r, 520, 0.08), 0.04, 0.4, 0.003),
      grass(o, r, 0.002, 0.08, 0.25)
    ),
  ),
  kick: whole(
    0.25,
    (o, r) => (
      ring(o, 0.001, near(r, 235, 0.04), 0.08, 0.6, 0.002, 0.25),
      ring(o, 0.001, near(r, 455, 0.05), 0.07, 0.85, 0.002, 0.15),
      ring(o, 0.001, near(r, 800, 0.05), 0.04, 0.4),
      slap(o, r, 0.001, 12, 1500, 0.55)
    ),
  ),
  /** A referee's whistle with a pea in it: one tone chopped by the pea going round, and a lot of breath. Short. */
  whistle: whole(0.42, (o, r) => {
    const T = near(r, 0.26, 0.12);
    const N = Math.round(T * RATE);
    const f = near(r, 2780, 0.02);
    const pea = near(r, 37, 0.1);
    const air = new Band(f, 2.2);
    let ph = 0;
    for (let i = 0; i < N; i++) {
      const t = i / RATE;
      const u = i / N;
      const turn = 0.5 + 0.5 * Math.sin(2 * Math.PI * pea * t * (0.85 + 0.3 * u));
      // (It starts under the note and drops off it: a breath, not a switch.)
      ph +=
        (f *
          (1 - 0.05 * Math.exp(-t / 0.012) - 0.03 * Math.max(0, (u - 0.8) / 0.2)) *
          (1 + 0.012 * turn)) /
        RATE;
      const e = Math.min(1, t / 0.02) * Math.min(1, (1 - u) / 0.25);
      const p = 2 * Math.PI * ph;
      o[i]! +=
        ((Math.sin(p) + 0.12 * Math.sin(2 * p)) * (0.35 + 0.65 * turn) * 0.6 +
          air.run(r() * 2 - 1) * 1.5) *
        e;
    }
  }),
  // ── people ──
  handclap: whole(0.05, (o, r) => clap(o, r, 0.001, 1)),
  cheer: crowd({
    T: 1.7,
    people: 26,
    over: 0.3,
    hold: [0.6, 1.3],
    line: [205, 270, 215],
    mouth: [
      ["ah", "ah"],
      ["eh", "ah"],
      ["oh", "oh"],
    ],
    hands: 26,
  }),
  roar: crowd({
    T: 3,
    people: 44,
    over: 0.5,
    hold: [1.1, 2.4],
    line: [220, 320, 235],
    mouth: [
      ["ah", "ah"],
      ["eh", "ah"],
      ["ah", "oh"],
    ],
    hands: 34,
  }),
  groan: crowd({
    T: 1.4,
    people: 24,
    over: 0.2,
    hold: [0.7, 1.1],
    line: [190, 175, 118],
    mouth: [
      ["ah", "oh"],
      ["oh", "oo"],
    ],
  }),
  ooh: crowd({
    T: 1.5,
    people: 26,
    over: 0.22,
    hold: [0.7, 1.2],
    line: [165, 225, 150],
    mouth: [
      ["oo", "oh"],
      ["oh", "oo"],
    ],
  }),
  /** The few at a street court's fence. */
  fence: crowd({
    T: 1.5,
    people: 7,
    over: 0.3,
    hold: [0.4, 1],
    line: [200, 290, 210],
    mouth: [
      ["ah", "ah"],
      ["oh", "oh"],
      ["eh", "ah"],
    ],
    hands: 5,
  }),
  /** The lot goes up: a touchdown in front of the few who are there. */
  // ── the five things the street's people answer by name (Lot and Cage) ──
  /** A sack: they feel it with him. A deep "ohhh" that drops away, and somebody's hand comes down on the fence. */
  sackOhh: function* (r) {
    const o = yield* crowd({
      T: 1.5,
      people: 11,
      over: 0.12,
      hold: [0.6, 1.2],
      line: [230, 175, 118],
      mouth: [
        ["oh", "oo"],
        ["oh", "oh"],
      ],
    })(r);
    onFence(o, r, 0.05, 0.5);
    return o;
  },
  /** A deep ball come down in his hands: they rise with it, "ohh" turning into "yeah", higher and higher. */
  bombWhoa: function* (r) {
    const o = yield* crowd({
      T: 2.2,
      people: 13,
      over: 0.45,
      hold: [0.8, 1.6],
      line: [170, 290, 310],
      mouth: [
        ["oh", "ah"],
        ["oo", "ah"],
        ["eh", "ah"],
      ],
      hands: 6,
    })(r);
    return o;
  },
  /** A block: quick and sharp, "AH!", over at once, and the fence rattles. */
  blockNo: function* (r) {
    const o = yield* crowd({
      T: 0.95,
      people: 10,
      over: 0.07,
      hold: [0.3, 0.6],
      line: [300, 330, 215],
      mouth: [
        ["ah", "oh"],
        ["eh", "ah"],
      ],
    })(r);
    onFence(o, r, 0.02, 0.8);
    return o;
  },
  /** Ankles: a long "oooo" that goes up and comes down on him, and two of them can't leave it at that. */
  anklesOoh: function* (r) {
    const o = yield* crowd({
      T: 2,
      people: 10,
      over: 0.2,
      hold: [0.9, 1.5],
      line: [185, 305, 160],
      mouth: [
        ["oo", "oo"],
        ["oo", "oh"],
      ],
    })(r);
    for (let k = 0; k < 2; k++) shout(o, r, between(r, 0.55, 0.95), Math.floor(r() * 4), 0.45);
    return o;
  },
  /** A dunk on somebody: everybody at once, long, and they shake the whole fence. */
  posterRoar: function* (r) {
    const o = yield* crowd({
      T: 2.8,
      people: 16,
      over: 0.16,
      hold: [1.2, 2.3],
      line: [240, 350, 230],
      mouth: [
        ["ah", "ah"],
        ["oh", "ah"],
        ["eh", "ah"],
      ],
      hands: 7,
    })(r);
    for (let k = 0; k < 5; k++) onFence(o, r, 0.08 + k * 0.17 + r() * 0.06, between(r, 0.3, 0.55));
    return o;
  },
  fenceRoar: crowd({
    T: 2.4,
    people: 14,
    over: 0.3,
    hold: [0.9, 2],
    line: [215, 325, 235],
    mouth: [
      ["ah", "ah"],
      ["eh", "ah"],
      ["ah", "oh"],
    ],
    hands: 9,
  }),
  /** Somebody has been taken over the top of: "ohhh", and it goes on, and some of them can't believe it. */
  ohh: crowd({
    T: 2.5,
    people: 40,
    over: 0.28,
    hold: [1.2, 2.2],
    line: [170, 265, 175],
    mouth: [
      ["oh", "oh"],
      ["oh", "ah"],
      ["oo", "oh"],
    ],
  }),
  fenceOhh: crowd({
    T: 2,
    people: 9,
    over: 0.25,
    hold: [0.8, 1.7],
    line: [170, 285, 180],
    mouth: [
      ["oh", "oh"],
      ["oh", "ah"],
      ["oo", "oh"],
    ],
    hands: 2,
  }),
  fenceOoh: crowd({
    T: 1.4,
    people: 8,
    over: 0.2,
    hold: [0.6, 1.1],
    line: [165, 235, 150],
    mouth: [
      ["oo", "oh"],
      ["oh", "oo"],
    ],
  }),
  murmur: murmur(4.5, 18),
} satisfies Record<string, Maker>;
export type SoundId = keyof typeof MAKERS;
/** Different takes of each. */
export const TAKES: Record<SoundId, number> = {
  snapIn: 4,
  gold: 4,
  chest: 4,
  hike: 5,
  throwHard: 4,
  throwSoft: 4,
  toss: 4,
  shiver: 3,
  contest: 4,
  out: 3,
  live: 4,
  stiff: 3,
  downGrass: 3,
  downStone: 3,
  breath: 3,
  oneBall: 3,
  oneGold: 3,
  oneNone: 3,
  oneTotal: 3,
  oneBest: 3,
  plantGrass: 4,
  plantStone: 4,
  stride: 5,
  strideStone: 5,
  thump: 3,
  lungeGrass: 3,
  lungeStone: 3,
  slipGrass: 3,
  slipStone: 3,
  thumpBest: 3,
  bodies: 3,
  miss: 3,
  fenceRoar: 3,
  catchTwo: 4,
  catchOne: 4,
  ballIn: 4,
  landGrass: 4,
  landStone: 4,
  getUpGrass: 3,
  getUpStone: 3,
  bobble: 3,
  swatAway: 3,
  upGrass: 3,
  upStone: 3,
  slideGrass: 3,
  slideStone: 3,
  bump: 3,
  ohh: 3,
  fenceOhh: 3,
  woodHard: 5,
  woodSoft: 5,
  stoneHard: 5,
  stoneSoft: 5,
  woodCross: 3,
  stoneCross: 3,
  hands: 4,
  taken: 3,
  netPerfect: 3,
  chainPerfect: 3,
  rolls: 3,
  jam: 3,
  shout: 6,
  fenceHand: 3,
  fenceAww: 3,
  gamePoint: 3,
  gate: 3,
  fenceRise: 4,
  fenceHands: 3,
  wild: 3,
  pickedOff: 3,
  swish: 3,
  rimNet: 3,
  rim: 4,
  chainNet: 3,
  chainFence: 3,
  glass: 2,
  dunk: 3,
  squeak: 6,
  shoe: 5,
  fallWood: 2,
  fallStreet: 3,
  horn: 1,
  tap: 2,
  padsSoft: 4,
  pads: 5,
  padsHard: 4,
  line: 3,
  turf: 4,
  fallStone: 3,
  scuff: 4,
  cleat: 5,
  leather: 3,
  ballTurf: 3,
  kick: 2,
  whistle: 3,
  handclap: 3,
  cheer: 3,
  roar: 3,
  groan: 2,
  ooh: 2,
  fence: 3,
  fenceOoh: 2,
  murmur: 1,
  sackOhh: 4,
  bombWhoa: 4,
  blockNo: 4,
  anklesOoh: 4,
  posterRoar: 4,
};

/** Brought to one height, so that a volume means the same for every sound: its loudest is `PEAK`. */
export const PEAK = 0.9;
export function level(o: Float32Array): Float32Array {
  let top = 0;
  for (const v of o) top = Math.max(top, Math.abs(v));
  if (top > 0) for (let i = 0; i < o.length; i++) o[i]! *= PEAK / top;
  return o;
}

/** A small repeatable random: the same take is the same sound every time it is made. */
export function dice(seed: number): Rand {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** One take, a bit at a time (it finishes with the sound). */
export function* making(id: SoundId, take: number): Making {
  let h = 7;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return level(yield* MAKERS[id](dice(h + take * 7919)));
}
/** One take, all at once. */
export function make(id: SoundId, take = 0): Float32Array {
  const g = making(id, take);
  for (;;) {
    const s = g.next();
    if (s.done) return s.value;
  }
}
