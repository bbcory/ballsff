/** Shared pieces of the new player's drawing: his parts with his own face put on, and a sheet corners are added to. */
import * as THREE from "three";
import { JOINTS } from "./athlete-data";
import { BI, type Build, shaper } from "./athlete";

/** One part of him, in heights, standing as he was modelled. */
export interface Part {
  v: number;
  /** Before and after his own face. */
  rest: Float32Array;
  pos: Float32Array;
  nor: Float32Array;
  uv: Float32Array;
  ix: Uint16Array;
  bi: Uint8Array;
  bw: Uint8Array;
  ao: Uint8Array;
  /** Skin: lip, ear. Cloth: how far from an open edge, and from the side seam. */
  a: Uint8Array;
  b: Uint8Array;
}
export type V3 = [number, number, number];
export type Put = ReturnType<typeof shaper>;
/** What a corner is painted as. */
export const KIND = { skin: 0, eye: 1, kit: 2, shoe: 3, gear: 4, band: 5, rubber: 6, kitTop: 7, pants: 8, shell: 9, glass: 10 } as const;

/** How his head sits: how far down into his shoulders, how much bigger, how much thicker the neck. */
export const HEAD_SET = { drop: 0.0165, big: 1.035, wide: 1.13 };
const NECK_BONES = new Set([BI.head, BI.neck]);

export class Sheet {
  p: number[] = [];
  n: number[] = [];
  uv: number[] = [];
  bi: number[] = [];
  bw: number[] = [];
  k: number[] = [];
  r: number[] = [];
  ix: number[] = [];
  protected v = [0, 0, 0];
  constructor(protected put: Put) {}
  get size() {
    return this.p.length / 3;
  }
  /** `k` = four numbers 0…255, `r` = four free ones for the paint. */
  add(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number, bi: ArrayLike<number>, bw: ArrayLike<number>, at: number, k0: number, k1: number, k2: number, k3: number, r0 = 0, r1 = 0, r2 = 0, r3 = 0): number {
    let up = 0;
    for (let q = 0; q < 4; q++) if (NECK_BONES.has(bi[at + q]! as never)) up += bw[at + q]! / 255;
    if (up > 0 && y > 0.8) {
      // The neck is shortened between the shoulders and the jaw; everything above rides down with it.
      const k = up * smooth((y - 0.822) / 0.046);
      const h = up * smooth((y - 0.85) / 0.025);
      const w = 1 + (HEAD_SET.wide - 1) * up * smooth((y - 0.815) / 0.02) * (1 - smooth((y - 0.862) / 0.02));
      const s = 1 + (HEAD_SET.big - 1) * h;
      x *= s * w;
      z = 0.008 + (z - 0.008) * s * w;
      y = 0.866 + (y - 0.866) * (y > 0.866 ? s : 1) - HEAD_SET.drop * k;
    }
    this.put(x, y, z, bi, bw, at, this.v);
    this.p.push(this.v[0]!, this.v[1]!, this.v[2]!);
    this.n.push(nx, ny, nz);
    this.uv.push(u, w);
    this.bi.push(bi[at]!, bi[at + 1]!, bi[at + 2]!, bi[at + 3]!);
    this.bw.push(bw[at]!, bw[at + 1]!, bw[at + 2]!, bw[at + 3]!);
    this.k.push(k0, k1, k2, k3);
    this.r.push(r0, r1, r2, r3);
    return this.p.length / 3 - 1;
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("skinIndex", new THREE.Uint8BufferAttribute(this.bi, 4));
    g.setAttribute("skinWeight", new THREE.Uint8BufferAttribute(this.bw, 4, true));
    g.setAttribute("aK", new THREE.Uint8BufferAttribute(this.k, 4, true));
    g.setAttribute("aR", new THREE.Float32BufferAttribute(this.r, 4));
    g.setIndex(this.size > 65535 ? new THREE.Uint32BufferAttribute(this.ix, 1) : new THREE.Uint16BufferAttribute(this.ix, 1));
    return g;
  }
}

