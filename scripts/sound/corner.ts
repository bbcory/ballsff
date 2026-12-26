/**
 * The City's first corner, to listen to: one minute by day, one by night, as files. A try, nothing in the app reads it.
 *   bun scripts/sound/corner.ts <folder> [day|night] [one layer only]
 * Nothing goes round in a loop: every wave, gull, word and dribble is one thing that happens once, somewhere (left or right, near or far).
 * Far = duller and quieter, and a little of it comes back off the house fronts. All of it is made here and in audio/bodies.ts.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { Band, dice, make, RATE, ring, rush, slap, TAKES, voice, type Rand, type SoundId } from "../../src/components/rebuild/gameday/audio/bodies";

const [out = ".", which, only] = process.argv.slice(2);
const T = 60;
interface At {
  pan: number;
  vol: number;
  /** 0 beside you, 1 at the end of the town. */
  far?: number;
  rate?: number;
}
class Street {
  readonly l = new Float32Array(T * RATE);
  readonly r = new Float32Array(T * RATE);
  readonly log: string[] = [];
  constructor(readonly name: string) {}
  /** Puts a sound down at `t` seconds. `pan` may move while it goes on. */
  put(x: Float32Array, t: number, a: At, to = a.pan) {
    const far = a.far ?? 0, rate = a.rate ?? 1, n0 = Math.round(t * RATE), N = Math.floor(x.length / rate) - 1;
    const k = 1 - Math.exp((-2 * Math.PI * (700 + 9000 * (1 - far) ** 2)) / RATE);
    // (Two walls: one across the street, one farther on.)
    const back = [[0.047 + far * 0.03, 0.16], [0.121 + far * 0.05, 0.1]] as const;
    let y = 0;
    for (let i = 0; i < N; i++) {
      const p = i * rate, j = Math.floor(p);
      y += (x[j]! + (x[j + 1]! - x[j]!) * (p - j) - y) * k;
      const pan = a.pan + ((to - a.pan) * i) / N, [gl, gr] = [Math.cos(((pan + 1) * Math.PI) / 4), Math.sin(((pan + 1) * Math.PI) / 4)];
      const n = n0 + i, v = y * a.vol;
      if (n >= 0 && n < this.l.length) (this.l[n]! += v * gl), (this.r[n]! += v * gr);
      for (const [d, g] of back) {
        const m = n + Math.round(d * RATE);
        if (m >= 0 && m < this.l.length) (this.l[m]! += v * g * gr), (this.r[m]! += v * g * gl);
      }
    }
  }
  say(t: number, what: string) {
    this.log.push(`${t.toFixed(1)} ${what}`);
  }
}
const between = (r: Rand, a: number, b: number) => a + (b - a) * r();
const blank = (s: number) => new Float32Array(Math.round(s * RATE));
const any = (r: Rand, id: SoundId) => make(id, Math.floor(r() * TAKES[id]));

