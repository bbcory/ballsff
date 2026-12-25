/**
 * The arcade player (docs/arcade-style.md), behind `arcadeOn()`: one man made from clay (scripts/athlete/arcade) on the same
 * 25 joints, with every face and body slider the creator has. He is one mesh and one draw: skin, eyes, solid hair, uniform,
 * gear and shoes, painted by one shader from where a place is on the resting man, so edges are always crisp. hero.ts hands
 * over to this file; everything that uses players stays the same. Colors here are paint, not app theme. Lengths are heights.
 */
import * as THREE from "three";
import { type Athlete, BI, fingerSkin, hostOf, shaper } from "./athlete";
import { ARCADE_FILES, ARCADE_LEVELS, ARCADE_SHAPES, ARCADE_UP as UP } from "./arcade-data";
import type { FootballKit } from "./hero-football";
import type { HeroSpec, Kit } from "./hero";
import { bandOf, sockTop, tailor, wearGear } from "./hero-gear";
import { HAIR_GLSL, hairMap, type HairMap, LIP_Y, locks, mapUniforms } from "./hero-hair";
import { fleshOf, type HairDef, heroOf, weightsOf } from "./hero-look";
import {
  clamp,
  HC,
  KIND,
  lerp,
  type Part,
  type Put,
  Sheet,
  Skull,
  smooth,
  type V3,
} from "./hero-mesh";

type Level = 0 | 1 | 2;
interface Shaped extends Part {
  shapes: { at: Uint16Array; d: Int8Array; k: number }[];
}
type Parts = Record<string, Shaped>;
const men: (Parts | undefined)[] = [];
/** Football's own parts (pads, pants, helmet), three levels of them. */
const pads: (Parts | undefined)[] = [];
const waits: (Promise<void> | undefined)[] = [];
export const arcadeReady = (level: Level = 1, football = false) =>
  !!men[level] && (!football || !!pads[level]);
export const loadArcade = (level: Level = 1, football = false): Promise<void> =>
  Promise.all([load(level, false), football ? load(level, true) : null]).then(() => undefined);
function load(level: Level, football: boolean): Promise<void> {
  const n = level + (football ? 3 : 0);
  return (waits[n] ??= Promise.all([
    fetch(`/rebuild-data/arcade/${ARCADE_FILES[n]}`).then((r) =>
      r.ok ? r.arrayBuffer() : Promise.reject(new Error(`arcade ${r.status}`)),
    ),
    // The letters on his shirt.
    typeof document === "undefined"
      ? null
      : document.fonts?.load(`700 40px "Barlow Condensed"`).catch(() => null),
  ])
    .then(([b]) => void ((football ? pads : men)[level] = decode(b, n)))
    .catch((e) => {
      waits[n] = undefined;
      throw e;
    }));
}
function decode(bin: ArrayBuffer, level: number): Parts {
  const out: Parts = {};
  for (const [name, { v, t, at, m }] of Object.entries(ARCADE_LEVELS[level]!)) {
    let o = at;
    const cut = (n: number) => bin.slice(o, (o += n));
    const rest = Float32Array.from(new Int16Array(cut(v * 6)), (x) => x / 30000);
    const uv = Float32Array.from(new Int16Array(cut(v * 4)), (x) => x / 20000);
    const ix = new Uint16Array(cut(t * 6));
    const nor = Float32Array.from(new Int8Array(cut(v * 3)), (x) => x / 127);
    const d: Shaped = {
      v,
      rest,
      pos: rest,
      nor,
      uv,
      ix,
      bi: new Uint8Array(cut(v * 4)),
      bw: new Uint8Array(cut(v * 4)),
      ao: new Uint8Array(cut(v)),
      a: new Uint8Array(cut(v)),
      b: new Uint8Array(cut(v)),
      shapes: [],
    };
    if (m !== undefined) {
      o = m;
      for (let k = 0; k < ARCADE_SHAPES.length; k++) {
        const [cnt] = new Uint32Array(cut(4));
        const [s] = new Float32Array(cut(4));
        const ids = new Uint16Array(cut(cnt! * 2));
        d.shapes.push({ at: ids, d: new Int8Array(cut(cnt! * 3)), k: s! / 127 });
        o += (4 - ((o - m) % 4)) % 4;
      }
    }
    if (name === "skin") fingerSkin(v, (i, k) => rest[i * 3 + k]!, d.bi, d.bw, "arcade");
    out[name] = d;
  }
  return out;
}
/** The part with his own face and build. */
function shaped(d: Shaped, w: Partial<Record<string, number>>): Part {
  const pos = d.rest.slice();
  let any = false;
  ARCADE_SHAPES.forEach((k, n) => {
    const v = w[k];
    const s = d.shapes[n];
    if (!v || !s?.at.length) return;
    any = true;
    const f = s.k * v;
    for (let j = 0; j < s.at.length; j++) {
      const i = s.at[j]! * 3;
      pos[i] = pos[i]! + s.d[j * 3]! * f;
      pos[i + 1] = pos[i + 1]! + s.d[j * 3 + 1]! * f;
      pos[i + 2] = pos[i + 2]! + s.d[j * 3 + 2]! * f;
    }
  });
  if (!any) return d;
  const [n0, n1] = [new Float32Array(d.v * 3), new Float32Array(d.v * 3)];
  for (const [p, n] of [
    [d.rest, n0],
    [pos, n1],
  ] as const)
    for (let t = 0; t < d.ix.length; t += 3) {
      const [a, b, c] = [d.ix[t]! * 3, d.ix[t + 1]! * 3, d.ix[t + 2]! * 3];
      const [ux, uy, uz, vx, vy, vz] = [
        p[b]! - p[a]!,
        p[b + 1]! - p[a + 1]!,
        p[b + 2]! - p[a + 2]!,
        p[c]! - p[a]!,
        p[c + 1]! - p[a + 1]!,
        p[c + 2]! - p[a + 2]!,
      ];
      const q = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      for (const i of [a, b, c]) for (let k = 0; k < 3; k++) n[i + k]! += q[k]!;
    }
  // The smooth shading he was made with, turned as much as the surface under it turned.
  const nor = d.nor.slice();
  for (let i = 0; i < d.v * 3; i += 3) {
    const l0 = Math.hypot(n0[i]!, n0[i + 1]!, n0[i + 2]!);
    const l1 = Math.hypot(n1[i]!, n1[i + 1]!, n1[i + 2]!);
    if (!l0 || !l1) continue;
    const q = [0, 1, 2].map((k) => d.nor[i + k]! + n1[i + k]! / l1 - n0[i + k]! / l0);
    const l = Math.hypot(q[0]!, q[1]!, q[2]!) || 1;
    for (let k = 0; k < 3; k++) nor[i + k] = q[k]! / l;
  }
  return { ...d, pos, nor };
}

// ── what a corner is painted as (after hero-mesh's KIND) ────────────────────
const K = {
  ...KIND,
  hair: 20,
  tie: 21,
  beard: 22,
  shorts: 23,
  sock: 24,
  fshirt: 25,
  fpants: 26,
  helmet: 27,
  cage: 28,
} as const;