export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => {
  const k = clamp(t);
  return k * k * (3 - 2 * k);
};
export const curveAt = (pts: readonly (readonly [number, number])[], x: number) => {
  if (x <= pts[0]![0]) return pts[0]![1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i]![0]) return lerp(pts[i - 1]![1], pts[i]![1], (x - pts[i - 1]![0]) / (pts[i]![0] - pts[i - 1]![0]));
  return pts[pts.length - 1]![1];
};
/** A steady stream of made-up numbers. */
export const dice = (seed: number) => {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

/** Middle of the head. */
export const HC: V3 = [0, 0.938, 0.018];
const AZ = 48;
const EL = 24;
const EMAX = 2.7;
/** How far his skin is from the middle of his head, every way round: what hair, bands and goggles sit on. */
export class Skull {
  private d = new Float32Array(AZ * EL);
  constructor(skin: Part, round = false) {
    const n = new Float32Array(AZ * EL);
    for (let i = 0; i < skin.v; i++) {
      const [x, y, z] = [skin.pos[i * 3]!, skin.pos[i * 3 + 1]!, skin.pos[i * 3 + 2]!];
      if (y < 0.85 || skin.b[i]! > 60) continue;
      const [dx, dy, dz] = [x - HC[0], y - HC[1], z - HC[2]];
      const r = Math.hypot(dx, dy, dz);
      const e = (Math.acos(clamp(dy / r, -1, 1)) / EMAX) * (EL - 1);
      const a = ((Math.atan2(dx, dz) / (Math.PI * 2)) * AZ + AZ) % AZ;
      // Each point has a say in the four spots round it.
      for (const [ea, we] of [[Math.floor(e), 1 - (e % 1)], [Math.floor(e) + 1, e % 1]] as const)
        for (const [aa, wa] of [[Math.floor(a), 1 - (a % 1)], [(Math.floor(a) + 1) % AZ, a % 1]] as const) {
          if (ea >= EL) continue;
          const w = we * wa + 1e-5;
          this.d[ea * AZ + aa]! += r * w;
          n[ea * AZ + aa]! += w;
        }
    }
    for (let i = 0; i < n.length; i++) this.d[i] = n[i]! > 0.02 ? this.d[i]! / n[i]! : 0;
    // The crown is one spot; holes take their neighbours'.
    for (let round = 0; round < 12; round++) {
      const s = this.d.slice();
      for (let e = 0; e < EL; e++)
        for (let a = 0; a < AZ; a++) {
          if (s[e * AZ + a]) continue;
          let [t, k] = [0, 0];
          for (const [de, da] of [[0, 1], [0, AZ - 1], [1, 0], [-1, 0]] as const) {
            const v = e + de < 0 || e + de >= EL ? 0 : s[(e + de) * AZ + ((a + da) % AZ)]!;
            if (v) (t += v, k++);
          }
          if (k) this.d[e * AZ + a] = t / k;
        }
    }
    for (let a = 0, m = 0; a < AZ; a++) if ((m += this.d[a]! / AZ, a === AZ - 1)) this.d.fill(m, 0, AZ);
    // (A crown with few corners is made round again.)
    if (round)
      for (let e = 0; e < 5; e++) {
        const m = this.d.slice(Math.max(1, e) * AZ, Math.max(1, e) * AZ + AZ).reduce((a, b) => a + b, 0) / AZ;
        for (let a = 0; a < AZ; a++) this.d[e * AZ + a] = lerp(m, this.d[e * AZ + a]!, e / 5);
      }
  }
  at(az: number, el: number): number {
    const a = ((((az / (Math.PI * 2)) * AZ) % AZ) + AZ) % AZ;
    const e = clamp((el / EMAX) * (EL - 1), 0, EL - 1.001);
    const [a0, e0] = [Math.floor(a), Math.floor(e)];
    const q = (i: number, j: number) => this.d[i * AZ + (j % AZ)]!;
    return lerp(lerp(q(e0, a0), q(e0, a0 + 1), a - a0), lerp(q(e0 + 1, a0), q(e0 + 1, a0 + 1), a - a0), e - e0);
  }
  /** A place `off` above the skin: `az` round from the nose toward his left, `el` down from the crown. */
  spot(az: number, el: number, off = 0): V3 {
    const r = this.at(az, el) + off;
    const s = Math.sin(el);
    return [HC[0] + Math.sin(az) * s * r, HC[1] + Math.cos(el) * r, HC[2] + Math.cos(az) * s * r];
  }
  /** How far out something straight must stand, going that way, to clear him between two heights. */
  clear(az: number, y0: number, y1: number): number {
    let m = 0;
    for (let i = 0; i <= 5; i++) {
      const p = this.spot(az, this.down(az, lerp(y0, y1, i / 5)));
      m = Math.max(m, Math.hypot(p[0] - HC[0], p[2] - HC[2]));
    }
    return m;
  }
  /** How far down from the crown reaches that height, going that way. */
  down(az: number, y: number): number {
    let el = 1;
    for (let n = 0; n < 7; n++) el = clamp(el + (this.spot(az, el)[1] - y) / 0.05, 0.05, 2.6);
    return el;
  }
}

const HEAD4 = new Uint8Array([BI.head, 0, 0, 0]);
const ONE4 = new Uint8Array([255, 0, 0, 0]);
/** A tapered tube through some points, on the head (and handed to the chest as it hangs lower, if `loose`). */
export function tube(g: Sheet, pts: V3[], r: (u: number) => number, sides: number, k: [number, number, number, number], paint: [number, number, number, number], o: { flat?: number; loose?: boolean; cap?: boolean; side?: V3 } = {}) {
  const n = pts.length;
  const t = new THREE.Vector3();
  const s = new THREE.Vector3(...(o.side ?? [1, 0, 0]));
  const q = new THREE.Vector3();
  let prev = -1;
  let along = 0;
  const bw = new Uint8Array(4);
  const bi = new Uint8Array([BI.head, BI.chest, 0, 0]);
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(n - 1, i + 1)]!;
    const p = pts[i]!;
    if (i) along += Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1], p[2] - pts[i - 1]![2]);
    t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    // The side it had, kept square to the way it goes now (no sudden twists).
    s.addScaledVector(t, -s.dot(t));
    if (s.lengthSq() < 1e-6) s.set(t.y, -t.x, 0.01);
    s.normalize();
    q.crossVectors(t, s);
    const u = i / (n - 1);
    const rr = r(u);
    if (o.loose) {
      const low = smooth((0.872 - p[1]) / 0.05) * 0.7;
      bw[1] = Math.round(low * 255);
      bw[0] = 255 - bw[1]!;
    }
    const base = g.size;
    for (let j = 0; j <= sides; j++) {
      const f = (j / sides) * Math.PI * 2;
      const [c, d] = [Math.cos(f), Math.sin(f)];
      const [x, y] = [c * rr * (o.flat ?? 1), d * rr];
      g.add(p[0] + s.x * x + q.x * y, p[1] + s.y * x + q.y * y, p[2] + s.z * x + q.z * y, s.x * c + q.x * d, s.y * c + q.y * d, s.z * c + q.z * d, j / sides, along / Math.max(1e-5, r(0.3)), o.loose ? bi : HEAD4, o.loose ? bw : ONE4, 0, Math.round(u * 255), k[1], k[2], k[3], ...paint);
    }
    if (prev >= 0) for (let j = 0; j < sides; j++) g.ix.push(prev + j, prev + j + 1, base + j + 1, prev + j, base + j + 1, base + j);
    prev = base;
  }
  if (o.cap !== false) for (let j = 1; j + 1 < sides; j++) g.ix.push(prev, prev + j, prev + j + 1);
}