/** The sea at the foot of the street: each wave comes up low, turns over, and runs back hissing over the sand. */
function sea(s: Street, r: Rand, big: number, every: readonly [number, number]) {
  for (let t = -4; t < T; t += between(r, ...every)) {
    const size = between(r, 0.55, 1), up = between(r, 2, 3.2), wash = between(r, 3.2, 4.8), o = blank(up + wash);
    const [low, mid, high] = [new Band(260, 0.7), new Band(800, 0.6), new Band(3200, 0.6)];
    let slow = 0;
    for (let i = 0; i < o.length; i++) {
      const at = i / RATE - up, x = r() * 2 - 1;
      // (Water is lumpy: its loudness wanders by itself.)
      if (!(i & 255)) slow += (r() - 0.5 - slow) * 0.12;
      const swell = at < 0 ? ((at + up) / up) ** 2.4 : Math.exp(-at / 0.9);
      // (It turns over along its length, not all at once: a second and a half from one end to the other.)
      const turn = at < -0.9 ? 0 : at < 0.6 ? Math.sin((((at + 0.9) / 1.5) * Math.PI) / 2) ** 3 : Math.exp(-(at - 0.6) / 0.9);
      const hiss = at < 0 ? 0 : Math.sin((Math.min(1, at / 1.3) * Math.PI) / 2) ** 2 * Math.exp(-at / (wash * 0.38)) * Math.min(1, (wash - at) / 0.9);
      if (!(i & 63)) high.set(4200 - 1700 * Math.min(1, Math.max(0, at) / wash), 0.6);
      o[i] = (low.run(x) * swell * 1.5 + mid.run(x) * turn * 1.3 + high.run(x) * hiss * 0.42) * (1 + slow * 1.6);
    }
    const from = between(r, -0.8, 0.1);
    s.put(o, t, { pan: from, vol: big * size, far: 0.35 }, from + between(r, 0.2, 0.7));
    if (t + up > 0) s.say(t + up, "wave");
  }
}
/** One gull: a few cries, the first drawn out, then shorter and lower. A throat, so rough and full of overtones. */
function gull(s: Street, r: Rand, t: number, a: At, cries: number) {
  s.say(t, `gull x${cries}`);
  const own = between(r, 0.88, 1.12);
  for (let c = 0; c < cries; c++) {
    const long = c === 0 && cries > 2 ? between(r, 0.5, 0.75) : between(r, 0.2, 0.32), o = blank(long), top = between(r, 1180, 1330) * own * (1 - c * 0.018);
    const [m1, m2] = [new Band(1500 * own, 2.2), new Band(2900 * own, 2.6)], rough = between(r, 55, 75);
    let ph = 0;
    for (let i = 0; i < o.length; i++) {
      const u = i / o.length, f = top * (u < 0.22 ? 0.66 + 0.34 * Math.sin((u / 0.22) * (Math.PI / 2)) : 1 - 0.36 * ((u - 0.22) / 0.78) ** 1.4);
      ph += f / RATE;
      ph -= Math.floor(ph);
      const buzz = (ph < 0.32 ? ph / 0.32 : (1 - ph) / 0.68) * 2 - 1, e = Math.min(1, u / 0.1) * Math.min(1, (1 - u) / 0.4), x = (buzz + (r() - 0.5) * 0.25) * (1 - 0.3 * (0.5 + 0.5 * Math.sin((2 * Math.PI * rough * i) / RATE)));
      o[i] = (m1.run(x) + m2.run(x) * 0.7 + buzz * 0.12) * e;
    }
    s.put(o, t, { ...a, vol: a.vol * (1 - c * 0.07) });
    t += long + between(r, 0.07, 0.16);
  }
}
type Mouth = "ah" | "oh" | "oo" | "eh";
const M: Mouth[] = ["ah", "oh", "oo", "eh"];
/** Somebody says something: syllables with a tune to them, a phrase that falls at its end (or goes up: he asks). No word of it is a word. */
function phrase(r: Rand, base: number, many: number, asks: boolean): Float32Array {
  const o = blank(many * 0.24 + 0.5);
  let t = 0.01;
  for (let k = 0; k < many; k++) {
    const u = k / Math.max(1, many - 1), d = between(r, 0.1, 0.2) * (k === many - 1 ? 1.5 : 1), f = base * (1.12 - 0.22 * u + (asks && u > 0.75 ? 0.35 : 0)) * between(r, 0.92, 1.1);
    // (Now and then a consonant: a small breath before it.)
    if (r() < 0.55) rush(o, r, t, 0.035, between(r, 2600, 4200), 2400, 0.9, 0.12, 0.3, 1.5);
    voice(o, r, t + 0.02, d * 1.15, [f, f * between(r, 1, 1.1), f * 0.94], M[Math.floor(r() * 4)]!, M[Math.floor(r() * 4)]!, between(r, 0.65, 1));
    t += d + (r() < 0.12 ? 0.12 : 0.015);
  }
  return o;
}
function laugh(r: Rand, base: number): Float32Array {
  const o = blank(1.6);
  let t = 0.01;
  for (let k = 0, n = 4 + Math.floor(r() * 4); k < n; k++, t += between(r, 0.14, 0.18)) {
    const f = base * (1.5 - 0.08 * k);
    rush(o, r, t, 0.05, 1700, 1300, 0.8, 0.14 * (1 - k / 10), 0.3, 1.5);
    voice(o, r, t + 0.025, 0.11, [f, f * 1.05, f * 0.9], "ah", "ah", 1 - k * 0.09);
  }
  return o;
}
/** Two people in a talk: they take turns, leave gaps, one laughs now and then. */
function talk(s: Street, r: Rand, from: number, to: number, bases: readonly [number, number], a: At, laughs = 0.16) {
  s.say(from, `talk until ${to.toFixed(0)}`);
  let who = 0;
  for (let t = from; t < to; ) {
    const x = r() < laughs ? laugh(r, bases[who]!) : phrase(r, bases[who]!, 2 + Math.floor(r() * 8), r() < 0.25);
    // (A voice as it is made is a good deal quieter than a struck thing.)
    s.put(x, t, { ...a, vol: a.vol * 3.4, pan: a.pan + (who ? 0.09 : -0.09) });
    t += x.length / RATE + between(r, -0.35, 0.9);
    if (r() < 0.75) who = 1 - who;
  }
}
/** The grill at the stand: fat spitting on iron, louder where something is turned over. `turns` = when. */
function grill(s: Street, r: Rand, a: At, turns: readonly number[]) {
  const o = blank(T), air = new Band(5200, 0.7);
  let wander = 0.5;
  for (let i = 0; i < o.length; i++) {
    const t = i / RATE;
    if (!(i & 511)) wander += (r() - wander) * 0.05;
    const hot = turns.reduce((v, x) => (t > x ? v + Math.exp(-(t - x) / 1.7) * Math.min(1, (t - x) / 0.06) : v), 0);
    o[i]! += air.run(r() * 2 - 1) * (0.05 + 0.3 * hot) * (0.5 + wander);
    // (The spitting itself: grains, each its own height.)
    if (r() < (26 + 230 * hot) / RATE) slap(o, r, t, between(r, 1.5, 5), between(r, 2200, 7500), between(r, 0.1, 0.6) * (0.5 + Math.min(1, hot) * 0.5), 1.6);
  }
  s.put(o, 0, a);
  for (const t of turns) {
    // The iron under it: a scrape and a tap.
    const x = blank(0.5);
    rush(x, r, 0.01, 0.16, 2600, 3900, 1.6, 0.3, 0.3, 1.4);
    for (const at of [0.2, 0.3 + r() * 0.05]) for (const f of [1870, 3120, 4650]) ring(x, at, f * between(r, 0.98, 1.02), 0.09, 0.22, 0.0006);
    s.put(x, t - 0.24, { ...a, vol: a.vol * 0.8 });
    s.say(t, "turned over");
  }
}
/** A ball on blacktop behind the fence: he dribbles, goes, shoots; the rim or the chain; it bounces away and somebody gets it. */
function court(s: Street, r: Rand, a: At, o: { from: number; pace: number; others: boolean; rest: readonly [number, number] }) {
  const p = (id: SoundId, t: number, v: number, pan = 0) => s.put(any(r, id), t, { ...a, vol: a.vol * v, pan: a.pan + pan, rate: between(r, 0.96, 1.04) });
  for (let t = o.from; t < T - 3; ) {
    const at = between(r, -0.15, 0.1), n = 3 + Math.floor(r() * 6);
    s.say(t, `${n} dribbles`);
    for (let k = 0; k < n; k++) {
      p(k > n - 3 ? "stoneHard" : "stoneSoft", t, k > n - 3 ? 0.95 : 0.7, at + k * 0.02);
      if (o.others && r() < 0.3) p("shoe", t + between(r, 0.1, 0.3), 0.3, at + between(r, -0.1, 0.1));
      t += (k > n - 3 ? 0.78 : 1) * o.pace * between(r, 0.92, 1.08);
    }
    t += between(r, 0.95, 1.2);
    const in_ = r() < 0.55;
    if (in_) p("chainNet", t, 0.85, 0.15);
    else p("rim", t, 0.8, 0.15), r() < 0.35 && p("chainFence", t + 0.7, 0.6, 0.22);
    s.say(t, in_ ? "chain net" : "rim");
    if (in_ && o.others && r() < 0.6) s.put(any(r, "fence"), t + 0.25, { ...a, vol: a.vol * 0.45 });
    // It comes down and goes on bouncing until he has it.
    let h = 0.55, b = t + (in_ ? 0.42 : 0.75);
    for (let k = 0; k < 2 + Math.floor(r() * 3); k++, b += h, h *= 0.76) p("stoneSoft", b, 0.75 * 0.8 ** k, 0.15 - k * 0.05);
    p("hands", b, 0.4);
    t = b + between(r, ...o.rest);
  }
}
/** The tram on the far ring: rails first, then its motor, two strokes of its bell, and it is gone round the bend. */
function tram(s: Street, r: Rand, t: number, vol: number, way: 1 | -1) {
  s.say(t, "tram, bell a little later");
  const L = 17, o = blank(L), [low, rail] = [new Band(210, 0.8), new Band(1900, 2.5)];
  let ph = 0, grit = 0;
  for (let i = 0; i < o.length; i++) {
    if (!(i & 127)) grit += (r() - 0.5 - grit) * 0.3;
    const at = i / RATE, near = 1 / (1 + ((at - 8.5) / 3) ** 2), e = near * Math.min(1, at / 2) * Math.min(1, (L - at) / 3), x = r() * 2 - 1;
    // (It pulls away: the motor's note climbs, holds, and falls as it rolls.)
    const f = at < 7 ? 170 + 26 * at : at < 11 ? 352 : 352 - 22 * (at - 11);
    ph += (2 * Math.PI * f * (1 + grit * 0.03)) / RATE;
    o[i] = (low.run(x) * 1.6 + (Math.sin(ph) * 0.2 + Math.sin(2 * ph + 1) * 0.13 + Math.sin(3 * ph) * 0.07) * (0.7 + grit) + rail.run(x) * 0.1 * near) * e;
  }
  for (let k = 1.5; k < L - 2; k += 1.02) for (const d of [0, 0.13]) {
    const e = 1 / (1 + ((k - 8.5) / 3) ** 2);
    ring(o, k + d, between(r, 310, 335), 0.05, 0.42 * e, 0.002);
    slap(o, r, k + d, 10, 1300, 0.4 * e);
  }
  for (const k of [5.2, 5.62]) for (const [f, gone, g] of [[1046, 1.1, 0.5], [2090, 0.7, 0.26], [2840, 0.45, 0.2], [4310, 0.2, 0.1]] as const) ring(o, k, f, gone, g * 0.75, 0.001);
  s.put(o, t, { pan: -0.7 * way, vol, far: 0.62 }, 0.7 * way);
}
/** Somebody walks by. */
function walks(s: Street, r: Rand, t: number, a: At, to: number, pace: number) {
  s.say(t, "somebody walks by");
  const n = Math.round(9 / pace);
  for (let k = 0; k < n; k++) {
    const u = k / n, near = 0.35 + 0.65 * Math.sin(Math.PI * u);
    s.put(any(r, "shoe"), t + k * pace * between(r, 0.98, 1.02), { ...a, pan: a.pan + (to - a.pan) * u, vol: a.vol * near * (k % 2 ? 1 : 0.85), rate: between(r, 1.05, 1.15) });
  }
}
/** Rope on a mast, down where the boats are; the palms when a breath of wind goes through. */
function boats(s: Street, r: Rand) {
  for (let t = between(r, 2, 5); t < T; t += between(r, 6, 13)) {
    const o = blank(1.2);
    for (let k = 0, at = 0.01; k < 2 + Math.floor(r() * 3); k++, at += between(r, 0.18, 0.4)) for (const [f, g] of [[1720, 0.5], [2610, 0.4], [4020, 0.18]] as const) ring(o, at, f * between(r, 0.99, 1.01), 0.2, g * (1 - k * 0.2), 0.001);
    s.put(o, t, { pan: between(r, -0.75, -0.4), vol: 0.02, far: 0.45 });
  }
  for (let t = between(r, 3, 8); t < T; t += between(r, 9, 16)) {
    const o = blank(4), b = new Band(2400, 0.8);
    let leaf = 0;
    for (let i = 0; i < o.length; i++) {
      const u = i / o.length;
      if (!(i & 127)) leaf += (r() - leaf) * 0.25;
      o[i] = b.run(r() * 2 - 1) * Math.sin(Math.PI * u) ** 2 * leaf;
    }
    s.put(o, t, { pan: between(r, -0.4, 0.6), vol: 0.075, far: 0.15 });
    s.say(t, "wind in the palms");
  }
}
/** Crickets in the planters: each sings a while, then listens. */
function crickets(s: Street, r: Rand) {
  for (const [pan, f, every] of [[-0.55, 4150, 0.52], [0.65, 4520, 0.44]] as const)
    for (let t = between(r, 0.5, 5); t < T; t += between(r, 5, 11)) {
      const n = 6 + Math.floor(r() * 9), o = blank(n * every + 0.3);
      for (let k = 0; k < n; k++)
        for (let p = 0; p < 3; p++) {
          const n0 = Math.round((k * every + p * 0.034) * RATE), N = Math.round(0.022 * RATE);
          for (let i = 0; i < N; i++) o[n0 + i]! += Math.sin((2 * Math.PI * f * i) / RATE) * Math.sin((Math.PI * i) / N) * (0.6 + 0.2 * p) * Math.min(1, (k + 1) / 3);
        }
      s.put(o, t, { pan, vol: 0.017, far: 0.05 });
      s.say(t, "cricket");
      t += n * every;
    }
}

