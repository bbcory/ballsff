/**
 * Rebuild NBA · Gameday — hair, beards, headbands and goggles for the new players, built to fit the modelled head from
 * a look (lib/rebuild/nba/play/appearance.ts). One mesh a player, hung on the head bone. Sizes are in body heights.
 *
 * The scalp is known as a small table: how far the skin is from the middle of the head in 32 directions around and 16
 * from the crown down. A hairstyle is a shell a little way off that, plus locks (tapered tubes) growing out of it.
 */
import * as THREE from "three";
import type { Appearance, HairStyle } from "@/lib/rebuild/nba/play/appearance";

const A = 32;
const E = 16;
const EL = (150 / (E - 1)) * (Math.PI / 180);
const CY = 0.938;
const CZ = 0.018;
/** Where the head bone sits. */
const NECK = 0.848;
// prettier-ignore
const R = [547,547,547,547,547,547,547,547,547,547,547,547,547,547,547,547,547,547,547,547,547,547,547,547,547,547,547,547,547,547,547,547,548,548,547,547,546,546,546,546,546,547,551,555,556,556,556,556,556,556,556,556,556,555,551,547,546,546,546,546,546,547,547,548,557,556,553,550,547,543,540,539,538,544,553,556,557,557,558,559,559,559,558,557,557,556,553,544,538,539,540,543,547,550,553,556,564,562,557,550,542,536,530,526,524,540,546,547,561,571,571,572,574,572,571,571,561,547,546,540,524,526,530,536,542,550,557,562,572,564,558,548,533,516,507,500,498,502,510,542,558,569,572,570,568,570,572,569,558,542,510,502,498,500,507,516,533,548,558,564,569,564,558,541,513,479,460,457,456,472,491,518,530,542,567,569,566,569,567,542,530,518,491,472,456,457,460,479,513,541,558,564,565,565,553,527,482,449,429,429,428,444,462,474,497,518,540,555,561,555,540,518,497,474,462,444,428,429,429,449,482,527,553,565,559,557,547,512,467,434,395,388,401,418,440,450,468,496,521,531,545,530,521,496,468,450,440,418,401,388,395,434,467,512,547,557,548,498,479,492,464,403,386,383,389,401,419,434,454,477,498,510,522,513,498,477,454,434,419,401,389,383,386,403,464,492,481,507,519,459,462,463,470,406,388,385,404,412,409,430,443,463,481,499,514,504,481,463,443,430,409,412,404,385,388,406,470,463,462,457,549,462,463,459,470,417,393,391,404,427,429,430,441,458,467,494,509,492,467,458,441,430,429,427,404,391,393,417,470,459,464,460,609,543,492,518,487,445,409,404,414,435,433,430,440,460,466,485,495,487,466,460,440,430,433,435,414,404,409,445,487,518,498,543,603,574,524,508,509,464,445,442,450,435,428,432,438,453,473,482,492,482,473,453,438,432,428,435,450,442,445,464,509,508,525,576,688,654,586,524,492,500,492,456,458,451,459,464,469,475,488,504,504,505,486,477,470,464,459,451,458,456,492,500,492,524,586,652,699,695,651,591,543,508,501,487,492,517,573,605,614,606,609,615,629,614,610,598,611,604,573,517,492,487,501,508,543,590,649,686,721,713,662,612,565,526,527,519,575,678,735,757,763,754,749,728,725,732,747,757,771,758,735,678,574,519,528,526,565,612,662,712];
const TAU = Math.PI * 2;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};
type V = [number, number, number];

