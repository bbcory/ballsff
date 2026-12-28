/**
 * What the City's first corner sounds like, each thing by itself: a wave, a gull, somebody saying something, the grill, the tram. Made from code,
 * a little at a time (every `yield` is a place to stop and let the page draw). Nothing here knows when anything is heard (corner-plan.ts) or how (corner-sound.ts).
 */
import { RATE, type Rand } from "@/components/rebuild/gameday/audio/bodies";
import { Band, ring, rush, slap, voice } from "./corner-bits";

export type Making = Generator<void, Float32Array, void>;
const between = (r: Rand, a: number, b: number) => a + (b - a) * r();
const blank = (s: number, rate = RATE) => new Float32Array(Math.round(s * rate));
const near = (r: Rand, v: number, by: number) => v * (1 + (r() * 2 - 1) * by);
/** Samples between two breaths. */
const BREATH = 4096;

/** The end laid over the beginning, so that it goes round without a seam: `over` seconds of it are used up. */
export function seamless(o: Float32Array, over: number, rate = RATE): Float32Array {
  const n = Math.round(over * rate), out = o.slice(0, o.length - n);
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n) * (Math.PI / 2);
    out[i] = o[i]! * Math.sin(u) + o[out.length + i]! * Math.cos(u);
  }
  return out;
}
/** The whole bay, far out: no single wave in it. It lies under everything and is never quite the same loud. */
export function* surf(r: Rand): Making {
  const T = 13, o = blank(T + 2), [a, b] = [new Band(330, 0.6), new Band(1100, 0.6)];
  let slow = 0;
  for (let i = 0; i < o.length; i++) {
    if (!(i % BREATH)) yield;
    if (!(i & 1023)) slow += (r() - 0.5 - slow) * 0.1;
    const x = r() * 2 - 1;
    o[i] = (a.run(x) * 1.2 + b.run(x) * 0.35) * (1 + slow * 1.5);
  }
  return seamless(o, 2);
}
/** One wave: it comes up low, turns over along its length, and runs back hissing over the sand. `WAVE_TOP` = when it turns over, seconds in. */
export const WAVE_TOP = 2.6;
export function* wave(r: Rand): Making {
  const wash = between(r, 3.6, 4.8), o = blank(WAVE_TOP + wash), [low, mid, high] = [new Band(260, 0.7), new Band(800, 0.6), new Band(3200, 0.6)];
  let slow = 0;
  for (let i = 0; i < o.length; i++) {
    if (!(i % BREATH)) yield;
    const at = i / RATE - WAVE_TOP, x = r() * 2 - 1;
    if (!(i & 255)) slow += (r() - 0.5 - slow) * 0.12;
    if (!(i & 63)) high.set(4200 - 1700 * Math.min(1, Math.max(0, at) / wash), 0.6);
    const swell = at < 0 ? ((at + WAVE_TOP) / WAVE_TOP) ** 2.4 : Math.exp(-at / 0.9);
    const turn = at < -0.9 ? 0 : at < 0.6 ? Math.sin((((at + 0.9) / 1.5) * Math.PI) / 2) ** 3 : Math.exp(-(at - 0.6) / 0.9);
    const hiss = at < 0 ? 0 : Math.sin((Math.min(1, at / 1.3) * Math.PI) / 2) ** 2 * Math.exp(-at / (wash * 0.38)) * Math.min(1, (wash - at) / 0.9);
    o[i] = (low.run(x) * swell * 1.5 + mid.run(x) * turn * 1.3 + high.run(x) * hiss * 0.42) * (1 + slow * 1.6) * Math.min(1, i / 2400, (o.length - i) / 2400);
  }
  return o;
}
/** A gull: a long cry, then shorter ones. A throat: rough, and full of overtones. */
export function* gull(r: Rand): Making {
  const cries = 2 + Math.floor(r() * 5), own = between(r, 0.88, 1.12), o = blank(3.4);
  let t = 0.01;
  for (let c = 0; c < cries; c++) {
    yield;
    const long = c === 0 && cries > 2 ? between(r, 0.5, 0.75) : between(r, 0.2, 0.32), N = Math.round(long * RATE), n0 = Math.round(t * RATE), top = between(r, 1180, 1330) * own * (1 - c * 0.018);
    const [m1, m2] = [new Band(1500 * own, 2.2), new Band(2900 * own, 2.6)], rough = between(r, 55, 75);
    let ph = 0;
    for (let i = 0; i < N && n0 + i < o.length; i++) {
      const u = i / N, f = top * (u < 0.22 ? 0.66 + 0.34 * Math.sin((u / 0.22) * (Math.PI / 2)) : 1 - 0.36 * ((u - 0.22) / 0.78) ** 1.4);
      ph = (ph + f / RATE) % 1;
      const buzz = (ph < 0.32 ? ph / 0.32 : (1 - ph) / 0.68) * 2 - 1, e = Math.min(1, u / 0.1) * Math.min(1, (1 - u) / 0.4), x = (buzz + (r() - 0.5) * 0.25) * (1 - 0.3 * (0.5 + 0.5 * Math.sin((2 * Math.PI * rough * i) / RATE)));
      o[n0 + i]! += (m1.run(x) + m2.run(x) * 0.7 + buzz * 0.12) * e * (1 - c * 0.07);
    }
    t += long + between(r, 0.07, 0.16);
  }
  return o.slice(0, Math.min(o.length, Math.round((t + 0.05) * RATE)));
}
const MOUTHS = ["ah", "oh", "oo", "eh"] as const;
const mouth = (r: Rand) => MOUTHS[Math.floor(r() * 4)]!;
/** Somebody says something: syllables with a tune to them. No word of it is a word. */
const phraseOf = (base: number, most: number) =>
  function* (r: Rand): Making {
    const many = 2 + Math.floor(r() * most), asks = r() < 0.25, o = blank(many * 0.24 + 0.6);
    let t = 0.01;
    for (let k = 0; k < many; k++) {
      yield;
      const u = k / Math.max(1, many - 1), d = between(r, 0.1, 0.2) * (k === many - 1 ? 1.5 : 1), f = base * (1.12 - 0.22 * u + (asks && u > 0.75 ? 0.35 : 0)) * between(r, 0.92, 1.1);
      if (r() < 0.55) rush(o, r, t, 0.035, between(r, 2600, 4200), 2400, 0.9, 0.12, 0.3, 1.5);
      voice(o, r, t + 0.02, d * 1.15, [f, f * between(r, 1, 1.1), f * 0.94], mouth(r), mouth(r), between(r, 0.65, 1));
      t += d + (r() < 0.12 ? 0.12 : 0.015);
    }
    return o;
  };