type Layer = [string, (s: Street, r: Rand) => void];
const DAY: Layer[] = [
  ["sea", (s, r) => (sea(s, r, 0.17, [6, 9]), sea(s, r, 0.065, [3.6, 6.4]))],
  ["boats and palms", boats],
  ["gulls", (s, r) => {
    gull(s, r, 3.4, { pan: -0.5, vol: 0.15, far: 0.35 }, 5);
    gull(s, r, 6.6, { pan: 0.35, vol: 0.05, far: 0.65 }, 3);
    gull(s, r, 21.5, { pan: -0.15, vol: 0.06, far: 0.6 }, 2);
    gull(s, r, 38.2, { pan: 0.6, vol: 0.13, far: 0.4 }, 6);
    gull(s, r, 40.4, { pan: -0.7, vol: 0.05, far: 0.65 }, 4);
    gull(s, r, 55, { pan: -0.3, vol: 0.05, far: 0.6 }, 3);
  }],
  ["voices", (s, r) => {
    talk(s, r, 1, 17, [118, 205], { pan: 0.35, vol: 0.05, far: 0.3 });
    talk(s, r, 12, 33, [132, 108], { pan: -0.35, vol: 0.038, far: 0.45 }, 0.22);
    talk(s, r, 30, 48, [215, 190], { pan: 0.55, vol: 0.045, far: 0.35 }, 0.25);
    talk(s, r, 44, 58, [122, 228], { pan: -0.1, vol: 0.05, far: 0.3 });
    // (Children by the fence.)
    for (const t of [9.5, 26, 27.4, 51]) s.put(phrase(r, 330, 2 + Math.floor(r() * 3), true), t, { pan: 0.7, vol: 0.13, far: 0.5 }), s.say(t, "a child calls");
  }],
  ["grill", (s, r) => grill(s, r, { pan: -0.42, vol: 0.085, far: 0.05 }, [7.2, 19.5, 21, 34.4, 47.8, 49.1])],
  ["court", (s, r) => court(s, r, { pan: 0.55, vol: 0.21, far: 0.42 }, { from: 0.8, pace: 0.46, others: true, rest: [0.4, 1.6] })],
  ["tram", (s, r) => tram(s, r, 14, 0.11, 1)],
  ["steps", (s, r) => (walks(s, r, 23, { pan: -0.9, vol: 0.085 }, 0.8, 0.53), walks(s, r, 40.5, { pan: 0.9, vol: 0.075 }, -0.8, 0.47))],
];
const NIGHT: Layer[] = [
  ["sea", (s, r) => (sea(s, r, 0.14, [7.5, 11]), sea(s, r, 0.05, [4.5, 8]))],
  ["crickets", crickets],
  ["voices", (s, r) => {
    talk(s, r, 5, 19, [112, 198], { pan: 0.3, vol: 0.04, far: 0.35 }, 0.12);
    talk(s, r, 35, 50, [126, 104], { pan: -0.4, vol: 0.036, far: 0.42 }, 0.28);
  }],
  ["grill", (s, r) => grill(s, r, { pan: -0.42, vol: 0.06, far: 0.08 }, [12.6, 41.3])],
  ["court", (s, r) => court(s, r, { pan: 0.55, vol: 0.2, far: 0.42 }, { from: 2.5, pace: 0.58, others: false, rest: [1.4, 4] })],
  ["tram", (s, r) => tram(s, r, 26, 0.12, -1)],
  // (The arena, streets away: a big shot, and only the low half of it gets this far.)
  ["arena", (s, r) => {
    for (const [t, v] of [[21, 0.16], [52.5, 0.12]] as const) s.put(any(r, "roar"), t, { pan: -0.15, vol: v, far: 0.93 }), s.say(t, "the arena, far off");
  }],
  ["steps", (s, r) => walks(s, r, 46, { pan: -0.9, vol: 0.09 }, 0.85, 0.56)],
];