/** Skin distance: `az` around from the face (toward +x), `el` down from the crown (radians). */
function skin(az: number, el: number): number {
  const a = ((((az / TAU) * A) % A) + A) % A;
  const e = clamp(el / EL, 0, E - 1.001);
  const a0 = Math.floor(a);
  const e0 = Math.floor(e);
  const at = (i: number, j: number) => R[Math.min(E - 1, i) * A + (j % A)]! / 10000;
  return lerp(lerp(at(e0, a0), at(e0, a0 + 1), a - a0), lerp(at(e0 + 1, a0), at(e0 + 1, a0 + 1), a - a0), e - e0);
}
const dirOf = (az: number, el: number): V => [Math.sin(az) * Math.sin(el), Math.cos(el), Math.cos(az) * Math.sin(el)];
function spot(az: number, el: number, off: number): V {
  const d = dirOf(az, el);
  const r = skin(az, el) + off;
  return [d[0] * r, CY + d[1] * r, CZ + d[2] * r];
}

/** Along the head from the face (0) to the back (π): values at a few angles, smooth between. */
function around(az: number, pts: [number, number][]): number {
  const a = Math.abs(((((az + Math.PI) % TAU) + TAU) % TAU) - Math.PI) * (180 / Math.PI);
  for (let i = 1; i < pts.length; i++) if (a <= pts[i]![0]) return lerp(pts[i - 1]![1], pts[i]![1], smooth((a - pts[i - 1]![0]) / (pts[i]![0] - pts[i - 1]![0])));
  return pts[pts.length - 1]![1];
}
/** The hairline: how high the hair starts. */
const LINE: [number, number][] = [[0, 0.966], [32, 0.965], [52, 0.952], [66, 0.938], [80, 0.921], [92, 0.922], [104, 0.938], [122, 0.928], [150, 0.9], [180, 0.893]];
const LINE_LOW: [number, number][] = [[0, 0.968], [30, 0.966], [50, 0.95], [66, 0.925], [85, 0.905], [110, 0.898], [150, 0.876], [180, 0.868]];

class Mesh {
  p: number[] = [];
  c: number[] = [];
  ix: number[] = [];
  private col = new THREE.Color();
  add(v: V, color: THREE.Color, k = 1): number {
    this.p.push(v[0], v[1] - NECK, v[2]);
    this.col.copy(color).multiplyScalar(k);
    this.c.push(this.col.r, this.col.g, this.col.b);
    return this.p.length / 3 - 1;
  }
  quad(a: number, b: number, c: number, d: number) {
    this.ix.push(a, b, c, a, c, d);
  }
  /** A tapered tube through some points. */
  lock(pts: V[], r0: number, r1: number, color: THREE.Color, k = 1, sides = 5, flat = 1) {
    const n = pts.length;
    let prev = -1;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)]!;
      const b = pts[Math.min(n - 1, i + 1)]!;
      const t = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      const s = new THREE.Vector3(t.y, -t.x, 0.0001).normalize();
      if (Math.abs(t.z) > 0.9) s.set(1, 0, 0);
      const q = new THREE.Vector3().crossVectors(t, s).normalize();
      const u = i / (n - 1);
      const r = lerp(r0, r1, u) * (i === n - 1 ? 0.55 : 1);
      const base = this.p.length / 3;
      for (let j = 0; j < sides; j++) {
        const f = (j / sides) * TAU;
        const x = Math.cos(f) * r * flat;
        const y = Math.sin(f) * r;
        this.add([pts[i]![0] + s.x * x + q.x * y, pts[i]![1] + s.y * x + q.y * y, pts[i]![2] + s.z * x + q.z * y], color, k * lerp(0.72, 1.12, u) * (j % 2 ? 0.92 : 1.05));
      }
      if (prev >= 0) for (let j = 0; j < sides; j++) this.quad(prev + j, prev + ((j + 1) % sides), base + ((j + 1) % sides), base + j);
      prev = base;
    }
    const tip = this.add(pts[n - 1]!, color, k * 1.1);
    for (let j = 0; j < sides; j++) this.ix.push(prev + j, prev + ((j + 1) % sides), tip);
  }
  build(u: number): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.p.map((v) => v * u)), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.setIndex(this.ix);
    g.computeVertexNormals();
    return g;
  }
}