export const man = phraseOf(118, 8);
export const woman = phraseOf(204, 8);
export const child = phraseOf(325, 3);
export function* laugh(r: Rand): Making {
  const o = blank(1.6), base = r() < 0.5 ? 125 : 205;
  let t = 0.01;
  for (let k = 0, n = 4 + Math.floor(r() * 4); k < n; k++, t += between(r, 0.14, 0.18)) {
    yield;
    const f = base * (1.5 - 0.08 * k);
    rush(o, r, t, 0.05, 1700, 1300, 0.8, 0.14 * (1 - k / 10), 0.3, 1.5);
    voice(o, r, t + 0.025, 0.11, [f, f * 1.05, f * 0.9], "ah", "ah", 1 - k * 0.09);
  }
  return o;
}
/** Fat spitting on iron: `hot(t)` = how much of it. */
function* spit(r: Rand, T: number, hot: (t: number) => number): Making {
  const o = blank(T), air = new Band(5200, 0.7);
  let wander = 0.5;
  for (let i = 0; i < o.length; i++) {
    if (!(i % BREATH)) yield;
    const h = hot(i / RATE);
    if (!(i & 511)) wander += (r() - wander) * 0.05;
    o[i]! += air.run(r() * 2 - 1) * (0.05 + 0.3 * h) * (0.5 + wander);
    if (r() < (26 + 230 * h) / RATE) slap(o, r, i / RATE, between(r, 1.5, 5), between(r, 2200, 7500), between(r, 0.1, 0.6) * (0.5 + Math.min(1, h) * 0.5), 1.6);
  }
  return o;
}
export function* sizzle(r: Rand): Making {
  return seamless(yield* spit(r, 9.7, () => 0), 0.7);
}
/** Something is turned over: a scrape and two taps of the iron, and it spits up. */
export function* turned(r: Rand): Making {
  const o = yield* spit(r, 4.5, (t) => (t < 0.24 ? 0 : Math.exp(-(t - 0.24) / 1.1) * Math.min(1, (t - 0.24) / 0.06, (4.5 - t) / 0.8)));
  rush(o, r, 0.01, 0.16, 2600, 3900, 1.6, 0.3, 0.3, 1.4);
  for (const at of [0.2, 0.3 + r() * 0.05]) for (const f of [1870, 3120, 4650]) ring(o, at, f * between(r, 0.98, 1.02), 0.09, 0.22, 0.0006);
  for (let i = 0; i < 480; i++) (o[i]! *= i / 480), (o[o.length - 1 - i]! *= i / 480);
  return o;
}
/** A breath of wind going through the palms. */
export function* palms(r: Rand): Making {
  const o = blank(between(r, 3.2, 4.8)), b = new Band(2400, 0.8);
  let leaf = 0;
  for (let i = 0; i < o.length; i++) {
    if (!(i % BREATH)) yield;
    if (!(i & 127)) leaf += (r() - leaf) * 0.25;
    o[i] = b.run(r() * 2 - 1) * Math.sin((Math.PI * i) / o.length) ** 2 * leaf;
  }
  return o;
}
/** Rope on a mast, down where the boats are. */
export function* mast(r: Rand): Making {
  const o = blank(1.5);
  for (let k = 0, at = 0.01, n = 2 + Math.floor(r() * 3); k < n; k++, at += between(r, 0.18, 0.4)) for (const [f, g] of [[1720, 0.5], [2610, 0.4], [4020, 0.18]] as const) ring(o, at, f * between(r, 0.99, 1.01), 0.2, g * (1 - k * 0.2), 0.001);
  yield;
  return o;
}
/** One cricket, one song. */
export function* cricket(r: Rand): Making {
  const n = 6 + Math.floor(r() * 9), every = between(r, 0.42, 0.54), f = between(r, 4050, 4600), o = blank(n * every + 0.2);
  for (let k = 0; k < n; k++)
    for (let p = 0; p < 3; p++) {
      const n0 = Math.round((k * every + p * 0.034) * RATE), N = Math.round(0.022 * RATE);
      for (let i = 0; i < N; i++) o[n0 + i]! += Math.sin((2 * Math.PI * f * i) / RATE) * Math.sin((Math.PI * i) / N) * (0.6 + 0.2 * p) * Math.min(1, (k + 1) / 3);
    }
  yield;
  return o;
}

