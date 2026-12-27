/**
 * The few things the corner's sounds are made with: a struck tone, a band of noise, a mouth. The same as the games' own (gameday/audio/bodies.ts), where they
 * aren't given out in this version; once the corner stands on a main that gives them out, this file can go.
 */
import { RATE, type Rand } from "@/components/rebuild/gameday/audio/bodies";

const between = (r: Rand, a: number, z: number) => a + (z - a) * r();
/** A little off, up or down. */
const near = (r: Rand, v: number, by: number) => v * (1 + (r() * 2 - 1) * by);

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