/** Lumps: a cheap, steady bumpiness from −1 to 1. */
const lump = (v: V, f: number, s: number) => Math.sin(v[0] * f + s) * Math.sin(v[1] * f * 1.07 + s * 2.3) * Math.sin(v[2] * f * 0.94 + s * 3.7);

interface Shell {
  /** Thickness on top and low on the sides. */
  top: number;
  side: number;
  bump: number;
  freq: number;
  low?: boolean;
  ridge?: number;
  front?: number;
  around?: number;
  down?: number;
}
const SHELL: Partial<Record<HairStyle, Shell>> = {
  short: { top: 0.0068, side: 0.0009, bump: 0.0012, freq: 520 },
  curly: { top: 0.0185, side: 0.007, bump: 0.0055, freq: 430, front: 0.004 },
  afro: { top: 0.04, side: 0.03, bump: 0.006, freq: 300 },
  sponge: { top: 0.008, side: 0.0035, bump: 0.002, freq: 500 },
  twists: { top: 0.02, side: 0.014, bump: 0.005, freq: 300 },
  cornrows: { top: 0.0052, side: 0.004, bump: 0, freq: 1, ridge: 0.0042 },
  rowtails: { top: 0.0052, side: 0.004, bump: 0, freq: 1, ridge: 0.0042 },
  braids: { top: 0.0085, side: 0.0055, bump: 0.0012, freq: 420, ridge: 0.002 },
  dreads: { top: 0.0105, side: 0.0075, bump: 0.0022, freq: 330, ridge: 0.002 },
  longdreads: { top: 0.011, side: 0.0085, bump: 0.0022, freq: 330, ridge: 0.002 },
  updreads: { top: 0.0075, side: 0.004, bump: 0, freq: 1, ridge: 0.0035 },
  straight: { top: 0.0095, side: 0.0035, bump: 0.0018, freq: 260, front: 0.0035, around: 34 },
  wavy: { top: 0.0125, side: 0.0125, bump: 0.0048, freq: 210, low: true, front: 0.006, around: 15 },
  long: { top: 0.0085, side: 0.0085, bump: 0.0015, freq: 160, low: true, front: 0.003, around: 26 },
};