// ── the small life of the street: each heard only when the picture shows it (corner-sound.ts `life`) ──
/** A dog, not a big one: two barks, now and then three. */
export function* dog(r: Rand): Making {
  const barks = r() < 0.3 ? 3 : 2, own = between(r, 0.85, 1.2), o = blank(1.4);
  for (let k = 0, at = 0.01; k < barks; k++, at += between(r, 0.22, 0.34)) {
    voice(o, r, at, between(r, 0.1, 0.14), [360 * own, 520 * own, 300 * own], "oh", "ah", 1 - k * 0.15);
    slap(o, r, at, 14, 1400 * own, 0.3);
  }
  yield;
  return o;
}
/** Chalk on the pavement: a few short dry strokes. */
export function* chalk(r: Rand): Making {
  const o = blank(2);
  for (let k = 0, at = 0.01, n = 3 + Math.floor(r() * 4); k < n && at < 1.7; k++) {
    const T = between(r, 0.07, 0.2);
    rush(o, r, at, T, between(r, 3000, 4200), between(r, 2400, 3600), 2.5, between(r, 0.25, 0.5), 0.2, 1.2);
    at += T + between(r, 0.05, 0.22);
  }
  yield;
  return o;
}
/** Steam let off from a grate: it starts at once and dies away. */
export function* steam(r: Rand): Making {
  const o = blank(2.6);
  rush(o, r, 0.01, between(r, 1.8, 2.5), 3800, 2100, 0.6, 0.5, 0.06, 1.5);
  yield;
  rush(o, r, 0.02, 1.2, 900, 600, 0.7, 0.14, 0.1, 2);
  return o;
}
/** A hand truck over the slabs: its wheels knock at every gap, and what is on it rattles. */
export function* truck(r: Rand): Making {
  const o = blank(2.4), every = between(r, 0.34, 0.42);
  for (let at = 0.05; at < 2.1; at += every * between(r, 0.92, 1.08)) {
    yield;
    for (const d of [0, 0.07]) {
      ring(o, at + d, between(r, 170, 210), 0.05, 0.5, 0.002);
      slap(o, r, at + d, 9, between(r, 900, 1400), 0.35);
    }
    for (let i = 0; i < 3; i++) slap(o, r, at + 0.02 + r() * 0.12, 3, between(r, 2200, 4000), 0.1, 1.5);
  }
  for (let i = 0; i < 2400; i++) o[o.length - 1 - i]! *= i / 2400;
  return o;
}
/** A full box set down. */
export function* box(r: Rand): Making {
  const o = blank(0.5);
  for (const [f, gone, a] of [[118, 0.09, 0.5], [204, 0.08, 0.8], [330, 0.05, 0.4]] as const) ring(o, 0.004, near(r, f, 0.08), gone, a, 0.004, 0.1);
  rush(o, r, 0.002, 0.09, 1300, 600, 0.6, 0.35, 0.08, 2.5);
  yield;
  return o;
}
/** Somebody on a street guitar: a few notes of nothing anybody knows, plucked, from a five-note scale. */
export function* busker(r: Rand): Making {
  const scale = [220, 261.6, 293.7, 329.6, 392, 440, 523.3], o = blank(4.6);
  let i = 1 + Math.floor(r() * 3);
  for (let at = 0.02; at < 3.6; at += [0.28, 0.28, 0.56][Math.floor(r() * 3)]!) {
    yield;
    i = Math.max(0, Math.min(scale.length - 1, i + [-2, -1, 1, 2][Math.floor(r() * 4)]!));
    const f = scale[i]!;
    for (const [k, g, gone] of [[1, 0.6, 0.9], [2, 0.3, 0.6], [3, 0.14, 0.35], [4, 0.06, 0.2]] as const) ring(o, at, f * k, gone, g * 0.5, 0.003);
    slap(o, r, at, 4, 2600, 0.07);
  }
  return o;
}

