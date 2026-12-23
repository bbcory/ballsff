/**
 * Motion matching: how the players walk, run, stop, turn and back up. Instead of playing one loop for each speed and
 * mixing them (a walk mixed with a jog looks like neither, and there is no loop for stopping), there is a library of
 * four minutes of real people moving, and several times a second each player asks it one question: of every recorded
 * moment, which one has its feet where mine are and goes where I'm about to go? He carries on from there. So a stop is
 * somebody really stopping, and a cut is somebody really cutting.
 *
 * Lengths are heights, times are seconds, everything is in his own directions (+z the way he faces, +x his left).
 */
import { BONES, JOINTS, LIBRARY, PARENT } from "./athlete-data";

const NB = BONES.length;
const { n: N, size: SIZE, keep: KEEP, segs: SEGS } = LIBRARY;
const K = KEEP.length;
/** What a frame ends with: hips x y z, speed left and forward, turn, planted feet. */
const TAIL = K * 3;
/** When the question looks ahead to. */
const AHEAD = [0.17, 0.37, 0.67] as const;
/** Where and which way at each of those, each foot's place and speed, the hips' speed and height. */
export const F = AHEAD.length * 4 + 6 + 6 + 2 + 1;
const FT = AHEAD.length * 4;
const WEIGHT = (() => {
  const w = new Float32Array(F);
  AHEAD.forEach((_, i) => {
    w[i * 4] = w[i * 4 + 1] = [1.3, 1.25, 0.9][i]!;
    w[i * 4 + 2] = w[i * 4 + 3] = [0.9, 1, 0.8][i]!;
  });
  for (let k = 0; k < 6; k++) w[FT + k] = 0.75;
  for (let k = 0; k < 6; k++) w[FT + 6 + k] = 0.7;
  w[FT + 12] = w[FT + 13] = 1.1;
  w[FT + 14] = 0.95;
  return w;
})();

interface Data {
  raw: Int16Array;
  /** Each frame's answer to the question, scaled so every part counts as it should; the mirrored man's after it. */
  feat: Float32Array;
  mean: Float32Array;
  scale: Float32Array;
  /** Frames left in the recording from here, and whether he has a ball. */
  left: Int16Array;
  ball: Uint8Array;
}
let data: Data | null = null;
export const libraryReady = () => !!data;

const _q = new Float32Array(NB * 4);
const at = (raw: Int16Array, i: number, k: number) => raw[i * SIZE + k]!;

/** A frame's rotations, every bone the library holds (the rest are left alone). */
function rotations(raw: Int16Array, i: number, out: Float32Array) {
  const o = i * SIZE;
  for (let k = 0; k < K; k++) {
    const b = KEEP[k]! * 4;
    const x = raw[o + k * 3]! / 32767;
    const y = raw[o + k * 3 + 1]! / 32767;
    const z = raw[o + k * 3 + 2]! / 32767;
    out[b] = x;
    out[b + 1] = y;
    out[b + 2] = z;
    out[b + 3] = Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z));
  }
}

const LEG = { p: ["thighp", "shinp", "footp", "toep"], n: ["thighn", "shinn", "footn", "toen"] } as const;
const idx = (n: string) => (BONES as readonly string[]).indexOf(n);
const LEGS = [LEG.p.map(idx), LEG.n.map(idx)] as const;
/** Where a foot is (half way from ankle to toe) in his own directions. */
function footOf(q: Float32Array, hx: number, hy: number, hz: number, side: 0 | 1, out: number[]) {
  // Down the chain by hand: hips, thigh, shin, foot.
  let [gx, gy, gz, gw] = [q[0]!, q[1]!, q[2]!, q[3]!];
  let [px, py, pz] = [hx, hy, hz];
  const chain = LEGS[side];
  for (let c = 0; c < 4; c++) {
    const b = chain[c]!;
    const pa = PARENT[b]!;
    const k = c === 3 ? 0.5 : 1;
    const dx = (JOINTS[b]![0] - JOINTS[pa]![0]) * k;
    const dy = (JOINTS[b]![1] - JOINTS[pa]![1]) * k;
    const dz = (JOINTS[b]![2] - JOINTS[pa]![2]) * k;
    const tx = 2 * (gy * dz - gz * dy);
    const ty = 2 * (gz * dx - gx * dz);
    const tz = 2 * (gx * dy - gy * dx);
    px += dx + gw * tx + (gy * tz - gz * ty);
    py += dy + gw * ty + (gz * tx - gx * tz);
    pz += dz + gw * tz + (gx * ty - gy * tx);
    const [x, y, z, w] = [q[b * 4]!, q[b * 4 + 1]!, q[b * 4 + 2]!, q[b * 4 + 3]!];
    [gx, gy, gz, gw] = [gw * x + gx * w + gy * z - gz * y, gw * y - gx * z + gy * w + gz * x, gw * z + gx * y - gy * x + gz * w, gw * w - gx * x - gy * y - gz * z];
  }
  out[0] = px;
  out[1] = py;
  out[2] = pz;
}