const db = (v: number) => (10 * Math.log10(v + 1e-12)).toFixed(0);
mkdirSync(out, { recursive: true });
for (const [name, layers] of [["day", DAY], ["night", NIGHT]] as const) {
  if (which && which !== name) continue;
  const [L, R] = [new Float32Array(T * RATE), new Float32Array(T * RATE)];
  console.log(`== ${name}`);
  for (const [i, [what, build]] of layers.entries()) {
    if (only && what !== only) continue;
    const s = new Street(what);
    build(s, dice(900 + i * 37 + (name === "day" ? 0 : 500)));
    let [sum, top] = [0, 0];
    const tenth: number[] = [];
    for (let k = 0, a = 0; k < L.length; k++) {
      (L[k]! += s.l[k]!), (R[k]! += s.r[k]!);
      const e = (s.l[k]! ** 2 + s.r[k]! ** 2) / 2;
      (sum += e), (a += e), (top = Math.max(top, Math.abs(s.l[k]!), Math.abs(s.r[k]!)));
      if (k % 2400 === 2399) tenth.push(a / 2400), (a = 0);
    }
    tenth.sort((p, q) => p - q);
    console.log(`${what}: mean ${db(sum / L.length)} dB, half the time under ${db(tenth[tenth.length >> 1]!)}, loudest tenth of a second ${db(tenth.at(-1)!)}, peak ${top.toFixed(2)} | ${s.log.join(", ")}`);
  }
  const b = Buffer.alloc(44 + L.length * 4), LOUD = 2.7;
  b.write("RIFF", 0), b.writeUInt32LE(36 + L.length * 4, 4), b.write("WAVEfmt ", 8), b.writeUInt32LE(16, 16), b.writeUInt16LE(1, 20), b.writeUInt16LE(2, 22), b.writeUInt32LE(RATE, 24), b.writeUInt32LE(RATE * 4, 28), b.writeUInt16LE(4, 32), b.writeUInt16LE(16, 34), b.write("data", 36), b.writeUInt32LE(L.length * 4, 40);
  let top = 0;
  for (let k = 0; k < L.length; k++) {
    const e = Math.min(1, k / RATE, (L.length - k) / RATE / 1.5);
    for (const [c, x] of [L, R].entries()) {
      const v = Math.tanh(x[k]! * LOUD) * e;
      top = Math.max(top, Math.abs(v));
      b.writeInt16LE(Math.round(v * 32700), 44 + k * 4 + c * 2);
    }
  }
  writeFileSync(`${out}/city-corner-${name}${only ? `-${only}` : ""}.wav`, b);
  console.log(`peak ${top.toFixed(2)}`);
}