/** A shop's door: it swings, and the little bell over it is touched twice. */
export function* door(r: Rand): Making {
  const o = blank(1.1);
  rush(o, r, 0.01, 0.28, 700, 420, 0.8, 0.3, 0.3, 2);
  for (const [at, a] of [[0.12, 0.5], [0.31, 0.28]] as const) for (const [f, gone, g] of [[1975, 0.5, 0.45], [2790, 0.35, 0.22], [4130, 0.18, 0.1]] as const) ring(o, at, near(r, f, 0.01), gone, g * a, 0.001);
  yield;
  for (const [f, a] of [[180, 0.35], [300, 0.25]] as const) ring(o, 0.5, near(r, f, 0.08), 0.05, a, 0.003);
  return o;
}
/** Hangers pushed along a rail: a few small steel ticks and the cloth that goes with them. */
export function* hanger(r: Rand): Making {
  const o = blank(0.55);
  for (let k = 0, at = 0.01, n = 3 + Math.floor(r() * 3); k < n; k++, at += between(r, 0.05, 0.11)) for (const [f, g] of [[2900, 0.3], [4350, 0.14]] as const) ring(o, at, f * between(r, 0.92, 1.08), 0.045, g, 0.0006);
  rush(o, r, 0.02, 0.4, 1800, 900, 0.7, 0.14, 0.25, 1.6);
  yield;
  return o;
}
/** Something pulled on: cloth over the head, and pulled down. */
export function* cloth(r: Rand): Making {
  const o = blank(0.75);
  rush(o, r, 0.01, between(r, 0.22, 0.3), 1200, 2400, 0.7, 0.35, 0.3, 1.5);
  rush(o, r, 0.3, between(r, 0.2, 0.3), 2000, 800, 0.7, 0.3, 0.2, 1.8);
  yield;
  return o;
}