/** Works the library out once, when it arrives. */
export function setLibrary(raw: Int16Array) {
  const feat = new Float32Array(N * 2 * F);
  const left = new Int16Array(N);
  const ball = new Uint8Array(N);
  const feet = new Float32Array(N * 6);
  const p = [0, 0, 0];
  for (let i = 0; i < N; i++) {
    rotations(raw, i, _q);
    for (const s of [0, 1] as const) {
      footOf(_q, at(raw, i, TAIL) / 10000, at(raw, i, TAIL + 1) / 10000, at(raw, i, TAIL + 2) / 10000, s, p);
      feet.set(p, i * 6 + s * 3);
    }
  }
  for (const [from, len, b] of SEGS)
    for (let j = 0; j < len; j++) {
      const i = from + j;
      left[i] = len - 1 - j;
      ball[i] = b;
      const o = i * F;
      // Walk it forward: where he will be, in the directions he has now.
      let [x, z, a] = [0, 0, 0];
      let t = 0;
      let k = 0;
      for (let f = 0; k < AHEAD.length; f++) {
        // Past the end of the recording he is taken to keep going as he was.
        const g = Math.min(from + len - 1, i + f);
        const vx = at(raw, g, TAIL + 3) / 3000;
        const vz = at(raw, g, TAIL + 4) / 3000;
        const w = f + j >= len ? 0 : at(raw, g, TAIL + 5) / 3000;
        const dt = Math.min(1 / 30, AHEAD[k]! - t);
        x += (vx * Math.cos(a) + vz * Math.sin(a)) * dt;
        z += (-vx * Math.sin(a) + vz * Math.cos(a)) * dt;
        a += w * dt;
        t += dt;
        if (t >= AHEAD[k]! - 1e-6) {
          feat[o + k * 4] = x;
          feat[o + k * 4 + 1] = z;
          feat[o + k * 4 + 2] = Math.sin(a);
          feat[o + k * 4 + 3] = Math.cos(a);
          k++;
        }
      }
      const i0 = Math.max(from, i - 1);
      const i1 = Math.min(from + len - 1, i + 1);
      for (let q = 0; q < 6; q++) {
        feat[o + FT + q] = feet[i * 6 + q]!;
        feat[o + FT + 6 + q] = ((feet[i1 * 6 + q]! - feet[i0 * 6 + q]!) * 30) / Math.max(1, i1 - i0);
      }
      feat[o + FT + 12] = at(raw, i, TAIL + 3) / 3000;
      feat[o + FT + 13] = at(raw, i, TAIL + 4) / 3000;
      feat[o + FT + 14] = at(raw, i, TAIL + 1) / 10000;
      // The same man in a mirror.
      const m = (N + i) * F;
      for (let q = 0; q < AHEAD.length; q++) {
        feat[m + q * 4] = -feat[o + q * 4]!;
        feat[m + q * 4 + 1] = feat[o + q * 4 + 1]!;
        feat[m + q * 4 + 2] = -feat[o + q * 4 + 2]!;
        feat[m + q * 4 + 3] = feat[o + q * 4 + 3]!;
      }
      for (const g of [0, 6]) {
        for (let q = 0; q < 3; q++) {
          const s = q === 0 ? -1 : 1;
          feat[m + FT + g + q] = s * feat[o + FT + g + 3 + q]!;
          feat[m + FT + g + 3 + q] = s * feat[o + FT + g + q]!;
        }
      }
      feat[m + FT + 12] = -feat[o + FT + 12]!;
      feat[m + FT + 13] = feat[o + FT + 13]!;
      feat[m + FT + 14] = feat[o + FT + 14]!;
    }
  // Every part on the same footing: by how much it varies, group by group, then by how much it matters.
  const mean = new Float32Array(F);
  const scale = new Float32Array(F);
  const group = [...Array.from({ length: 3 }, (_, i) => [[i * 4, i * 4 + 1], [i * 4 + 2, i * 4 + 3]]).flat(), [FT, FT + 1, FT + 2, FT + 3, FT + 4, FT + 5], [FT + 6, FT + 7, FT + 8, FT + 9, FT + 10, FT + 11], [FT + 12, FT + 13], [FT + 14]];
  for (let k = 0; k < F; k++) {
    let s = 0;
    for (let i = 0; i < N * 2; i++) s += feat[i * F + k]!;
    mean[k] = s / (N * 2);
  }
  for (const g of group) {
    let s = 0;
    for (const k of g) for (let i = 0; i < N * 2; i++) s += (feat[i * F + k]! - mean[k]!) ** 2;
    const sd = Math.sqrt(s / (N * 2 * g.length)) || 1;
    for (const k of g) scale[k] = WEIGHT[k]! / sd / Math.sqrt(g.length);
  }
  for (let i = 0; i < N * 2; i++) for (let k = 0; k < F; k++) feat[i * F + k] = (feat[i * F + k]! - mean[k]!) * scale[k]!;
  data = { raw, feat, mean, scale, left, ball };
}