/** His parts, put together. Hair and what he wears on his head are made round the old head's place and ride up to his. */
class Pile extends Sheet {
  mode: "raw" | "head" | "hair" = "raw";
  override add(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    w: number,
    bi: ArrayLike<number>,
    bw: ArrayLike<number>,
    at: number,
    k0: number,
    k1: number,
    k2: number,
    k3: number,
    r0 = 0,
    r1 = 0,
    r2 = 0,
    r3 = 0,
  ): number {
    if (this.mode !== "raw") {
      let h = 0;
      for (let q = 0; q < 4; q++) if (bi[at + q] === BI.head) h += bw[at + q]! / 255;
      y += UP * h;
      if (this.mode === "hair" && k3 < K.hair) k3 = k3 === 3 ? K.tie : K.hair;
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
}

// ── hair: solid, chunky ─────────────────────────────────────────────────────

const HEAD4 = new Uint8Array([BI.head, 0, 0, 0]);
const ONE4 = new Uint8Array([255, 0, 0, 0]);
const rad = Math.PI / 180;
const lineAt = (m: HairMap, az: number, k: "x" | "y" | "z") => {
  const f = clamp(az / 5, 0, 35.99);
  const i = Math.floor(f);
  return lerp(m.lines[i]![k], m.lines[i + 1]![k], f - i);
};
/** The same hair ids, made fat enough to read from across the court. */
function bold(h: HairDef): HairDef {
  const l = h.locks;
  const o = { ...h };
  if (h.card) {
    const pony = h.card === "ponytail01";
    o.len = 0.012;
    o.side = 0.9;
    o.comb = 1;
    o.way = pony || h.v === "swept" ? "back" : "side";
    if (pony) o.locks = { n: 12, len: 0.12, r: 0.0085, go: "pony" };
    else if (h.v === "long") o.locks = { n: 30, len: 0.13, r: 0.0105, go: "ribbon" };
    else {
      [o.len, o.tuft, o.side] = [h.v === "messy" ? 0.022 : 0.02, 1, 1.25];
      if (h.v === "messy") o.comb = 0;
    }
    delete o.card;
  } else if (l)
    o.locks = {
      ...l,
      n: Math.round(l.n * (l.go === "stand" ? 0.5 : l.go === "hang" ? 0.55 : 0.75)),
      r: l.r * (l.go === "stand" ? 1.75 : 1.6),
    };
  return o;
}
function mop(
  g: Pile,
  sk: Skull,
  rest: Skull,
  m: HairMap,
  h: HairDef,
  level: Level,
  seed: number,
  band: ReturnType<typeof bandOf>,
) {
  const [A, E] = [
    [84, 40],
    [52, 24],
    [26, 13],
  ][level]!;
  const L0 = h.locks
    ? 0.0045
    : h.len < 0.003
      ? 0.0018
      : h.len < 0.0075
        ? 0.0052
        : h.len * 0.92 + 0.0035;
  const curly = (h.curl ?? 0) >= 0.8 && h.len > 0.0075 && !h.flat && !h.locks && !h.pat;
  // Curls are round lumps spread evenly over his head.
  const lumps: V3[] = [];
  const big = clamp(0.2 + L0 * 5, 0.22, 0.36) * (0.8 + 0.5 * (h.tuft ?? 0.4));
  if (curly)
    for (let i = 0, n = Math.round(9 / (big * big)); i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n;
      const r = Math.sqrt(1 - y * y);
      lumps.push([Math.cos(i * 2.39996 + seed) * r, y, Math.sin(i * 2.39996 + seed) * r]);
    }
  const P: (V3 | null)[] = [];
  const grown: number[] = [];
  const S0: V3[] = [];
  // Every column ends exactly on the hairline, so its edge is as clean as the paint's.
  const ends: number[] = [];
  for (let a = 0; a <= A!; a++) {
    const az = (a / A!) * Math.PI * 2 - Math.PI;
    ends.push(h.strip ? 2.2 : Math.min(1.98, rest.down(az, lineAt(m, Math.abs(az) / rad, "x"))));
  }
  // (Behind the ears the neck starts: no column may drop far below its neighbours.)
  if (!h.strip)
    for (let round = 0; round < 3; round++) {
      const was = ends.slice();
      for (let a = 0; a <= A!; a++) {
        const near = [-3, -2, -1, 1, 2, 3]
          .map((k) => was[(a + k + A!) % A!]!)
          .sort((x, y) => x - y);
        ends[a] = Math.min(was[a]!, near[2]! + 0.09);
      }
    }
  for (let e = 0; e <= E!; e++)
    for (let a = 0; a <= A!; a++) {
      const az = (a / A!) * Math.PI * 2 - Math.PI;
      const t = Math.min(1, e / (E! - 1));
      const el = ends[a]! * (1 - (1 - t) ** 1.35);
      const s = sk.spot(az, el);
      const s1 = rest.spot(az, el);
      const deg = Math.abs(az) / rad;
      const d = s1[1] - lineAt(m, deg, "x");
      const dir: V3 = [Math.sin(az) * Math.sin(el), Math.cos(el), Math.cos(az) * Math.sin(el)];
      const yy = s[1] + 0.012 * smooth(-s[2] / 0.05);
      const high = smooth((s[1] - 0.942) / 0.036);
      let L =
        L0 *
        (m.fade.x > 0
          ? lerp(0.14, 1, smooth((yy - m.fade.x) / (m.fade.y - m.fade.x)))
          : lerp((h.side ?? 1) * 0.72, 1, high));
      let deep = 1;
      if (curly) {
        let best = -1;
        for (const q of lumps) best = Math.max(best, q[0] * dir[0] + q[1] * dir[1] + q[2] * dir[2]);
        const x = Math.acos(clamp(best, -1, 1)) / big;
        const c = Math.sqrt(Math.max(0, 1 - Math.min(1, x * x * 1.05)));
        L = L * (0.62 + 0.46 * c) + 0.0035 * c;
        deep = 0.35 + 0.65 * c;
      } else if (h.comb && h.len > 0.006) {
        // Combed: broad ridges running the way it goes, and more of it where it ends.
        const across = h.way === "side" ? s[2] * 62 + s[1] * 18 : s[0] * 72;
        const c = Math.abs(Math.cos(across)) ** 0.7;
        L *= 0.78 + 0.34 * c;
        deep = 0.45 + 0.55 * c;
        if (h.way === "front")
          L *= 1 + 0.55 * smooth((Math.cos(az) - 0.35) / 0.5) * smooth((el - 0.5) / 0.5);
        if (h.way === "back")
          L *= 1 + 0.3 * smooth((Math.cos(az) - 0.3) / 0.5) * smooth((1.3 - el) / 0.5);
        if (h.way === "side") L *= 1 + 0.55 * smooth((s[0] + 0.02) / 0.05) * high;
      } else if ((h.tuft ?? 0) > 0.8)
        L *= 0.75 + 0.45 * Math.abs(Math.sin(az * 5 + el * 3)) * Math.abs(Math.cos(el * 6));
      L = lerp(L0, L, smooth((el - 0.05) / 0.4));
      if (h.pat === "rows") {
        const c = Math.abs(Math.sin(Math.atan2(s[0], Math.max(0.004, s[1] - 0.915)) * 9));
        L = 0.0012 + 0.0068 * Math.sqrt(c);
        deep = 0.3 + 0.7 * c;
      }
      let [dx, dy, dz] = dir;
      if (h.flat) {
        const k = smooth((s[1] - 0.945) / 0.03);
        [dx, dy, dz] = [dx * lerp(1, 0.1, k), lerp(dy, 1, k), dz * lerp(1, 0.1, k)];
        if (k > 0.05) L = lerp(L, Math.max(0.002, h.flat + 0.012 - s[1]), k);
      }
      if (band) {
        const by = s[1] - band.y(az);
        if (Math.abs(by) < band.half + 0.003) L = Math.min(L, 0.0012);
        else L *= 0.45 + 0.55 * smooth((Math.abs(by) - band.half) / 0.016);
      }
      if (h.strip) L *= Math.sqrt(clamp(1 - (s1[0] / (h.strip * 1.35)) ** 2));
      // A thick round edge at the hairline, then straight down into the skin.
      const k = clamp(((ends[a]! - el) * 0.08) / Math.min(0.012, 0.004 + L * 0.35));
      const out =
        e === E! || (h.strip && (L < 0.0012 || d < 0.004))
          ? h.strip
            ? -0.008
            : -0.0025
          : Math.max(0.0012, (L + 0.0006) * (0.5 + 0.5 * Math.sqrt(1 - (1 - k) * (1 - k))));
      grown.push(out > 0 ? deep : e === E! && !h.strip ? 0.5 : 0);
      S0.push(s1);
      P.push([s[0] + dx * out, s[1] + dy * out, s[2] + dz * out]);
    }
  const W = A! + 1;
  const base = g.size;
  const N = new Float32Array(P.length * 3);
  const tri: number[] = [];
  for (let e = 0; e < E!; e++)
    for (let a = 0; a < A!; a++) {
      const [i, j, k, l] = [e * W + a, e * W + a + 1, (e + 1) * W + a + 1, (e + 1) * W + a];
      if (h.strip && !grown[i] && !grown[j] && !grown[k] && !grown[l]) continue;
      tri.push(i, l, k, i, k, j);
    }
  for (let t = 0; t < tri.length; t += 3) {
    const [p, q, r] = [P[tri[t]!]!, P[tri[t + 1]!]!, P[tri[t + 2]!]!];
    const [u, v] = [
      [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
      [r[0] - p[0], r[1] - p[1], r[2] - p[2]],
    ] as const;
    const c = [
      u[1]! * v[2]! - u[2]! * v[1]!,
      u[2]! * v[0]! - u[0]! * v[2]!,
      u[0]! * v[1]! - u[1]! * v[0]!,
    ];
    for (let z = 0; z < 3; z++) for (let x = 0; x < 3; x++) N[tri[t + z]! * 3 + x]! += c[x]!;
  }
  // The seam at the back, and the crown.
  for (let e = 0; e <= E!; e++)
    for (let x = 0; x < 3; x++)
      N[e * W * 3 + x] = N[(e * W + A!) * 3 + x] = N[e * W * 3 + x]! + N[(e * W + A!) * 3 + x]!;
  for (let a = 0; a < W; a++) N.set([0, 1, 0], a * 3);
  P.forEach((p, i) => {
    const l = Math.hypot(N[i * 3]!, N[i * 3 + 1]!, N[i * 3 + 2]!) || 1;
    const r = Math.hypot(p![0] - HC[0], p![1] - HC[1], p![2] - HC[2]);
    g.add(
      p![0],
      p![1],
      p![2],
      N[i * 3]! / l,
      N[i * 3 + 1]! / l,
      N[i * 3 + 2]! / l,
      0,
      0,
      HEAD4,
      ONE4,
      0,
      clamp(smooth((r - 0.078) / 0.03)) * 200,
      Math.round(grown[i]! * 255),
      255,
      K.hair,
      S0[i]![0],
      S0[i]![1],
      S0[i]![2],
      1,
    );
  });
  for (const i of tri) g.ix.push(base + i);
}
/** How much beard grows at a place on the resting head (the paint's `beardAt`, for shapes). */
function beardOn(m: HairMap, x: number, y: number, z: number, lip: number): number {
  if (z < 0) return 0;
  const az = Math.abs(Math.atan2(x, z - HC[2])) / rad;
  const b =
    smooth((lineAt(m, az, "y") - y) / 0.004 + 0.3) *
    smooth((y - lineAt(m, az, "z")) / 0.006 + 0.4) *
    (1 - smooth((az - 78) / 8));
  const u = m.mus
    ? (1 - smooth((az - m.mus - 3) / 5)) *
      smooth((y - LIP_Y - 0.001) / 0.003) *
      (1 - smooth((y - LIP_Y - 0.0085) / 0.0045))
    : 0;
  return Math.max(b, u) * clamp(1 - lip * 2.2);
}
function whiskers(g: Pile, skin: Part, m: HairMap) {
  const b = m.b;
  const L = 0.0022 + b.len * 0.95;
  const on = new Float32Array(skin.v);
  for (let i = 0; i < skin.v; i++)
    if (skin.rest[i * 3 + 1]! > 0.86)
      on[i] = beardOn(
        m,
        skin.rest[i * 3]!,
        skin.rest[i * 3 + 1]! - UP,
        skin.rest[i * 3 + 2]!,
        skin.a[i]! / 255,
      );
  const ids = new Map<number, number>();
  for (let t = 0; t < skin.ix.length; t += 3) {
    const tri = [skin.ix[t]!, skin.ix[t + 1]!, skin.ix[t + 2]!];
    if (Math.max(on[tri[0]!]!, on[tri[1]!]!, on[tri[2]!]!) < 0.02) continue;
    for (const i of tri) {
      let n = ids.get(i);
      if (n === undefined) {
        const [x, y, z] = [skin.pos[i * 3]!, skin.pos[i * 3 + 1]!, skin.pos[i * 3 + 2]!];
        const low = smooth((LIP_Y + UP - 0.006 - y) / 0.018) * smooth((z - 0.02) / 0.03);
        const k = on[i]!;
        const o = L * (0.75 + 0.5 * low) * Math.sqrt(k) - 0.0016 * (1 - k);
        const c =
          (b.chin ?? 0) *
          low *
          k *
          (b.v === "ducktail" ? 1 - 0.7 * smooth(Math.abs(x) / 0.022) : 1);
        n = g.add(
          x + skin.nor[i * 3]! * o - (b.v === "ducktail" ? x * 0.4 * low * k : 0),
          y + skin.nor[i * 3 + 1]! * o - c * 1.3,
          z + skin.nor[i * 3 + 2]! * o + c * 0.35,
          skin.nor[i * 3]!,
          skin.nor[i * 3 + 1]!,
          skin.nor[i * 3 + 2]!,
          0,
          0,
          skin.bi,
          skin.bw,
          i * 4,
          0,
          255,
          255,
          K.beard,
          skin.rest[i * 3]!,
          skin.rest[i * 3 + 1]! - UP,
          skin.rest[i * 3 + 2]!,
          0,
        );
        ids.set(i, n);
      }
      g.ix.push(n);
    }
  }
}

// ── the paint ───────────────────────────────────────────────────────────────

/** Thickness, arch, half length, tilt of each pair of brows (BROWS in hero-look.ts), in thousandths. */
const BROW: [number, number, number, number][] = [
  [5, 0.4, 19.5, 120],
  [5, 2.2, 19.5, 90],
  [4.8, 4, 19.5, 90],
  [4.6, 5.6, 19, 70],
  [2.9, 1.6, 18.5, 110],
  [2.9, 4, 19, 90],
  [6.2, 1.2, 20.5, 120],
  [5.4, 4.4, 17.5, -10],
  [7.6, 1.4, 21.5, 130],
  [5.6, 1.4, 20.5, 260],
  [2.4, 2.6, 17.5, 80],
  [5.3, 1.6, 20, 150],
];
const SOFT = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  "reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );",
  // One clean step from light to shade, a little soft and red on skin.
  `float nl = dot( geometryNormal, directLight.direction );
   vec3 wrap = vec3( 0.16, 0.07, 0.05 ) * isSkin;
   vec3 soft = mix( max( vec3( 0.0 ), vec3( nl ) ), smoothstep( vec3( -0.03 ) - wrap, vec3( 0.26 ), vec3( nl ) ) * 0.88, 0.74 );
   reflectedLight.directDiffuse += soft * directLight.color * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );`,
);
const PLACES = ["armL", "armR", "legL", "legR", "neck", "chest"] as const;
interface Paint {
  football?: FootballKit | undefined;
  skin: string;
  map: HairMap;
  hair: string;
  tips: string | undefined;
  beard: string;
  brow: { style: number; color?: string; cut?: string };
  eye: string;
  marks: Record<string, number>;
  ink: Record<string, string>;
  kit: Kit;
}
const GLSL = `
varying vec4 vK; varying vec4 vR; flat varying int vKind; float isSkin = 0.0;
uniform sampler2D kitT; uniform vec3 toneC, lipC, hairC, tipC, beardC, browC, irisC, edgeC, bodyC, inkC, shoeC, accentC, soleC, sockC; uniform vec4 browK, markK; uniform vec3 rootK; uniform float cutK, gloveOn; uniform vec3 gloveC, pantsC, stripeC, cageC; uniform sampler2D shellT; uniform int sideK; uniform int inkOn[6];
${HAIR_GLSL}
float aa( float d ) { float w = max( fwidth( d ) * 0.75, 1e-5 ); return 1.0 - smoothstep( -w, w, d ); }
float h1( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
// Bold flat tattoos, drawn from round (0..1) and along (heights).
float tat( int k, float u, float v ) {
  // A mixed sleeve is a piece of each, one under the other.
  if ( k == 0 ) { float p = v / 0.062; if ( abs( fract( p ) - 0.5 ) > 0.465 ) return 1.0; int i = int( mod( floor( p ), 4.0 ) ); k = i == 0 ? 5 : i == 1 ? 2 : i == 2 ? 1 : 3; }
  float w = u * 4.0; float r = v * 44.0;
  if ( k == 1 ) { float z = abs( fract( w ) - 0.5 ); float b = fract( r * 0.5 ); return max( aa( abs( b - 0.5 ) - 0.10 - 0.18 * z ), aa( abs( fract( r * 0.5 + 0.5 ) - 0.5 ) - 0.05 ) ); }
  if ( k == 2 ) { vec2 c = vec2( w, r * 0.8 ); vec2 i = floor( c ); vec2 f = fract( c ) - 0.5; float a = atan( f.y, f.x ); return aa( length( f ) - ( 0.20 + 0.10 * cos( a * 5.0 ) ) * step( 0.35, h1( i ) ) ); }
  if ( k == 3 ) { vec2 c = vec2( w + 0.5 * mod( floor( r * 0.9 ), 2.0 ), r * 0.9 ); vec2 f = abs( fract( c ) - 0.5 ); float d = f.x + f.y; return max( aa( abs( d - 0.38 ) - 0.07 ), aa( d - 0.14 ) ); }
  if ( k == 4 ) { vec2 c = vec2( w * 0.7, r * 0.45 + 0.25 * mod( floor( w * 0.7 ), 2.0 ) ); vec2 f = fract( c ) - 0.5; float q = abs( f.x ) - 0.30 * ( 0.5 - abs( f.y ) ) * 2.0; return aa( q ) * ( 1.0 - 0.8 * aa( abs( abs( f.x ) - 0.4 * fract( f.y * 6.0 ) * 0.4 ) - 0.03 ) ); }
  if ( k == 5 ) { vec2 c = vec2( w * 0.75, r * 0.6 ); vec2 f = fract( c ) - 0.5; float a = atan( f.y, f.x ); float d = length( f ); return max( aa( abs( d - 0.32 - 0.05 * cos( a * 6.0 ) ) - 0.05 ), aa( abs( fract( d * 5.0 + a / 6.283 ) - 0.5 ) - 0.13 ) * step( d, 0.26 ) ); }
  float m = sin( w * 6.283 / 6.0 * 2.0 + sin( r * 0.9 ) * 1.6 ) + sin( r * 1.3 + w ); return aa( abs( m ) - 0.42 );
}
float downArm( vec3 r ) { vec3 q = vec3( abs( r.x ), r.yz ); vec3 W = vec3( 0.29351, 0.62271, 0.12442 ), E = vec3( 0.21678, 0.69682, 0.01332 ); return dot( q - W, normalize( W - E ) ); }
float inkAt( vec3 r ) {
  vec3 q = vec3( abs( r.x ), r.yz ); int s = r.x > 0.0 ? 0 : 1;
  if ( q.y < 0.40 && q.x < 0.2 ) { int k = inkOn[ 2 + s ]; return k < 0 ? 0.0 : tat( k, atan( r.z - 0.012, q.x - mix( 0.110, 0.080, ( q.y - 0.042 ) / 0.26 ) ) / 6.283 + 0.5, q.y ); }
  vec3 S = vec3( 0.11455, 0.81148, 0.01148 ), W = vec3( 0.29351, 0.62271, 0.12442 ), E = vec3( 0.21678, 0.69682, 0.01332 );
  float along = dot( q - S, normalize( E - S ) );
  if ( q.x > 0.118 && along > 0.0 && q.y < 0.86 ) {
    int k = inkOn[ s ]; if ( k < 0 ) return 0.0;
    vec3 u = normalize( E - S ), v = normalize( W - E ); float t = smoothstep( -0.02, 0.02, dot( q - E, normalize( u + v ) ) ); vec3 ax = normalize( mix( u, v, t ) ); vec3 o = q - mix( S + u * along, E + v * dot( q - E, v ), t );
    vec3 a1 = normalize( cross( ax, vec3( 0.0, 0.0, 1.0 ) ) ), a2 = cross( ax, a1 ); float d = mix( along, 0.1535 + dot( q - E, v ), t ); return d > 0.272 ? 0.0 : tat( k, atan( dot( o, a2 ), dot( o, a1 ) ) / 6.283 + 0.5, d );
  }
  if ( q.y > 0.848 && q.y < 0.886 ) { int k = inkOn[ 4 ]; return k < 0 ? 0.0 : tat( k, atan( r.x, r.z + 0.01 ) / 6.283 + 0.5, r.y ); }
  if ( q.y <= 0.848 && q.y > 0.6 ) { int k = inkOn[ 5 ]; return k < 0 ? 0.0 : tat( k, r.x * 1.6 + 0.5, r.y ); }
  return 0.0;
}`;
const PAINT = `
int kind = vKind; float rough = 0.62; vec3 col; float rimK = 1.0; vec3 q = vec3( vR.x, vR.y - ${UP.toFixed(4)}, vR.z ); float ax = abs( vR.x );
float open = mix( 0.74, 1.0, smoothstep( 0.15, 0.95, vK.x ) );
if ( kind == 0 ) {
  isSkin = 1.0; float ear = vK.z; float ml = ax / 0.0275; float my = q.y - 0.8983 - 0.0021 * ml; float lip = aa( abs( my ) - 0.0090 * sqrt( max( 0.0, 1.0 - ml * ml ) ) * ( my > 0.0 ? 0.86 - 0.30 * exp( - ml * ml * 40.0 ) : 1.0 ) ) * step( 0.05, q.z ) * step( ml, 1.0 );
  col = mix( toneC, lipC, lip );
  col *= 1.0 - 0.62 * aa( abs( my + 0.0006 ) - 0.00075 ) * step( ax, 0.0265 ) * step( 0.05, q.z );
  float face = smoothstep( 0.866, 0.876, q.y ) * step( 0.02, q.z );
  // Warm cheeks, nose and ears: one soft tint each.
  float warm = exp( - dot( ( vec3( ax, q.yz ) - vec3( 0.043, 0.921, 0.050 ) ) * vec3( 48.0, 62.0, 30.0 ), ( vec3( ax, q.yz ) - vec3( 0.043, 0.921, 0.050 ) ) * vec3( 48.0, 62.0, 30.0 ) ) ) + 0.7 * exp( - dot( ( q - vec3( 0.0, 0.922, 0.095 ) ) * 75.0, ( q - vec3( 0.0, 0.922, 0.095 ) ) * 75.0 ) ) + 0.6 * ear;
  col *= mix( vec3( 1.0 ), vec3( 1.10, 0.82, 0.76 ), clamp( warm, 0.0, 1.0 ) * ( 0.42 + 0.58 * markK.z ) );
  if ( face > 0.0 && markK.x + markK.y > 0.0 ) {
    vec2 c = vec2( q.x, q.y ) * 190.0; vec2 h = vec2( h1( floor( c ) ), h1( floor( c ) + 7.0 ) ); float band = exp( - pow( ( q.y - 0.927 ) / 0.013, 2.0 ) );
    col *= mix( 1.0, 0.66, aa( length( fract( c ) - 0.5 - ( h - 0.5 ) * 0.5 ) - 0.20 ) * step( h.x, markK.x * 0.75 * band ) );
    vec2 c2 = q.xy * 42.0; vec2 h2 = vec2( h1( floor( c2 ) + 3.0 ), h1( floor( c2 ) + 11.0 ) );
    col *= mix( 1.0, 0.30, aa( length( fract( c2 ) - 0.5 - ( h2 - 0.5 ) * 0.6 ) - 0.055 ) * step( h2.x, markK.y * 0.30 ) );
  }
  col = mix( col, col * vec3( 0.16, 0.18, 0.24 ), inkAt( vR.xyz ) * 0.92 );
  if ( gloveOn > 0.5 && ax > 0.2 && vR.y < 0.75 ) { float gl = downArm( vR.xyz ) + 0.006; float g = aa( - gl ); col = mix( col, mix( gloveC, edgeC, aa( abs( gl - 0.006 ) - 0.0035 ) ), g ); isSkin *= 1.0 - g; }
  float hs = hairAt( q, ear ) * stripAt( q ); float fd = fadeAt( q );
  float wv = patK == 1 ? 0.62 + 0.38 * smoothstep( -0.3, 0.3, sin( distance( q, vec3( 0.0, 1.03, -0.03 ) ) * 640.0 + 1.2 * sin( q.x * 120.0 ) ) ) : 1.0;
  col = mix( col, hairC, hs * mix( fadeK.z, 1.0, fd ) * rootK.x * wv );
  col = mix( col, beardC, beardAt( q, lip, ear ) * rootK.y );
  // Brows: one bold stroke each, thick by the nose and tapering out.
  float bx = ( ax - 0.0305 ) / browK.z; float mid = 0.9735 + browK.y * ( 1.0 - ( bx - 0.25 ) * ( bx - 0.25 ) ) + browK.w * ( ax - 0.0305 );
  float br = max( abs( q.y - mid ) - browK.x * 0.5 * sqrt( clamp( 1.0 - pow( max( abs( bx ), 0.0 ), 5.0 ), 0.0, 1.0 ) ) * mix( 1.12, 0.62, smoothstep( -0.6, 1.0, bx ) ), ( abs( bx ) - 1.0 ) * 0.02 );
  float b = aa( br ) * step( 0.03, q.z );
  if ( cutK > 0.5 && q.x > 0.0 ) { float s = abs( q.x + ( q.y - 0.972 ) * 0.35 - 0.0400 ); if ( cutK > 1.5 ) s = min( s, abs( q.x + ( q.y - 0.972 ) * 0.35 - 0.0352 ) ); b *= smoothstep( 0.0007, 0.0011, s ); }
  col = mix( col, browC, b );
  rough = mix( 0.52 - 0.14 * lip, 0.95, max( b, max( hs * 0.8, beardAt( q, lip, ear ) * step( 0.4, rootK.y ) ) ) ); col *= mix( vec3( open, open * mix( open, 1.0, 0.4 ), open * mix( open, 1.0, 0.4 ) ), vec3( open ), 0.4 );
} else if ( kind == 1 ) {
  vec2 e = ( vMapUv - 0.5 ) * 2.0; float r = length( e ); float w = max( fwidth( r ), 0.002 );
  col = vec3( 0.93, 0.93, 0.92 );
  vec3 ic = mix( irisC * 1.9 + 0.02, irisC * 0.55, smoothstep( -0.42, 0.36, e.y ) );
  col = mix( irisC * 0.18, col, smoothstep( 0.55 - w, 0.55 + w, r ) );
  col = mix( ic, col, smoothstep( 0.47 - w, 0.47 + w, r ) );
  col = mix( vec3( 0.008 ), col, smoothstep( 0.26 - w, 0.26 + w, r ) );
  col *= mix( 0.42, 1.0, smoothstep( 0.46, 0.20, e.y ) );
  col = mix( vec3( 1.5 ), col, smoothstep( 0.115 - w, 0.115 + w, length( e - vec2( -0.17, 0.19 ) ) ) );
  rough = 0.16; rimK = 0.0;
} else if ( kind == ${K.hair} || kind == ${K.beard} ) {
  if ( kind == ${K.beard} && beardAt( vR.xyz, 0.0, 0.0 ) < 0.5 ) discard;
  col = kind == ${K.beard} ? beardC : mix( hairC, tipC, smoothstep( 0.45, 0.62, vK.x ) );
  if ( vR.w > 0.5 ) col = mix( col * 0.42, col * 1.12 + 0.012, vK.y );
  col *= mix( 0.78, 1.06, smoothstep( 0.0, 0.8, vK.x ) ) * ( vR.w > 0.5 ? mix( 0.8, 1.0, smoothstep( 0.0, 0.012, vR.y - lineAt( azOf( vR.xyz ) ).x ) ) : 1.0 ); rough = 0.86; rimK = 1.5;
} else if ( kind == ${K.tie} ) { col = edgeC; }
else if ( kind == ${KIND.kit} ) {
  bool front = vR.z > -0.004; vec2 uv = vec2( ( front ? vR.x : - vR.x ) / 0.30 + 0.5, ( vR.y - 0.575 ) / 0.30 );
  col = uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 ? texture2D( kitT, vec2( uv.x * 0.5 + ( front ? 0.0 : 0.5 ), uv.y ) ).rgb : bodyC;
  float on = step( 0.085, ax ); float sd = abs( vR.z + 0.006 ) + 0.10 * max( 0.0, vR.y - 0.70 );
  float st = sideK == 0 ? aa( sd - 0.0165 ) : sideK == 1 ? aa( abs( sd - 0.012 ) - 0.0042 ) : sideK == 2 ? aa( sd - 0.008 ) : sideK == 3 ? max( aa( sd - 0.0045 ), aa( abs( sd - 0.0135 ) - 0.0028 ) ) : 0.0; st *= on;
  col = mix( col, edgeC, st ); float ed = vK.y * 0.03; col = mix( col, edgeC, aa( ed - 0.0088 ) ); if ( sideK == 1 || sideK == 3 ) col = mix( col, bodyC, aa( abs( ed - 0.0062 ) - 0.0011 ) );
  rough = 0.72; col *= open;
} else if ( kind == ${K.shorts} ) {
  col = bodyC; float on = step( 0.108, ax ); float sd = abs( vR.z - 0.004 ) - 0.05 * max( 0.0, 0.50 - vR.y );
  float st = sideK == 0 ? aa( sd - 0.0165 ) : sideK == 1 ? aa( abs( sd - 0.012 ) - 0.0042 ) : sideK == 2 ? aa( sd - 0.008 ) : sideK == 3 ? max( aa( sd - 0.0045 ), aa( abs( sd - 0.0135 ) - 0.0028 ) ) : 0.0; st *= on;
  col = mix( col, edgeC, max( st, aa( vR.y - 0.3645 ) ) ); rough = 0.70; col *= open;
} else if ( kind == ${KIND.band} ) { col = mix( edgeC, bodyC, aa( abs( vR.y - 0.572 ) - 0.0042 ) ); col *= open; rough = 0.7; }
else if ( kind == ${K.sock} ) { col = mix( sockC, accentC, aa( abs( vR.y - vK.y * 0.3 + 0.013 ) - 0.0024 ) * step( 0.13, vK.y * 0.3 ) ); col *= open; rough = 0.85; }
else if ( kind == ${K.fshirt} ) {
  bool front = vR.z > -0.004; vec2 uv = vec2( ( front ? vR.x : - vR.x ) / 0.30 + 0.5, ( vR.y - 0.575 ) / 0.30 );
  col = uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 ? texture2D( kitT, vec2( uv.x * 0.5 + ( front ? 0.0 : 0.5 ), uv.y ) ).rgb : bodyC;
  // Sleeve bands and the collar.
  vec3 S = vec3( 0.11455, 0.81148, 0.01148 ); float al = dot( vec3( ax, vR.yz ) - S, normalize( vec3( 0.10223, -0.11466, 0.00184 ) ) );
  float sl = step( 0.125, ax ); float bands = sideK == 2 ? aa( abs( al - 0.070 ) - 0.010 ) : sideK == 0 ? max( aa( abs( al - 0.078 ) - 0.0055 ), aa( abs( al - 0.060 ) - 0.0055 ) ) : sideK == 1 ? aa( 0.066 - al ) : sideK == 3 ? max( aa( abs( al - 0.069 ) - 0.0075 ), max( aa( abs( al - 0.084 ) - 0.0028 ), aa( abs( al - 0.054 ) - 0.0028 ) ) ) : aa( 0.082 - al );
  col = mix( col, edgeC, bands * sl ); if ( ax < 0.09 && vR.y > 0.80 ) col = mix( col, edgeC, aa( vK.y * 0.03 - 0.0085 ) );
  rough = 0.6; col *= open;
} else if ( kind == ${K.fpants} ) {
  col = pantsC; float on = step( 0.072, ax ); float sd = abs( vR.z - 0.004 );
  col = mix( col, stripeC, on * ( sideK == 4 ? 0.0 : sideK == 0 || sideK == 3 ? max( aa( sd - 0.0045 ), aa( abs( sd - 0.0135 ) - 0.0032 ) ) : aa( sd - 0.0125 ) ) );
  col = mix( col, stripeC * 0.5, aa( abs( vR.y - 0.5745 ) - 0.0085 ) ); rough = 0.55; col *= open;
} else if ( kind == ${K.helmet} ) {
  vec3 h = vR.xyz - vec3( 0.0, 0.976, -0.003 ); float s = fract( atan( h.x, h.z ) / 6.2832 + 1.0 ); float el = asin( clamp( normalize( h / vec3( 0.0985, 0.096, 0.108 ) ).y, -1.0, 1.0 ) );
  col = textureGrad( shellT, vec2( s, 0.5 + el / 3.14159 ), vec2( 0.0015, 0.0 ), vec2( 0.0, 0.003 ) ).rgb;
  col = mix( col, vec3( 0.02, 0.021, 0.026 ), step( 0.5, vK.y ) ); rough = mix( 0.22, 0.9, step( 0.5, vK.y ) ); col *= mix( 0.8, 1.0, vK.x );
} else if ( kind == ${K.cage} ) { col = cageC; rough = 0.35; }
else if ( kind == ${KIND.shoe} ) {
  float x = ax - 0.113; float y = vR.y, z = vR.z; float s = y - 0.0375 - 0.010 * smoothstep( 0.10, 0.15, z );
  col = shoeC; float side = step( 0.016, abs( x ) );
  col = mix( col, accentC, aa( abs( ( y - 0.066 ) - ( z - 0.012 ) * -0.62 ) - 0.0105 - 0.05 * max( 0.0, 0.03 - z ) ) * side * step( y, 0.108 ) );
  col = mix( col, accentC, aa( - ( z - 0.112 ) - 0.25 * ( y - 0.05 ) ) ); col = mix( col, accentC, aa( z + 0.040 ) * step( 0.05, y ) );
  float lace = step( abs( x ), 0.0165 ) * step( 0.066, y ) * step( z, 0.098 ) * step( 0.022, z );
  col = mix( col, mix( shoeC * 0.55, soleC, aa( abs( fract( z * 82.0 ) - 0.5 ) - 0.27 ) ), lace );
  col = mix( col, accentC * 0.45, step( 0.112, y ) * aa( length( vec2( x, z + 0.004 ) ) - 0.0405 ) );
  col = mix( col, soleC, aa( s ) ); col = mix( col, accentC, aa( y - 0.0125 ) );
  rough = y < 0.036 ? 0.55 : 0.38; col *= open;
} else { col = vR.rgb * mix( 0.7, 1.0, vK.x ); rough = kind == ${KIND.rubber} ? 0.3 : 0.75; }
diffuseColor.rgb = col;`;
const tint = (hex: string) => new THREE.Color(hex);
function skinTone(hex: string): THREE.Color {
  const c = tint(hex);
  const h = c.getHSL({ h: 0, s: 0, l: 0 });
  // His own tone, clean and a little richer; the palest held back from the lights.
  // (Warm lamps add a lot of orange of their own to light skin.)
  const light = clamp((h.l - 0.3) / 0.35);
  c.setHSL(h.h + 0.006 * light, Math.min(1, h.s * lerp(1.1, 0.72, light) + 0.02), Math.min(0.68, h.l * 1.12));
  return c;
}
function bodyMat(
  l: Paint,
  kitPic: THREE.Texture,
  shell: THREE.Texture | null,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    map: kitPic,
    color: "#ffffff",
    roughness: 0.6,
    metalness: 0,
    envMapIntensity: 0.55,
    shadowSide: THREE.BackSide,
  });
  const tone = skinTone(l.skin);
  const lum = tone.r * 0.3 + tone.g * 0.59 + tone.b * 0.11;
  const lipC = tone
    .clone()
    .multiply(
      new THREE.Color(1, 1, 1).lerp(new THREE.Color().setRGB(0.98, 0.5, 0.5), clamp(0.55 + lum)),
    );
  const b = BROW[clamp(Math.round(l.brow.style), 0, 11)]!;
  const natural = tint(l.beard).getHSL({ h: 0, s: 0, l: 0 });
  const k = l.kit;
  const u = {
    ...mapUniforms(l.map),
    kitT: { value: kitPic },
    toneC: { value: tone },
    lipC: { value: lipC },
    hairC: { value: tint(l.hair) },
    tipC: { value: tint(l.tips ?? l.hair) },
    beardC: { value: tint(l.beard) },
    browC: {
      value: tint(
        l.brow.color ?? (natural.s > 0.55 && natural.l > 0.2 ? "#241812" : l.beard),
      ).multiplyScalar(0.8),
    },
    browK: {
      value: new THREE.Vector4(b[0] / 1000 + 0.0012, b[1] / 1000, b[2] / 1000, b[3] / 1000),
    },
    cutK: { value: l.brow.cut === "two" ? 2 : l.brow.cut === "one" ? 1 : 0 },
    irisC: { value: tint(l.eye) },
    markK: {
      value: new THREE.Vector4(
        l.marks["freckles"] ?? 0,
        l.marks["moles"] ?? 0,
        l.marks["blush"] ?? 0,
        0,
      ),
    },
    rootK: { value: new THREE.Vector3(l.map.h.len ? 0.92 : 0.06, l.map.b.root, 0) },
    inkOn: { value: PLACES.map((p) => "abcdef".indexOf(l.ink[p] ?? "-")) },
    edgeC: { value: tint(k.edge) },
    bodyC: { value: tint(k.body) },
    inkC: { value: tint(k.ink) },
    shoeC: { value: tint(k.shoe) },
    accentC: { value: tint(k.accent) },
    soleC: { value: tint(k.sole) },
    sockC: { value: tint(k.sock) },
    sideK: { value: k.side ?? 0 },
    shellT: { value: shell ?? kitPic },
    gloveOn: { value: l.football && !l.football.bare ? 1 : 0 },
    gloveC: { value: tint(l.football?.glove ?? "#ffffff") },
    pantsC: { value: tint(l.football?.pants ?? "#ffffff") },
    stripeC: { value: tint(l.football?.stripe ?? "#ffffff") },
    cageC: { value: tint(l.football?.cage ?? "#888888") },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 aK; attribute vec4 aR; varying vec4 vK; varying vec4 vR; flat varying int vKind;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvK = aK; vR = aR; vKind = int( aK.w * 255.0 + 0.5 );",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${GLSL}`)
      .replace("#include <lights_physical_pars_fragment>", SOFT)
      .replace("#include <map_fragment>", PAINT)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = rough;")
      // A bright edge from behind and above, so he stands out from anything.
      .replace(
        "#include <opaque_fragment>",
        "{ float rim = smoothstep( 0.58, 0.84, 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ) ) * ( 0.3 + 0.7 * saturate( normal.y + 0.25 ) ); outgoingLight += ( diffuseColor.rgb * 0.75 + 0.07 ) * rim * 0.6 * rimK; }\n#include <opaque_fragment>",
      );
  };
  m.customProgramCacheKey = () => "arcade-1";
  return m;
}
/** The front and back of his shirt, side by side. */
function letters(k: Kit, size: number, fb?: FootballKit): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = size * 2;
  cv.height = size;
  const c = cv.getContext("2d")!;
  c.fillStyle = k.body;
  c.fillRect(0, 0, size * 2, size);
  const s = size / 512;
  c.scale(s, s);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  const out = fb
    ? fb.outline
    : k.edge === k.ink
      ? `#${tint(k.body).multiplyScalar(0.3).getHexString()}`
      : k.edge;
  const put = (t: string, x: number, y: number, px: number, max: number, line: number) => {
    c.font = `700 ${px}px "Barlow Condensed", "Arial Narrow", system-ui, sans-serif`;
    // Fattened, then outlined: heavy block letters.
    c.letterSpacing = `${Math.round(px * 0.05)}px`;
    const w = Math.min(1, max / Math.max(1, c.measureText(t).width));
    c.save();
    c.translate(x, y);
    c.scale(w * 1.12, 1);
    if (line) {
      c.strokeStyle = out;
      c.lineWidth = px * 0.075 + line * 2;
      c.strokeText(t, 0, 0);
    }
    c.strokeStyle = c.fillStyle = k.ink;
    c.lineWidth = px * 0.03;
    c.strokeText(t, 0, 0);
    c.fillText(t, 0, 0);
    c.restore();
  };
  if (k.word) put(k.word, 256, 186, 74, 262, 5);
  put(k.num, 256, k.word ? 300 : fb ? 262 : 250, k.word ? 176 : fb ? 270 : 230, fb ? 250 : 200, 10);
  if (k.name) put(k.name, 768, fb ? 92 : 124, fb ? 62 : 58, fb ? 330 : 290, 0);
  put(k.num, 768, fb ? 262 : 272, fb ? 290 : 250, fb ? 290 : 250, 11);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** The team's paint on a helmet: one picture shared by everybody who wears it. */