/** How long the tram takes to come in and to be gone (corner-scene.ts `tramAt`), seconds. Asked for another time it is played a little quicker or slower. */
export const TRAM = { comes: 12, goes: 8 } as const;
/** `v(t)` = its speed, 0 to 1; `near(t)` = how near, 0 to 1. The rails' knocks go by the way it has made, so they slow down as it does. */
function* rails(r: Rand, T: number, v: (t: number) => number, near: (t: number) => number, bells: readonly number[], stops: boolean): Making {
  const o = blank(T + 0.8), [low, rail] = [new Band(210, 0.8), new Band(1900, 2.5)];
  let [ph, way, grit, next] = [0, 0, 0, 0.6];
  for (let i = 0; i < o.length; i++) {
    if (!(i % BREATH)) yield;
    if (!(i & 127)) grit += (r() - 0.5 - grit) * 0.3;
    const t = i / RATE, s = t < T ? Math.max(0, v(t)) : 0, e = near(Math.min(t, T)) * Math.min(1, t / 0.8, (T + 0.8 - t) / 0.8), x = r() * 2 - 1;
    ph += (2 * Math.PI * (95 + 290 * s) * (1 + grit * 0.03)) / RATE;
    o[i]! += (low.run(x) * 1.5 * (0.15 + s) + (Math.sin(ph) * 0.2 + Math.sin(2 * ph + 1) * 0.13 + Math.sin(3 * ph) * 0.07) * (0.7 + grit) * (0.25 + 0.75 * s) + rail.run(x) * 0.1 * s) * e;
    // (Two wheels over a gap, and two again.)
    way += s / RATE;
    if (way > next && t < T) {
      next += 0.62;
      for (const d of [0, 0.075 / Math.max(0.35, s)]) ring(o, t + d, between(r, 310, 335), 0.05, 0.42 * e, 0.002), slap(o, r, t + d, 10, 1300, 0.4 * e);
    }
  }
  for (const k of bells) for (const [f, gone, g] of [[1046, 1.1, 0.5], [2090, 0.7, 0.26], [2840, 0.45, 0.2], [4310, 0.2, 0.1]] as const) ring(o, k, f, gone, g * 0.55, 0.001);
  // (Its brakes let the air go.)
  if (stops) rush(o, r, T - 0.1, 0.75, 2600, 1500, 0.7, 0.13, 0.08, 1.6);
  return o;
}
export const tramComes = (r: Rand) => rails(r, TRAM.comes, (t) => 1 - t / TRAM.comes, (t) => 0.12 + 0.88 * (t / TRAM.comes) ** 1.6, [6.6, 7.02], true);
export const tramGoes = (r: Rand) => rails(r, TRAM.goes, (t) => t / TRAM.goes, (t) => 1 - 0.9 * (t / TRAM.goes) ** 1.2, [0.15], false);

/** Sound per second for the music: it comes from so far off that nothing over a thousand is left of it. */
export const SLOW = 12000;
/**
 * Somebody plays a few streets away: an electric piano, a bass, brushes on two and four. Sixteen bars of our own, slow and warm, over chords
 * everybody has used. What gets here is mostly the bass and the warmth.
 */
export function* music(r: Rand): Making {
  const beat = 60 / 78, bars = 16, T = bars * 4 * beat, o = new Float32Array(Math.round(T * SLOW));
  const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
  // (Written round the end: a note that is still ringing goes on at the beginning.)
  const note = (at: number, m: number, long: number, amp: number, parts: readonly number[], rise = 0.006) => {
    const n0 = Math.round(at * SLOW), N = Math.round(long * SLOW), f = hz(m);
    for (let i = 0; i < N; i++) {
      const t = i / SLOW, e = Math.min(1, t / rise) * Math.exp((-3.2 * t) / long) * Math.min(1, (N - i) / 300);
      let x = 0;
      for (let k = 0; k < parts.length; k++) x += Math.sin(2 * Math.PI * f * (k + 1) * t) * parts[k]!;
      o[(n0 + i) % o.length]! += x * e * amp;
    }
  };
  const chords = [[50, [57, 60, 64, 65]], [43, [55, 59, 64, 65]], [48, [55, 59, 62, 64]], [45, [55, 60, 61, 64]]] as const;
  const tune = [[69, 67, null, 64], [65, null, 62, 64], [67, null, null, 71], [69, 67, 64, null], [72, null, 69, 67], [71, 69, null, 65], [64, null, 67, null], [null, 61, 64, null]] as const;
  for (let b = 0; b < bars; b++) {
    yield;
    const [root, up] = chords[b % 4]!, t = b * 4 * beat, late = () => between(r, 0, 0.018);
    note(t + late(), root, beat * 1.7, 0.5, [1, 0.35, 0.12]);
    note(t + 2.5 * beat + late(), root + (b % 2 ? 7 : 0), beat * 1.3, 0.4, [1, 0.35, 0.12]);
    for (const at of b % 2 ? [0.5, 2] : [0, 2.5]) for (const m of up) note(t + at * beat + late(), m, beat * between(r, 1.2, 1.9), 0.13, [1, 0.28, 0.08, 0.05]);
    // (Eight bars of it he plays, eight he leaves alone.)
    if (b % 16 < 8) for (const [k, m] of tune[b % 8]!.entries()) if (m !== null) note(t + (k + (k % 2 ? 0.08 : 0)) * beat + late(), m, beat * 1.4, 0.2, [1, 0.4, 0.14, 0.06]);
    for (const at of [1, 3]) {
      const n0 = Math.round((t + at * beat) * SLOW);
      for (let i = 0; i < 0.14 * SLOW; i++) o[(n0 + i) % o.length]! += (r() * 2 - 1) * 0.07 * Math.exp(-i / (0.04 * SLOW));
    }
  }
  return o;
}