const SWAP = BONES.map((n, i) => (i < 5 ? i : idx(`${n.slice(0, -1)}${n.endsWith("p") ? "n" : "p"}`)));
const _a = new Float32Array(NB * 4);
const _b = new Float32Array(NB * 4);
const _f = new Float32Array(F);
const _w = new Float32Array(F);

/** The slowest anybody in the library walks for long (heights a second). */
const CREEP = 0.62;

export interface Want {
  dt: number;
  /** Speed to his left and forward, and how that is changing. */
  vl: number;
  vf: number;
  al: number;
  af: number;
  /** How far round he still has to turn, and how fast he gets there (a rate). */
  turn: number;
  rate: number;
  /** How high his hips ought to be. */
  hip: number;
  ball: boolean;
  snap: boolean;
}

export class Matcher {
  /** Where he is in the library: a frame (and a part of one), and whether he is the mirrored man. */
  private i = -1;
  private f = 0;
  private flip = false;
  private next = 0;
  private pace = 1;
  private creep = 1;
  /** What the pose he left was, against the one he joined; it fades. */
  private gap = new Float32Array(NB * 4);
  private hipGap = [0, 0, 0];
  private gapT = 9;
  /** Rotations (4 a bone), then hips, then how planted each foot is. */
  readonly pose = new Float32Array(NB * 4 + 5);
  private had = false;
  private old = { v: 0, l: 0 };
  /** The speed of the recording he is in, for whoever wants to know. */
  get speed() {
    return data && this.i >= 0 ? Math.hypot(at(data.raw, this.i, TAIL + 3), at(data.raw, this.i, TAIL + 4)) / 3000 : 0;
  }
  /** How the recording is really going, at the pace it is being played: left, forward. */
  going(): [number, number] {
    if (!data || this.i < 0) return [0, 0];
    const k = (this.pace * this.creep) / 3000;
    return [at(data.raw, this.i, TAIL + 3) * (this.flip ? -k : k), at(data.raw, this.i, TAIL + 4) * k];
  }
  constructor(seed = 0) {
    this.next = (seed % 1) * 0.12;
  }

  /** The library's own answer at a spot, straight from the recording. */
  private read(out: Float32Array) {
    const { raw, left } = data!;
    const j = Math.min(this.i + 1, this.i + left[this.i]!);
    rotations(raw, this.i, _a);
    rotations(raw, j, _b);
    const f = this.f;
    const flip = this.flip;
    for (let b = 0; b < NB; b++) {
      const s = (flip ? SWAP[b]! : b) * 4;
      const o = b * 4;
      let d = 0;
      for (let q = 0; q < 4; q++) d += _a[s + q]! * _b[s + q]!;
      const g = d < 0 ? -f : f;
      const y = flip ? -1 : 1;
      const v0 = _a[s]! * (1 - f) + _b[s]! * g;
      const v1 = (_a[s + 1]! * (1 - f) + _b[s + 1]! * g) * y;
      const v2 = (_a[s + 2]! * (1 - f) + _b[s + 2]! * g) * y;
      const v3 = _a[s + 3]! * (1 - f) + _b[s + 3]! * g;
      const l = Math.hypot(v0, v1, v2, v3);
      // (Bones the library doesn't hold: fingers, the turn in the forearm.)
      if (l < 0.01) out[o] = out[o + 1] = out[o + 2] = ((out[o + 3] = 1), 0);
      else {
        out[o] = v0 / l;
        out[o + 1] = v1 / l;
        out[o + 2] = v2 / l;
        out[o + 3] = v3 / l;
      }
    }
    const h = NB * 4;
    for (let q = 0; q < 3; q++) out[h + q] = ((flip && q === 0 ? -1 : 1) * (at(raw, this.i, TAIL + q) * (1 - f) + at(raw, j, TAIL + q) * f)) / 10000;
    const bits = at(raw, f < 0.5 ? this.i : j, TAIL + 6);
    out[h + 3] = flip ? (bits >> 1) & 1 : bits & 1;
    out[h + 4] = flip ? bits & 1 : (bits >> 1) & 1;
  }