const shells = new WeakMap<object, THREE.CanvasTexture>();
function shellPic(art: CanvasImageSource): THREE.CanvasTexture {
  let t = shells.get(art);
  if (!t) {
    t = new THREE.CanvasTexture(art as HTMLCanvasElement);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    shells.set(art, t);
  }
  return t;
}

// ── the man ─────────────────────────────────────────────────────────────────

/** How much further apart the ready-made heads are than the old man's: at this size a small difference is none. */
const PUSH = 1.7;
/** Ones that add up to too much of a good thing. */
const HELD: Record<string, number> = {
  "heft+": 0.55,
  "cheeks+": 0.55,
  "jaw+": 0.5,
  square: 0.5,
  tri: 0.55,
  "nose+": 0.75,
  "nlen+": 0.6,
  "chin+": 0.6,
  "headl+": 0.7,
  epi: 0.6,
  "lids+": 0.6,
  "age+": 0.7,
};
export function makeArcade(
  ath: Athlete,
  l: HeroSpec,
): { meshes: THREE.SkinnedMesh[]; dispose(): void } {
  const level = (men[l.level] ? l.level : men[1] ? 1 : men[0] ? 0 : 2) as Level;
  const d = men[level]!;
  const fb = l.football && !l.bust && pads[level] ? l.football : undefined;
  const pd = pads[level];
  const size = fb ? ((l.build.chest - 0.97) / 0.27) * 1.5 - 0.3 : (l.build.chest - 1) / 0.27;
  const { w: body, k: thick } = fleshOf(l.ap.hero ?? {}, size, l.seed, !!l.ap.hero);
  // His joints stay where his build puts them; thickness comes from his body type.
  const ease = (v: number, k: number) => 1 + (v - 1) * k;
  const put: Put = shaper({
    ...l.build,
    neck: 1,
    chest: ease(l.build.chest, 0.4) * ease(thick[0], 0.6),
    arms: ease(l.build.arms, 0.4) * ease(thick[1], 0.6),
    legs: ease(l.build.legs, 0.4) * ease(thick[2], 0.6),
  });
  const look = heroOf(l.ap, l.seed);
  const heavy =
    l.ap.hero || size < 0.5
      ? look.face
      : { ...look.face, heft: (look.face["heft"] ?? 0) + Math.min(0.9, (size - 0.5) * 0.9) };
  const w: Partial<Record<string, number>> = { ...body };
  for (const [k, v] of Object.entries(weightsOf(look.head, undefined)))
    w[k] = Math.min(2, v! * PUSH) * (HELD[k] ?? 1);
  for (const [k, v] of Object.entries(weightsOf(undefined, heavy)))
    w[k] = Math.min(2.3, (w[k] ?? 0) + v! * 1.15);
  // A big jaw, heavy cheeks and a square head together stop at a big jaw.
  const WIDE = { "heft+": 1, "jaw+": 0.8, "cheeks+": 0.7, square: 0.7, tri: 0.7, "headw+": 0.4 };
  const wide = Object.entries(WIDE).reduce((t, [k, v]) => t + (w[k] ?? 0) * v, 0);
  if (wide > 1.25) for (const k of Object.keys(WIDE)) if (w[k]) w[k] = w[k]! * (1.25 / wide);
  const map0 = hairMap(look.hair.style, look.hair.line, look.hair.fade, look.beard.style);
  const map: HairMap = { ...map0, h: bold(map0.h) };
  // Round the ear, not over it.
  map.lines.forEach((v, i) => {
    const az = i * 5;
    // His brows sit higher than the old man's, so the front of his hair starts higher too.
    if (v.x < 1.5) v.x += 0.0215 * (1 - smooth((az - 44) / 26));
    if (v.x < 1.5 && az >= 75 && az <= 110) v.x = Math.max(v.x, 0.9545);
  });
  const skin = shaped(d["skin"]!, w);
  const low: Part = { ...skin, pos: skin.pos.map((v, i) => (i % 3 === 1 ? v - UP : v)) };
  const skull = new Skull(low, true);
  // Where a place was before his own face: the paint's hairline is drawn there.
  const plain =
    skin === d["skin"]
      ? skull
      : new Skull({ ...low, pos: skin.rest.map((v, i) => (i % 3 === 1 ? v - UP : v)) }, true);
  const g = new Pile(put);
  const part = (
    p: Part,
    kind: number,
    o: {
      at?: (x: number, y: number, z: number, out: number[]) => void;
      keep?: (i: number) => boolean;
      k1?: number;
    } = {},
  ) => {
    const base = g.size;
    const v = [0, 0, 0];
    for (let i = 0; i < p.v; i++) {
      [v[0], v[1], v[2]] = [p.pos[i * 3]!, p.pos[i * 3 + 1]!, p.pos[i * 3 + 2]!];
      o.at?.(v[0], v[1], v[2], v);
      g.add(
        v[0],
        v[1],
        v[2],
        p.nor[i * 3]!,
        p.nor[i * 3 + 1]!,
        p.nor[i * 3 + 2]!,
        p.uv[i * 2]!,
        p.uv[i * 2 + 1]!,
        p.bi,
        p.bw,
        i * 4,
        p.ao[i]!,
        o.k1 ?? p.a[i]!,
        p.b[i]!,
        kind,
        p.rest[i * 3]!,
        p.rest[i * 3 + 1]!,
        p.rest[i * 3 + 2]!,
        0,
      );
    }
    for (let t = 0; t < p.ix.length; t += 3) {
      const [a, b, c] = [p.ix[t]!, p.ix[t + 1]!, p.ix[t + 2]!];
      if (!o.keep || o.keep(a) || o.keep(b) || o.keep(c)) g.ix.push(a + base, b + base, c + base);
    }
  };
  const top = Math.max(
    l.gear["cut"] === "high" ? 0.158 : 0.135,
    sockTop(l.gear["sock"]) + (l.gear["sock"] === "high" ? 0.012 : 0.022),
  );
  // How high the shoe comes.
  const collar = { low: 0.5, high: 1.42 }[l.gear["cut"] ?? ""] ?? 1;
  const boot = (_x: number, y: number, _z: number, out: number[]) =>
    void (out[1] = y > 0.07 ? 0.07 + (y - 0.07) * collar : y);
  // (A skeleton without finger joints keeps the whole hand.)
  const fing = (p: Part): Part => (ath.hasFingers ? p : { ...p, bi: p.bi.map((b) => hostOf(b)) });
  const lid = !!fb?.helmet;
  // Under pads and a helmet only his arms, neck and face are ever seen.
  part(fing(skin), K.skin, {
    keep: (i) => {
      const [y, z] = [skin.rest[i * 3 + 1]!, skin.rest[i * 3 + 2]!];
      // His waist is always under cloth; a deep crouch must not push it out.
      if (!l.bust && y > 0.45 && y < 0.7 && Math.abs(skin.rest[i * 3]!) < 0.16) return false;
      return fb
        ? (y > 0.62 || Math.abs(skin.rest[i * 3]!) > 0.17) &&
            !(lid && y > 0.89 && (z < 0.012 || y > 1.012))
        : y > top - 0.012;
    },
  });
  part(shaped(d["eyes"]!, w), K.eye);
  if (fb && pd) {
    part(shaped(pd["fjersey"]!, w), K.fshirt);
    part(shaped(pd["fpants"]!, w), K.fpants);
    part(shaped(d["sock"]!, w), K.sock, { k1: 0 });
    part(d["shoes"]!, K.shoe);
    if (fb.helmet) {
      part(pd["helmet"]!, K.helmet);
      part(pd["cage"]!, K.cage);
      const flat = (p: Part, kind: number, hex: string) => {
        const c = tint(hex);
        const base = g.size;
        for (let i = 0; i < p.v; i++)
          g.add(
            p.pos[i * 3]!,
            p.pos[i * 3 + 1]!,
            p.pos[i * 3 + 2]!,
            p.nor[i * 3]!,
            p.nor[i * 3 + 1]!,
            p.nor[i * 3 + 2]!,
            0,
            0,
            p.bi,
            p.bw,
            i * 4,
            p.ao[i]!,
            255,
            255,
            kind,
            c.r,
            c.g,
            c.b,
            0,
          );
        for (const i of p.ix) g.ix.push(i + base);
      };
      flat(pd["strap"]!, K.gear, "#ececea");
      if (fb.visor) flat(pd["visor"]!, K.rubber, fb.visor);
    }
  } else if (!l.bust) {
    const cut = tailor(l.gear);
    const shorts = shaped(d["shorts"]!, w);
    part(shaped(d["jersey"]!, w), K.kit);
    part(shorts, K.shorts, {
      at: (x, y, z, out) => (cut(x, y, z, out), (out[1] = Math.max(out[1]!, 0.33))),
    });
    part(shaped(d["band"]!, w), K.band);
    part(d["shoes"]!, K.shoe, { at: boot });
    const sock = shaped(d["sock"]!, w);
    // The cuff comes down to where he wears it.
    part(sock, K.sock, {
      k1: Math.round((top / 0.3) * 255),
      at: (x, y, z, out) => {
        out[1] = 0.095 + ((y - 0.095) / 0.167) * (top - 0.095);
        const t = clamp((out[1]! - 0.042) / 0.26);
        const [cx, cz, c0] = [
          Math.sign(x) * lerp(0.1105, 0.0799, t),
          lerp(0.0054, 0.0168, t),
          clamp((y - 0.042) / 0.26),
        ];
        const k = lerp(0.8, 1, smooth((top - 0.12) / 0.14));
        out[0] = cx + (x - Math.sign(x) * lerp(0.1105, 0.0799, c0)) * k;
        out[2] = cz + (z - lerp(0.0054, 0.0168, c0)) * k;
      },
    });
    g.mode = "head";
    const { sock: _s, ...gear } = l.gear;
    wearGear(
      g,
      fing(skin),
      shorts,
      skull,
      { ...gear, sock: "no", jersey: "tuck" },
      {
        righty: l.ap.hand !== "left",
        level,
        hair: map.h.len,
        jersey: (s, t) => [s, t],
        arcade: true,
      },
    );
  }
  // (The shortest cuts are paint.)
  if (map.h.len > 0.0026 && !lid) {
    g.mode = "hair";
    const band = l.bust ? null : bandOf(l.gear, 0.0245, 1.25);
    mop(g, skull, plain, map, map.h, level, l.seed % 97, band);
    if (map.h.locks) locks(g, skull, { map, level, seed: l.seed, band }, map.h);
  } else if (lid && level < 2 && /hang|ribbon|tails/.test(map.h.locks?.go ?? "")) {
    // Long locks come out from under the helmet.
    g.mode = "hair";
    locks(
      g,
      skull,
      { map, level, seed: l.seed, band: null },
      { ...map.h, locks: { ...map.h.locks!, n: Math.round(map.h.locks!.n * 0.6) } },
    );
  }
  g.mode = "raw";
  if (map.b.len > 0.0016 && (level < 2 || map.b.len > 0.003)) whiskers(g, skin, map);
  const pic = letters(l.kit, l.bust ? 32 : [1024, 512, 256][level]!, fb);
  const shell = fb?.helmet ? shellPic(fb.helmet) : null;
  const mat = bodyMat(
    {
      football: fb,
      skin: l.ap.skin,
      map,
      hair: look.hair.color,
      tips: look.hair.tips,
      beard: look.beard.color,
      brow: look.brow,
      eye: look.eye,
      marks: look.marks,
      ink: look.ink,
      kit: l.kit,
    },
    pic,
    shell,
  );
  const geo = g.build();
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.layers.enable(1);
  ath.bindHeights(mesh);
  return {
    meshes: [mesh],
    dispose() {
      mesh.removeFromParent();
      mesh.skeleton.dispose();
      for (const o of [geo, mat, pic]) o.dispose();
    },
  };
}