/** Sound per second for the loudspeaker on Coral Street. */
export const BOX_RATE = 16000;
/**
 * What plays from the loudspeaker by the court: eight bars of our own at the dancers' 114 a minute (corner-speaker.ts). A soft kick on every step,
 * claps on two and four, a shaker between, a round bass and an electric piano. Warm and plain, and it goes round without a seam.
 */
export function* block(r: Rand): Making {
  const beat = 60 / 114, o = new Float32Array(Math.round(32 * beat * BOX_RATE));
  const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
  const put = (at: number, long: number, wave: (t: number) => number) => {
    const n0 = Math.round(at * BOX_RATE), N = Math.round(long * BOX_RATE);
    // (Written round the end: what still rings goes on at the beginning. Its own last samples fade, so that nothing clicks.)
    for (let i = 0; i < N; i++) o[(n0 + i) % o.length]! += wave(i / BOX_RATE) * Math.min(1, (N - i) / 200);
  };
  const note = (at: number, m: number, long: number, amp: number, parts: readonly number[]) =>
    put(at, long, (t) => {
      let x = 0;
      for (let k = 0; k < parts.length; k++) x += Math.sin(2 * Math.PI * hz(m) * (k + 1) * t) * parts[k]!;
      return x * amp * Math.min(1, t / 0.008) * Math.exp((-3 * t) / long);
    });
  const chords = [[41, [57, 60, 64, 67]], [40, [55, 59, 62, 67]], [38, [57, 60, 62, 65]], [43, [55, 59, 62, 65]]] as const;
  const tune = [null, 72, null, 69, 71, null, 67, null, null, 69, 72, null, 74, null, 71, null] as const;
  for (let k = 0; k < 32; k++) {
    yield;
    const t = k * beat, bar = Math.floor(k / 4), [root, up] = chords[bar % 4]!;
    let phase = 0;
    put(t, 0.2, (s) => ((phase += (2 * Math.PI * (48 + 50 * Math.exp(-s / 0.03))) / BOX_RATE), Math.sin(phase) * 0.5 * Math.min(1, s / 0.003) * Math.exp(-s / 0.07)));
    let was = 0;
    if (k % 2) put(t, 0.13, (s) => { const x = r() * 2 - 1, y = x - was * 0.6; was = x; return y * 0.11 * Math.min(1, s / 0.002) * Math.exp(-s / 0.035); });
    put(t + beat / 2, 0.07, (s) => { const x = r() * 2 - 1, y = x - was; was = x; return y * 0.035 * Math.min(1, s / 0.006) * Math.exp(-s / 0.022); });
    if (k % 4 === 0) note(t, root, beat * 0.9, 0.3, [1, 0.3]);
    if (k % 4 === 1) note(t + beat / 2, root, beat * 0.5, 0.22, [1, 0.3]);
    if (k % 4 === 2) note(t + beat / 2, root + 12, beat * 0.45, 0.16, [1, 0.25]);
    if (k % 4 === 3) note(t, root + 7, beat * 0.8, 0.22, [1, 0.3]);
    if (k % 2) for (const m of up) note(t + beat / 2, m, beat * 1.1, 0.055, [1, 0.3, 0.1]);
    // (The second time round somebody hums a little line over it.)
    const m = k >= 16 ? tune[k - 16]! : null;
    if (m !== null) note(t, m, beat * 1.2, 0.09, [1, 0.2, 0.05]);
  }
  return o;
}