// ── along an arm ────────────────────────────────────────────────────────────

const J = JOINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z));
const limb = (s: "p" | "n") => {
  const [S, E, W] = [J[BI[`arm${s}`]]!, J[BI[`fore${s}`]]!, J[BI[`hand${s}`]]!];
  const [u, f] = [E.clone().sub(S), W.clone().sub(E)];
  const [lu, lf] = [u.length(), f.length()];
  return { S, E, u: u.normalize(), f: f.normalize(), lu, lf, m: u.clone().add(f).normalize() };
};
const ARMS = { p: limb("p"), n: limb("n") };
const _v = new THREE.Vector3();
/** Down his arm from the shoulder: elbow 0.168, wrist 0.32, whatever way it was modelled. */
export function downArm(x: number, y: number, z: number): number {
  const a = x > 0 ? ARMS.p : ARMS.n;
  _v.set(x, y, z).sub(a.S);
  const up = (_v.dot(a.u) / a.lu) * 0.168;
  _v.set(x, y, z).sub(a.E);
  const lo = 0.168 + (_v.dot(a.f) / a.lf) * 0.152;
  return lerp(up, lo, smooth(_v.dot(a.m) / 0.05 + 0.5));
}
/** Across the fingers, from the middle of the hand (toward the thumb is +). */
export function acrossHand(x: number, y: number, z: number): number {
  return Math.abs(x) * -0.40 + 0.3195 * 0.40 + (y - 0.5875) * 0.43 + (z - 0.1705) * 0.81;
}
export type { Build };