  /** Moves him on by `w.dt` and works out his pose. */
  step(w: Want): Float32Array {
    const D = data!;
    let v = Math.hypot(w.vl, w.vf);
    // Slower than anybody walks, he walks slowly: a real step, played at less than its speed. (The only recordings that
    // slow are the first half step of something else.)
    let creep = 1;
    if (v > 0.1 && v < CREEP) {
      creep = Math.max(0.45, v / CREEP);
      w = { ...w, vl: w.vl / creep, vf: w.vf / creep, al: 0, af: 0 };
      v /= creep;
    }
    if (w.snap) this.i = -1;
    if (this.i >= 0) {
      // On through the recording, a little quicker or slower so its ground covers his.
      const rv = this.speed;
      const want = rv > 0.35 && v > 0.2 ? Math.max(0.78, Math.min(1.28, v / rv)) : 1;
      this.creep = creep;
      this.pace += (want - this.pace) * Math.min(1, w.dt * 10);
      this.f += w.dt * 30 * this.pace * creep;
      while (this.f >= 1 && D.left[this.i]! > 0) {
        this.f -= 1;
        this.i++;
      }
      if (this.f > 1) this.f = 1;
    }
    this.next -= w.dt;
    // Ask again at once when he is told to do something else (a stop, a cut), or the recording is running out.
    const jolt = Math.hypot(w.vf - this.old.v, w.vl - this.old.l) > 0.55 + v * 0.1;
    if (this.i < 0 || this.next <= 0 || D.left[this.i]! < 3 || (jolt && this.next < 0.075)) {
      this.next = 0.12;
      this.old.v = w.vf;
      this.old.l = w.vl;
      this.ask(w);
    }
    this.read(this.pose);
    this.gapT += w.dt;
    const T = 0.3;
    if (this.gapT < T) {
      // What was left over from the pose he came out of dies away smoothly.
      const u = this.gapT / T;
      const k = (1 - u) ** 3 * (1 + 3 * u + 6 * u * u);
      const P = this.pose;
      for (let b = 0; b < NB; b++) {
        const o = b * 4;
        // gap × pose, the gap scaled down toward nothing.
        let [x, y, z, r] = [this.gap[o]! * k, this.gap[o + 1]! * k, this.gap[o + 2]! * k, 1 + (this.gap[o + 3]! - 1) * k];
        const l = Math.hypot(x, y, z, r) || 1;
        [x, y, z, r] = [x / l, y / l, z / l, r / l];
        const [a, c, d, e] = [P[o]!, P[o + 1]!, P[o + 2]!, P[o + 3]!];
        P[o] = r * a + x * e + y * d - z * c;
        P[o + 1] = r * c - x * d + y * e + z * a;
        P[o + 2] = r * d + x * c - y * a + z * e;
        P[o + 3] = r * e - x * a - y * c - z * d;
      }
      for (let q = 0; q < 3; q++) P[NB * 4 + q] = P[NB * 4 + q]! + this.hipGap[q]! * k;
    }
    this.had = true;
    return this.pose;
  }