/** Build it all. Null when there's nothing to wear (bald, no beard, no band). `u` = feet per body height. */
export function headwear(a: Appearance, seed: number, u: number): THREE.BufferGeometry | null {
  const m = new Mesh();
  let s = seed >>> 0 || 1;
  const rnd = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const hair = new THREE.Color(a.hair.color);
  const band = a.band.kind !== "none";
  // The band rides on the forehead and dips toward the back of the head.
  const bandY = (az: number) => 0.9635 - 0.009 * (1 - Math.cos(az)) * 0.5;
  const half = a.band.kind === "thin" ? 0.0028 : 0.0095;
  /** Hair is squeezed where the band goes round. */
  const press = (az: number, y: number) => {
    if (!band) return 1;
    const d = y - bandY(az);
    // Big hair swells back out slowly above it and stays flatter below it.
    const big = a.hair.style === "afro" || a.hair.style === "curly" || a.hair.style === "twists";
    if (d > 0) return 1 - 0.86 * (1 - smooth((d - half * 0.75) / (big ? 0.012 : 0.006)));
    return (1 - 0.86 * (1 - smooth((-d - half * 0.75) / (big ? 0.022 : 0.006)))) * (big ? 0.72 : 1);
  };
  const style = a.hair.style;
  const sh = SHELL[style];
  if (sh) {
    const AZ = 44;
    const N = 20;
    const line = sh.low ? LINE_LOW : LINE;
    const max = (138 * Math.PI) / 180;
    const id: number[][] = [];
    const on: boolean[][] = [];
    for (let i = 0; i <= N; i++) {
      const el = (i / N) * max;
      id.push([]);
      on.push([]);
      for (let j = 0; j < AZ; j++) {
        const az = (j / AZ) * TAU;
        const at = spot(az, el, 0);
        const edge = around(az, line) + (sh.front ? Math.abs(Math.sin(az * 3 + seed)) * 0.002 : 0);
        const k = smooth((at[1] - edge + 0.002) / (style === "afro" ? 0.02 : 0.013));
        const high = smooth((at[1] - 0.945) / 0.035);
        let t = lerp(sh.side, sh.top * (band && style === "afro" ? 0.72 : 1), high);
        t += sh.bump * lump(at, sh.freq, (seed % 17) + 1);
        // Hair that is brushed forward stands up off the forehead.
        if (sh.front) t += sh.front * high * smooth(Math.cos(az));
        if (sh.around) t += 0.0016 * Math.sin(az * sh.around + Math.sin(el * 5) * 1.6);
        let dark = 1;
        if (sh.ridge) {
          // Rows run from the forehead to the nape, side by side across the head.
          const phi = Math.atan2(at[0], Math.max(0.004, at[1] - 0.915));
          const c = Math.abs(Math.sin(phi * 9 + (Math.floor(seed / 7) % 3)));
          t += sh.ridge * (c - 0.45);
          dark = 0.62 + 0.5 * c;
        } else dark = 0.86 + 0.24 * (0.5 + 0.5 * lump(at, sh.freq, (seed % 17) + 1));
        t *= press(az, at[1]);
        id[i]!.push(m.add(spot(az, el, k > 0.01 ? t * k + 0.0006 : -0.006), hair, dark));
        on[i]!.push(k > 0.01);
      }
    }
    for (let i = 0; i < N; i++)
      for (let j = 0; j < AZ; j++) {
        const n = (j + 1) % AZ;
        if (on[i]![j] || on[i]![n] || on[i + 1]![j] || on[i + 1]![n]) m.quad(id[i]![j]!, id[i + 1]![j]!, id[i + 1]![n]!, id[i]![n]!);
      }

    /** A lock that leaves the scalp, lies along it, then hangs. */
    const hang = (az: number, el: number, end: number, r: number, loose: number, flat = 1) => {
      const pts: V[] = [spot(az, el, sh.top * 0.5)];
      const out = sh.side + 0.0035 + rnd() * 0.004;
      const to = 1.62;
      for (let k = 1; k <= 2; k++) pts.push(spot(az, lerp(el, to, k / 2), out + 0.002));
      const w = pts[2]!;
      const drop = w[1] - end;
      const back = Math.cos(az) < 0.1;
      for (let k = 1; k <= 4; k++) {
        const f = k / 4;
        const y = w[1] - drop * f;
        // Below the jaw it has to go somewhere: down the back, or in front of the shoulder.
        const past = smooth((0.885 - y) / 0.04);
        const swing = loose * Math.sin(f * 3 + az * 5) * 0.004;
        pts.push([w[0] * (1 + 0.1 * f - (back ? 0.12 * past : 0.05 * past)) + swing, y, w[2] + (back ? -0.018 : 0.042) * past - (back ? 0.004 : 0) * f]);
      }
      m.lock(pts, r, r * (flat > 1 ? 0.5 : 0.8), hair, 0.9 + rnd() * 0.25, 5, flat);
    };
    /** A short lock that stands off the head and gives in to its weight. */
    const stand = (az: number, el: number, len: number, r: number, droop: number, color = hair) => {
      const a0 = spot(az, el, sh.top * 0.35);
      const d = dirOf(az + (rnd() - 0.5) * 0.5, clamp(el + (rnd() - 0.4) * 0.35, 0, 2));
      const pts: V[] = [a0];
      for (let k = 1; k <= 3; k++) {
        const f = k / 3;
        pts.push([a0[0] + d[0] * len * f, a0[1] + d[1] * len * f - droop * f * f * len, a0[2] + d[2] * len * f]);
      }
      m.lock(pts, r, r * 0.75, color, 0.85 + rnd() * 0.35, 5);
    };
    const each = (n: number, f: (az: number, el: number) => void) => {
      // Spread evenly over the part of the scalp that grows hair.
      for (let i = 0, got = 0; got < n && i < n * 4; i++) {
        const el = Math.acos(1 - ((i + 0.5) / (n * 2.1)) * 1.25);
        const az = i * 2.39996 + rnd() * 0.3;
        if (el > 2.1) break;
        const y = spot(az, el, 0)[1];
        if (y < around(az, line) + 0.006 || (band && Math.abs(y - bandY(az)) < half + 0.003)) continue;
        got++;
        f(az, el);
      }
    };
    if (style === "sponge") each(64, (az, el) => stand(az, el, 0.017 + rnd() * 0.006, 0.0048, 0.25));
    else if (style === "twists") each(74, (az, el) => stand(az, el, 0.03 + rnd() * 0.014, 0.0058, 0.75));
    else if (style === "rowtails") {
      const n = 7;
      for (let i = 0; i < n; i++) {
        const az = Math.PI + ((i - (n - 1) / 2) / n) * 2.5;
        hang(az, 1.5, 0.868 + rnd() * 0.012, 0.0043, 0.6);
      }
    } else if (style === "braids" || style === "dreads" || style === "longdreads") {
      const n = style === "braids" ? 30 : 34;
      const end = style === "braids" ? 0.893 : style === "dreads" ? 0.862 : 0.812;
      const r = style === "braids" ? 0.0046 : 0.0062;
      for (let i = 0; i < n; i++) {
        // All the way round but the face.
        const f = i / (n - 1);
        const az = lerp(0.62, TAU - 0.62, f) + (rnd() - 0.5) * 0.08;
        if (band && i % 4 === 0) continue;
        hang(az, 0.55 + rnd() * 0.5, end + (rnd() - 0.5) * 0.022 + (Math.cos(az) > 0.3 ? 0.012 : 0), r, 1);
      }
    } else if (style === "updreads") {
      const c = spot(Math.PI, 0.35, -0.002);
      for (let i = 0; i < 18; i++) {
        const az = i * 2.4;
        const w = 0.012 + rnd() * 0.03;
        const up = 0.045 + rnd() * 0.02;
        const pts: V[] = [c];
        for (let k = 1; k <= 4; k++) {
          const f = k / 4;
          pts.push([c[0] + Math.sin(az) * w * f * (1 + f), c[1] + up * Math.sin(f * 2.1), c[2] + Math.cos(az) * w * f * (1 + f)]);
        }
        m.lock(pts, 0.0048, 0.0036, hair, 0.85 + rnd() * 0.3);
      }
      for (let i = 0; i < 6; i++) hang(Math.PI + (i - 2.5) * 0.42, 1.4, 0.858 + rnd() * 0.015, 0.0044, 0.7);
    } else if (style === "long") {
      for (let i = 0; i < 22; i++) {
        const az = lerp(1.05, TAU - 1.05, i / 21);
        hang(az, 0.8, 0.866 + rnd() * 0.014, 0.0042, 0.4, 2.6);
      }
    }
  }

  // ── beard ───────────────────────────────────────────────────────────────
  const f = a.face.style;
  if (f === "full" || f === "huge") {
    const col = new THREE.Color(a.face.color);
    const T = f === "full" ? 0.0046 : 0.009;
    const chin = f === "full" ? 0.007 : 0.025;
    const UP: [number, number][] = [[0, 0.8925], [14, 0.894], [24, 0.9045], [40, 0.902], [62, 0.909], [82, 0.932], [90, 0.93]];
    const AZ = 26;
    const N = 12;
    const id: number[][] = [];
    const on: boolean[][] = [];
    for (let i = 0; i <= N; i++) {
      const el = lerp(1.35, 2.62, i / N);
      id.push([]);
      on.push([]);
      for (let j = 0; j <= AZ; j++) {
        const az = lerp(-1.6, 1.6, j / AZ);
        const at = spot(az, el, 0);
        const deg = Math.abs(az) * (180 / Math.PI);
        const k = smooth((around(az, UP) - at[1] + 0.001) / 0.008) * smooth((92 - deg) / 14) * smooth((2.66 - el) / 0.22);
        const front = smooth(Math.cos(az) * 1.6 - 0.5);
        const t = (T * (0.18 + 0.82 * front) + 0.0008 * lump(at, 520, 3)) * k;
        const v = spot(az, el, k > 0.02 ? t + 0.0005 : -0.005);
        // Length: it grows down and forward off the chin.
        const low = smooth((0.893 - at[1]) / 0.02) * front * k;
        v[1] -= chin * low;
        v[2] += chin * 0.35 * low;
        id[i]!.push(m.add(v, col, 0.85 + 0.25 * lump(at, 600, 5)));
        on[i]!.push(k > 0.02);
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < AZ; j++) if (on[i]![j] || on[i]![j + 1] || on[i + 1]![j] || on[i + 1]![j + 1]) m.quad(id[i]![j]!, id[i + 1]![j]!, id[i + 1]![j + 1]!, id[i]![j + 1]!);
  }

  // ── headband ────────────────────────────────────────────────────────────
  if (band) {
    const col = new THREE.Color(a.band.color);
    const AZ = 40;
    const prof: [number, number, number][] = [[-1.05, 0, 0.75], [-0.92, 0.0026, 0.95], [0, 0.0034, 1], [0.92, 0.0026, 0.97], [1.05, 0, 0.75]];
    const under = sh ? Math.min(0.0045, sh.side * 0.3 + 0.0005) : 0;
    const id: number[][] = [];
    for (const [q, out, k] of prof) {
      const row: number[] = [];
      for (let j = 0; j < AZ; j++) {
        const az = (j / AZ) * TAU;
        const y = bandY(az) + q * half;
        // Which way down from the crown reaches that height here?
        let el = 1;
        for (let n = 0; n < 5; n++) el = clamp(el + (spot(az, el, 0)[1] - y) / 0.05, 0.1, 2);
        row.push(m.add(spot(az, el, out * (a.band.kind === "thin" ? 0.55 : 1) + under), col, k));
      }
      id.push(row);
    }
    for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < AZ; j++) m.quad(id[i]![j]!, id[i]![(j + 1) % AZ]!, id[i + 1]![(j + 1) % AZ]!, id[i + 1]![j]!);
  }

  // ── goggles ─────────────────────────────────────────────────────────────
  if (a.goggles) {
    const col = new THREE.Color("#15171c");
    const box = (az: number, y: number): V => {
      let el = 1.5;
      for (let n = 0; n < 5; n++) el = clamp(el + (spot(az, el, 0)[1] - y) / 0.05, 0.1, 2.4);
      return spot(az, el, 0.0055);
    };
    for (const sd of [-1, 1]) {
      const ring: V[] = [];
      for (let k = 0; k <= 12; k++) {
        const q = (k / 12) * TAU;
        const sq = (v: number) => Math.sign(v) * Math.abs(v) ** 0.55;
        ring.push(box(sd * (0.36 + 0.24 * sq(Math.cos(q))), 0.934 + 0.0098 * sq(Math.sin(q))));
      }
      m.lock(ring, 0.0016, 0.0016, col, 1, 5);
      m.lock([box(sd * 0.6, 0.937), box(sd * 1.05, 0.938), box(sd * 1.6, 0.938)], 0.0018, 0.0018, col, 1, 5);
    }
    m.lock([box(-0.12, 0.937), box(0, 0.938), box(0.12, 0.937)], 0.0016, 0.0016, col, 1, 5);
  }
  return m.ix.length ? m.build(u) : null;
}