  private ask(w: Want) {
    const D = data!;
    const q = _f;
    // Where he is about to be: his speed, and how it's changing for the next moment (nobody's burst lasts).
    let [x, z] = [0, 0];
    let t = 0;
    let k = 0;
    const DT = 1 / 60;
    let a = 0;
    while (k < AHEAD.length) {
      const h = Math.min(t, 0.16);
      a = w.turn * (1 - Math.exp(-w.rate * t));
      x += (w.vl + w.al * h) * DT;
      z += (w.vf + w.af * h) * DT;
      t += DT;
      if (t >= AHEAD[k]! - 1e-6) {
        q[k * 4] = x;
        q[k * 4 + 1] = z;
        q[k * 4 + 2] = Math.sin(a);
        q[k * 4 + 3] = Math.cos(a);
        k++;
      }
    }
    if (this.i >= 0) {
      // His feet are the ones he has.
      const from = ((this.flip ? N : 0) + this.i) * F;
      for (let g = FT; g < FT + 12; g++) q[g] = D.feat[from + g]! / D.scale[g]! + D.mean[g]!;
    } else for (let g = FT; g < FT + 12; g++) q[g] = D.mean[g]!;
    q[FT + 12] = w.vl;
    q[FT + 13] = w.vf;
    q[FT + 14] = w.hip;
    for (let g = 0; g < F; g++) _w[g] = (q[g]! - D.mean[g]!) * D.scale[g]!;
    // At a creep, being half a step out is the difference between stepping and sliding along the floor, so speed counts
    // for more the slower he is.
    const slow = 0.55 / (w.vl * w.vl + w.vf * w.vf + 0.12);
    const cost = (row: number, most: number) => {
      const o = row * F;
      let c = slow * ((D.feat[o + FT + 12]! - _w[FT + 12]!) ** 2 + (D.feat[o + FT + 13]! - _w[FT + 13]!) ** 2);
      // The path first: most of the library is ruled out by it.
      for (let g = 0; g < FT; g++) c += (D.feat[o + g]! - _w[g]!) ** 2;
      if (c >= most) return c;
      for (let g = FT; g < F; g++) c += (D.feat[o + g]! - _w[g]!) ** 2;
      return c;
    };
    // Carrying on is worth something: he only jumps for a clearly better moment.
    const here = this.i >= 0 && D.left[this.i]! > 6 ? cost((this.flip ? N : 0) + this.i, 1e9) * 0.72 - 0.06 : 1e9;
    let best = -1;
    let low = here;
    for (let s = 0; s < 2; s++)
      for (let i = s; i < N; i += 2) {
        if (D.left[i]! < 9) continue;
        const extra = D.ball[i] ? (w.ball ? 0 : 0.35) : w.ball ? 0.12 : 0;
        if (extra >= low) continue;
        const c = cost(i + s * N, low - extra) + extra;
        if (c < low) [low, best] = [c, i + s * N];
      }
    if (best < 0) return;
    const i = best % N;
    const flip = best >= N;
    if (this.i >= 0 && flip === this.flip && Math.abs(i - this.i) < 5) return;
    this.jump(i, flip);
  }

  /** Joins another moment, keeping the pose he is in and letting the difference die away. */
  private jump(i: number, flip: boolean) {
    const was = this.had ? Float32Array.from(this.pose) : null;
    this.i = i;
    this.f = 0;
    this.flip = flip;
    if (!was) return;
    this.read(this.pose);
    this.join(was);
  }
  /** Come in from a pose that wasn't the library's (standing still, a move of its own). */
  join(was: Float32Array) {
    const P = this.pose;
    for (let b = 0; b < NB; b++) {
      const o = b * 4;
      // was × pose⁻¹
      const [x, y, z, r] = [was[o]!, was[o + 1]!, was[o + 2]!, was[o + 3]!];
      const [a, c, d, e] = [-P[o]!, -P[o + 1]!, -P[o + 2]!, P[o + 3]!];
      let g0 = r * a + x * e + y * d - z * c;
      let g1 = r * c - x * d + y * e + z * a;
      let g2 = r * d + x * c - y * a + z * e;
      let g3 = r * e - x * a - y * c - z * d;
      if (g3 < 0) [g0, g1, g2, g3] = [-g0, -g1, -g2, -g3];
      this.gap[o] = g0;
      this.gap[o + 1] = g1;
      this.gap[o + 2] = g2;
      this.gap[o + 3] = g3;
    }
    for (let q = 0; q < 3; q++) this.hipGap[q] = was[NB * 4 + q]! - P[NB * 4 + q]!;
    this.gapT = 0;
  }
  /** Starts the next question from scratch, from the pose in `pose`. */
  leave(pose: Float32Array) {
    this.pose.set(pose.subarray(0, this.pose.length));
    this.had = true;
    this.i = -1;
  }
}
