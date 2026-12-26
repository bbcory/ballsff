/**
 * Career football gear on the arcade man (docs/arcade-style.md), in place of gear-draw.ts when that look is on.
 *
 * Whatever hugs him (sleeves, bands, pads, tape, socks, spats) is cut out of his own shape and lifted off it, so it fits a
 * small receiver and a 320-pound lineman alike and bends where he bends. What is solid (cages, visors, towels, plates) is
 * built round the resting man and rides on the nearest bit of him. It is all one mesh in his own paint: one more draw, for
 * the one man who wears it. Lengths are heights; +z is his front, +x his left.
 *
 * It only reads the body it is given (athlete/arcade.ts): if that ever changes shape, a piece it can't find a place for is
 * left off. Everything is a step bigger than life, because he is about a hundred dots tall in the game.
 */
import * as THREE from "three";

import { street } from "@/components/rebuild/athlete/arcade";
import { BI, hostOf } from "@/components/rebuild/athlete/athlete";
import { acrossHand, downArm } from "@/components/rebuild/athlete/hero-mesh";
import type { GearCtx, GearParts } from "@/components/rebuild/gameday/gear3d";
import { bevel } from "@/components/rebuild/gameday/look3d";

import { dressCareerPlayer } from "./gear-draw";

type V3 = [number, number, number];
interface V {
  p: V3;
  n: V3;
  /** The same place on the resting man, before his own build. */
  r: V3;
  /** Joint, weight. */
  w: [number, number][];
}
type Tri = [V, V, V];
type Where = (v: V) => number;

/** What a corner is painted as in the arcade man's shader (athlete/arcade.ts); the last two are added here. */
const SKIN = 0;
const SHOE = 3;
const CLOTH = 4;
const HARD = 6;
const SOCK = 24;
const SHIRT = 25;
const PANTS = 26;
const SHELL = 27;
const CAGE = 28;
const CHROME = 40;
const GLARE = 41;
interface Paint {
  kind: number;
  c: V3;
}

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const rgb = (hex: string): V3 => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
const isHex = (s: string | undefined): s is string => !!s && /^#[0-9a-f]{6}$/i.test(s);
const lum = (hex: string) => {
  const [r, g, b] = rgb(hex);
  return r * 0.3 + g * 0.59 + b * 0.11;
};

function mix(a: V, b: V, t: number): V {
  const w = new Map<number, number>();
  for (const [q, x] of a.w) w.set(q, x * (1 - t));
  for (const [q, x] of b.w) w.set(q, (w.get(q) ?? 0) + x * t);
  const m = (k: "p" | "n" | "r"): V3 => [
    lerp(a[k][0], b[k][0], t),
    lerp(a[k][1], b[k][1], t),
    lerp(a[k][2], b[k][2], t),
  ];
  return {
    p: m("p"),
    n: m("n"),
    r: m("r"),
    w: [...w].sort((x, y) => y[1] - x[1]).slice(0, 4),
  };
}
/** The part of each triangle where a ≤ f ≤ b, cut clean. */
function slice(tris: readonly Tri[], f: Where, a: number, b: number): Tri[] {
  const half = (poly: V[], edge: number, sign: 1 | -1) => {
    const r: V[] = [];
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length]!;
      const [dp, dq] = [(f(p) - edge) * sign, (f(q) - edge) * sign];
      if (dp >= 0) r.push(p);
      if (dp >= 0 !== dq >= 0) r.push(mix(p, q, dp / (dp - dq)));
    });
    return r;
  };
  const out: Tri[] = [];
  for (const t of tris) {
    const v = t.map(f);
    if (Math.max(...v) < a || Math.min(...v) > b) continue;
    if (Math.min(...v) >= a && Math.max(...v) <= b) {
      out.push(t);
      continue;
    }
    const poly = half(half(t, a, 1), b, -1);
    for (let i = 1; i + 1 < poly.length; i++) out.push([poly[0]!, poly[i]!, poly[i + 1]!]);
  }
  return out;
}

/** The man himself, taken apart by what each bit of him is. */
class Body {
  readonly tris = new Map<number, Tri[]>();
  private spots = new Map<number, V[]>();
  constructor(readonly mesh: THREE.SkinnedMesh) {
    const g = mesh.geometry;
    const at = (k: string) => g.getAttribute(k) as THREE.BufferAttribute;
    const [p, n, r, kind, bi, bw] = [
      at("position"),
      at("normal"),
      at("aR"),
      at("aK"),
      at("skinIndex"),
      at("skinWeight"),
    ];
    const ix = g.getIndex()!;
    const made = new Map<number, V>();
    const v3 = (a: THREE.BufferAttribute, i: number): V3 => [a.getX(i), a.getY(i), a.getZ(i)];
    const of = (i: number): V => {
      let v = made.get(i);
      if (!v) {
        const w: [number, number][] = [];
        for (let k = 0; k < 4; k++)
          if (bw.getComponent(i, k) > 0) w.push([bi.getComponent(i, k), bw.getComponent(i, k)]);
        made.set(i, (v = { p: v3(p, i), n: v3(n, i), r: v3(r, i), w }));
      }
      return v;
    };
    for (let i = 0; i < ix.count; i += 3) {
      const a = ix.getX(i);
      const k = Math.round(kind.getW(a) * 255);
      if (k === CLOTH || k === HARD) continue;
      const t: Tri = [of(a), of(ix.getX(i + 1)), of(ix.getX(i + 2))];
      const list = this.tris.get(k);
      if (list) list.push(t);
      else this.tris.set(k, [t]);
    }
  }
  of(...kinds: number[]): Tri[] {
    return kinds.flatMap((k) => this.tris.get(k) ?? []);
  }
  /** Take pieces of him away (they are being replaced). His mesh is his own, so nobody else loses them. */
  hide(kinds: readonly number[]) {
    const g = this.mesh.geometry;
    const ix = g.getIndex()!;
    const kind = g.getAttribute("aK") as THREE.BufferAttribute;
    const keep: number[] = [];
    for (let i = 0; i < ix.count; i += 3)
      if (!kinds.includes(Math.round(kind.getW(ix.getX(i)) * 255)))
        keep.push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2));
    g.setIndex(keep);
  }
  /** The bit of him nearest a place on the resting man. */
  near(kind: number, x: number, y: number, z: number): V | null {
    let all = this.spots.get(kind);
    if (!all) this.spots.set(kind, (all = [...new Set(this.of(kind).flat())]));
    let [best, d] = [null as V | null, Infinity];
    for (const v of all) {
      const q = (v.r[0] - x) ** 2 + (v.r[1] - y) ** 2 + (v.r[2] - z) ** 2;
      if (q < d) [best, d] = [v, q];
    }
    return best;
  }
}

/** Everything he puts on, as one shape. */
class Pile {
  private p: number[] = [];
  private n: number[] = [];
  private k: number[] = [];
  private r: number[] = [];
  private bi: number[] = [];
  private bw: number[] = [];
  private ix: number[] = [];
  constructor(private body: Body) {}
  get empty() {
    return !this.ix.length;
  }
  corner(v: V, c: Paint, shade = 235): number {
    const l = Math.hypot(...v.n) || 1;
    this.p.push(...v.p);
    this.n.push(v.n[0] / l, v.n[1] / l, v.n[2] / l);
    this.k.push(shade, c.kind === SKIN ? 0 : 255, c.kind === SKIN ? 0 : 255, c.kind);
    // (Skin is painted from where it is on him; everything else carries its own color.)
    this.r.push(...(c.kind === SKIN ? v.r : c.c), 0);
    const sum = v.w.reduce((s, [, x]) => s + x, 0) || 1;
    const w = [0, 1, 2, 3].map((i) => Math.round(((v.w[i]?.[1] ?? 0) / sum) * 255));
    w[0] = w[0]! + 255 - w.reduce((a, b) => a + b, 0);
    this.bi.push(...[0, 1, 2, 3].map((i) => v.w[i]?.[0] ?? 0));
    this.bw.push(...w);
    return this.p.length / 3 - 1;
  }
  tris(list: readonly Tri[], c: Paint, lift: (v: V) => number = () => 0) {
    const had = new Map<V, number>();
    for (const t of list)
      for (const v of t) {
        let i = had.get(v);
        if (i === undefined) {
          const d = lift(v) / (Math.hypot(...v.n) || 1);
          const p: V3 = [v.p[0] + v.n[0] * d, v.p[1] + v.n[1] * d, v.p[2] + v.n[2] * d];
          had.set(v, (i = this.corner({ ...v, p }, c)));
        }
        this.ix.push(i);
      }
  }
  /** A thick band between a and b along `f`, with its edges rolled down to him. */
  band(
    from: readonly Tri[],
    f: Where,
    a: number,
    b: number,
    thick: number,
    c: Paint,
    more?: (v: V) => number,
  ) {
    const e = Math.min(0.0055, (b - a) / 3.2);
    const stops: [number, number][] = [
      [a, 0],
      [a + e * 0.35, thick * 0.72],
      [a + e, thick],
      [b - e, thick],
      [b - e * 0.35, thick * 0.72],
      [b, 0],
    ];
    for (let i = 0; i + 1 < stops.length; i++) {
      const [[s0, t0], [s1, t1]] = [stops[i]!, stops[i + 1]!];
      this.tris(
        slice(from, f, s0, s1),
        c,
        (v) =>
          lerp(t0, t1, clamp((f(v) - s0) / (s1 - s0 || 1))) +
          (more?.(v) ?? 0) * smooth(Math.min(f(v) - a, b - f(v)) / (e * 1.6)),
      );
    }
  }
  /** A pillow on him: thickest in the middle, down to nothing at its edge. `f` is 0 in the middle and 1 at the edge. */
  pad(from: readonly Tri[], f: Where, thick: number, c: Paint) {
    for (const [a, b] of [
      [0, 0.45],
      [0.45, 0.8],
      [0.8, 1],
    ] as const)
      this.tris(slice(from, f, a, b), c, (v) => thick * Math.sqrt(Math.max(0, 1 - f(v) ** 3)));
  }
  /**
   * A solid shape made round the resting man. Each corner moves with the nearest bit of `on`, so it follows his build;
   * `bone` holds it to one joint (a helmet's bars must not bend); `whole` moves all of it with one spot, so it keeps its shape.
   */
  solid(
    g0: THREE.BufferGeometry,
    c: Paint,
    on: number,
    bone?: number | ((v: V3) => [number, number][]),
    whole?: V,
  ) {
    const g = g0;
    const [p, n] = [g.getAttribute("position"), g.getAttribute("normal")];
    const base = this.p.length / 3;
    for (let i = 0; i < p.count; i++) {
      const r: V3 = [p.getX(i), p.getY(i), p.getZ(i)];
      const at = whole ?? this.body.near(on, ...r);
      const d: V3 = at ? [at.p[0] - at.r[0], at.p[1] - at.r[1], at.p[2] - at.r[2]] : [0, 0, 0];
      this.corner(
        {
          p: [r[0] + d[0], r[1] + d[1], r[2] + d[2]],
          n: [n.getX(i), n.getY(i), n.getZ(i)],
          r,
          w: typeof bone === "number" ? [[bone, 1]] : bone ? bone(r) : (at?.w ?? [[BI.hips, 1]]),
        },
        c,
      );
    }
    const ix = g.getIndex();
    for (let i = 0; i < (ix ? ix.count : p.count); i++) this.ix.push(base + (ix ? ix.getX(i) : i));
    g.dispose();
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute(
      "uv",
      new THREE.Float32BufferAttribute(new Float32Array((this.p.length / 3) * 2), 2),
    );
    g.setAttribute("skinIndex", new THREE.Uint8BufferAttribute(this.bi, 4));
    g.setAttribute("skinWeight", new THREE.Uint8BufferAttribute(this.bw, 4, true));
    g.setAttribute("aK", new THREE.Uint8BufferAttribute(this.k, 4, true));
    g.setAttribute("aR", new THREE.Float32BufferAttribute(this.r, 4));
    g.setIndex(this.ix);
    return g;
  }
}

const tube = (pts: readonly V3[], r: number, n = 12, sides = 6) =>
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))),
    n,
    r,
    sides,
  );

// ---------------------------------------------------------------- the helmet

/** The shell's own middle (scripts/athlete/arcade/man.py), for things that lie on it. */
const HC: V3 = [0, 0.976, -0.003];
/** Where a line out from the middle of the shell leaves it: `az` round from his face toward his left, `el` up from level. */
function shellAt(tris: readonly Tri[], az: number, el: number, off = 0): V3 {
  const d = new THREE.Vector3(
    Math.sin(az) * Math.cos(el),
    Math.sin(el),
    Math.cos(az) * Math.cos(el),
  );
  const ray = new THREE.Ray(new THREE.Vector3(...HC), d);
  const [a, b, c, hit] = [0, 1, 2, 3].map(() => new THREE.Vector3()) as [
    THREE.Vector3,
    THREE.Vector3,
    THREE.Vector3,
    THREE.Vector3,
  ];
  let far = 0.05;
  for (const t of tris) {
    if (ray.intersectTriangle(a.set(...t[0].r), b.set(...t[1].r), c.set(...t[2].r), false, hit))
      far = Math.max(far, hit.distanceTo(ray.origin));
  }
  d.multiplyScalar(far + off).add(ray.origin);
  return [d.x, d.y, d.z];
}
/** A bar across the cage: height in the middle and at the sides, how far out, and how far round it goes. */
type Bar = readonly [mid: number, side: number, out: number, wide?: number];
interface Mask {
  bars: readonly Bar[];
  /** Uprights: how far off the middle, top, foot. */
  ups?: readonly (readonly [number, number, number])[];
}
const BROW: Bar = [0.963, 0.957, 0.1335, 1.2];
const EYE: Bar = [0.931, 0.937, 0.1385];
const NOSE: Bar = [0.905, 0.914, 0.1435];
const CHIN: Bar = [0.879, 0.891, 0.14];
/** Seven cages nobody could mix up at arm's length: few fat bars, each with its own outline. */
const MASKS: Record<string, Mask> = {
  "2bar": {
    bars: [
      [0.918, 0.926, 0.142],
      [0.886, 0.897, 0.141],
    ],
  },
  "3bar": { bars: [EYE, NOSE, CHIN], ups: [[0.012, 1.006, 0.879]] },
  robot: {
    bars: [EYE, CHIN],
    ups: [
      [0.0, 0.931, 0.879],
      [0.034, 0.931, 0.879],
      [0.062, 0.934, 0.885],
    ],
  },
  cage: {
    bars: [BROW, EYE, NOSE, CHIN],
    ups: [
      [0.0, 1.004, 0.879],
      [0.036, 0.998, 0.88],
      [0.066, 0.966, 0.884],
    ],
  },
  open: { bars: [NOSE, CHIN], ups: [[0.087, 0.978, 0.889]] },
  lineman: {
    bars: [EYE, [0.913, 0.921, 0.1425], [0.896, 0.905, 0.1435], CHIN],
    ups: [
      [0.0, 1.006, 0.879],
      [0.046, 0.931, 0.881],
    ],
  },
  skill: { bars: [[0.911, 0.93, 0.1435], CHIN], ups: [[0.03, 0.914, 0.88]] },
};
function cage(g: Pile, kind: string, c: Paint, close: boolean) {
  const m = MASKS[kind] ?? MASKS["3bar"]!;
  const r = 0.0054;
  const [n, s] = close ? [22, 7] : [12, 5];
  const round = ([mid, side, out, wide = 1.17]: Bar, a: number): V3 => [
    0.0985 * Math.sin(a),
    mid + (side - mid) * (a / wide) ** 2,
    0.012 + (out - 0.012) * Math.cos(a),
  ];
  for (const b of m.bars) {
    const w = b[3] ?? 1.17;
    g.solid(
      tube(
        Array.from({ length: 9 }, (_, i) => round(b, (i / 4 - 1) * w)),
        r,
        n,
        s,
      ),
      c,
      SHELL,
      BI.head,
    );
  }
  for (const [x, top, foot] of m.ups ?? [])
    for (const sd of x ? [-1, 1] : [1]) {
      const a = Math.asin(clamp(x / 0.0985, 0, 0.99));
      const out = (y: number) =>
        0.012 + (lerp(0.1435, 0.126, clamp((y - 0.905) / 0.1)) - 0.012) * Math.cos(a);
      const pts = [0, 0.33, 0.66, 1].map((t): V3 => {
        const y = lerp(foot, top, t);
        // (Above the brow it leans back to meet the shell.)
        return [sd * x, y, out(y) - Math.max(0, y - 0.97) * 0.55];
      });
      g.solid(tube(pts, r, 8, s), c, SHELL, BI.head);
    }
  // The two ends that bolt on to the shell.
  const [hi, lo] = [m.bars[0]!, m.bars[m.bars.length - 1]!];
  for (const sd of [-1, 1]) {
    const end = (b: Bar): V3 => {
      const p = round(b, b[3] ?? 1.17);
      return [sd * p[0], p[1], p[2]];
    };
    g.solid(
      tube([end(hi), [sd * 0.0935, (hi[1] + lo[1]) / 2, 0.047], end(lo)], r, 6, s),
      c,
      SHELL,
      BI.head,
    );
    const p = end(hi);
    g.solid(
      new THREE.SphereGeometry(0.0088, 8, 6).translate(p[0] * 0.99, p[1], p[2] - 0.004),
      c,
      SHELL,
      BI.head,
    );
  }
}
function shell(g: Pile, tris: readonly Tri[], kind: string, c: Paint, dark: Paint, close: boolean) {
  const n = close ? 22 : 12;
  /** Points along the shell, the two ends sunk into it so nothing stops in mid air. */
  const lay = (
    m: number,
    az: (t: number) => number,
    el: (t: number) => number,
    off: number,
    r: number,
  ) =>
    Array.from({ length: m }, (_, i) =>
      shellAt(tris, az(i / (m - 1)), el(i / (m - 1)), i && i < m - 1 ? off : -r - 0.002),
    );
  const line = (pts: V3[], r: number, p: Paint, sides = 6) =>
    g.solid(tube(pts, r, n, sides), p, SHELL, BI.head);
  const run = (
    r: number,
    off: number,
    p: Paint,
    az: (t: number) => number,
    el: (t: number) => number,
    m = 9,
  ) => line(lay(m, az, el, off, r), r, p);
  if (kind === "speed") {
    // Two swept ridges over the top, and slots behind them.
    for (const s of [-1, 1]) {
      run(
        0.0088,
        -0.002,
        c,
        (t) => s * lerp(0.5, 2.5, t),
        (t) => 0.5 + 0.42 * Math.sin(t * Math.PI),
      );
      for (const el of [0.66, 0.46, 0.26])
        run(
          0.0052,
          -0.001,
          dark,
          (t) => s * (2.42 + t * 0.42),
          (t) => el - t * 0.06,
          6,
        );
    }
  } else if (kind === "flex") {
    // A panel over the forehead that gives: a deep groove round it, and a bumper on each side.
    run(
      0.0046,
      0.0004,
      dark,
      (t) => lerp(-0.68, 0.68, t),
      (t) => 0.42 + 0.62 * (1 - Math.abs(t * 2 - 1) ** 3),
      15,
    );
    for (const s of [-1, 1])
      run(
        0.0135,
        -0.007,
        c,
        (t) => s * lerp(1.2, 2.5, t),
        (t) => 0.42 - 0.1 * t,
      );
  } else if (kind === "vintage") {
    // Old school: padded leather straps, one over the crown, one across it, one round.
    const strap = { kind: CLOTH, c: rgb("#7a4a24") };
    run(
      0.013,
      -0.006,
      strap,
      () => 0,
      (t) => 0.5 + t * 2.4,
      13,
    );
    run(
      0.013,
      -0.006,
      strap,
      () => Math.PI / 2,
      (t) => 0.3 + t * (Math.PI - 0.6),
      13,
    );
    run(
      0.0105,
      -0.005,
      strap,
      (t) => lerp(0.75, Math.PI * 2 - 0.75, t),
      () => 0.3,
      17,
    );
  }
}
function visor(g: Pile, c: Paint, close: boolean) {
  const [na, ne] = close ? [18, 5] : [10, 3];
  const geo = new THREE.BufferGeometry();
  const [pos, nor, ix]: [number[], number[], number[]] = [[], [], []];
  for (let e = 0; e <= ne; e++)
    for (let a = 0; a <= na; a++) {
      const [az, y] = [((a / na) * 2 - 1) * 1.12, lerp(0.9345, 0.9905, e / ne)];
      const k = Math.sqrt(Math.max(0, 1 - ((y - 0.96) / 0.1) ** 2));
      pos.push(Math.sin(az) * 0.0925 * k, y, -0.002 + Math.cos(az) * 0.1215 * k);
      nor.push(Math.sin(az) * 0.95, (y - 0.96) * 8, Math.cos(az));
      if (e < ne && a < na) {
        const i = e * (na + 1) + a;
        ix.push(i, i + 1, i + na + 2, i, i + na + 2, i + na + 1);
      }
    }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(ix);
  g.solid(geo, c, SHELL, BI.head);
}

// ---------------------------------------------------------------- his own paint, turned to what he picked

/** Bright metal the cartoon way: a dark ground, a hard horizon, a bright sky. */
const CHROME_GLSL = `
uniform float finK, handK;
vec3 chromeOf( vec3 tint, vec3 n ) { vec3 r = reflect( - normalize( vViewPosition ), normalize( n ) ); float h = r.y * 0.5 + 0.44 + 0.02 * sin( r.x * 6.0 ); float w = fwidth( h );
  vec3 c = mix( mix( vec3( 0.02, 0.025, 0.06 ), vec3( 0.26, 0.28, 0.36 ), smoothstep( 0.1, 0.5, h ) ), mix( vec3( 1.1 ), vec3( 0.13, 0.24, 0.62 ), smoothstep( 0.52, 0.9, h ) ), smoothstep( 0.5 - w, 0.5 + w, h ) ); return c * tint; }`;
const BODY = `else if ( kind == ${CHROME} ) { col = chromeOf( vR.rgb, vNormal ); rough = 0.25; }
else if ( kind == ${GLARE} ) { vec3 q3 = normalize( vNormal ); float s = q3.x * 1.0 + q3.y * 0.35; float g = max( aa( abs( s + 0.42 ) - 0.085 ), aa( abs( s + 0.2 ) - 0.03 ) ); g = max( g, aa( 0.9 - abs( vK.x * 2.0 - 1.0 ) ) ); if ( g < 0.5 ) discard; col = vec3( 0.95, 0.98, 1.0 ); rough = 0.2; }
`;
/** The two lines of his own paint the gear changes: how a helmet shines, and which hands are gloved. */
export const FIXES: readonly (readonly [string, string])[] = [
  [
    "rough = mix( 0.22, 0.9, step( 0.5, vK.y ) );",
    "rough = mix( 0.22, 0.9, step( 0.5, vK.y ) ); if ( vK.y < 0.5 && finK > 0.5 ) { if ( finK < 1.5 ) { rough = 1.0; rimK = 0.35; col *= 0.9; } else { col = chromeOf( finK < 2.5 ? vec3( 1.0 ) : vec3( 1.25, 0.62, 0.1 ), vNormal ); rough = 0.4; } }",
  ],
  [
    "if ( gloveOn > 0.5 && ax > 0.2",
    "if ( gloveOn > 0.5 && ( handK < 0.5 || handK > 2.5 || ( handK < 1.5 ? vR.x > 0.0 : vR.x < 0.0 ) ) && ax > 0.2",
  ],
];
const gearPaint: NonNullable<typeof street.paint> = {
  key: "gear",
  head: CHROME_GLSL,
  body: BODY,
  fix: (paint) => FIXES.reduce((t, [a, b]) => t.replace(a, b), paint),
  // (A man without gear: a plain shine, both hands.)
  uniforms: () => ({ finK: { value: 0 }, handK: { value: 3 } }),
};
/**
 * From here on every man made is painted with the gear's lines in it, so a career game has one version of the paint and not a second one
 * for the one man who wears something. Before the first man is made. Returns what puts it back.
 */
export function gearPaintOn(): () => void {
  const was = street.paint;
  if (was === gearPaint) return () => undefined;
  street.paint = gearPaint;
  return () => void (street.paint === gearPaint && (street.paint = was));
}
/** His own colors, finish and gloves: values only, whatever paint he was made with. */
function repaint(man: THREE.SkinnedMesh, set: Record<string, string>, finish: number, hands: number) {
  const u = (man.material as THREE.Material).userData["paint"] as Record<string, THREE.IUniform> | undefined;
  if (!u) return;
  for (const [k, hex] of Object.entries(set)) if (u[k]) u[k].value = new THREE.Color(hex);
  if (hands < 3 && u["gloveOn"]) u["gloveOn"].value = hands ? 1 : 0;
  if (u["finK"]) u["finK"].value = finish;
  if (u["handK"]) u["handK"].value = hands;
}

// ---------------------------------------------------------------- dressing him

export function dressArcadePlayer(parts: GearParts, ctx: GearCtx): () => void {
  let man: THREE.SkinnedMesh | null = null;
  parts.root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (
      m.isSkinnedMesh &&
      m.visible &&
      m.geometry.getAttribute("aR") &&
      m.geometry.getAttribute("aK")
    )
      man = m;
  });
  // (His arcade body hasn't come down yet: the plain figure wears the plain gear.)
  if (!man) return dressCareerPlayer(parts, ctx);
  const him: THREE.SkinnedMesh = man;
  const body = new Body(him);
  if (!body.of(SHIRT).length) return () => undefined;
  const g = new Pile(body);
  const pick = (k: string) => ctx.pick[k] ?? "";
  const has = (k: string) => !!ctx.pick[k] && ctx.pick[k] !== "none";
  const { colors } = ctx;
  const paint = (hex: string, kind = CLOTH): Paint => ({ kind, c: rgb(hex) });
  const own = (k: string, plain: string, kind = CLOTH) =>
    paint(isHex(ctx.pick[k]) ? ctx.pick[k] : plain, kind);
  const close = body.of(SKIN).length > 3500;
  const [ink, white] = [paint("#14161c"), paint("#f2f3f5")];
  const trim = paint(colors.trim);
  const y: Where = (v) => v.r[1];
  const down: Where = (v) => downArm(...v.r);
  const side = (list: readonly Tri[], s: 1 | -1) =>
    list.filter((t) => (t[0].r[0] + t[1].r[0] + t[2].r[0]) * s > 0);
  const HANDS = new Set<number>([BI.handp, BI.handn, BI.fingp, BI.fingn]);
  const skin = body.of(SKIN);
  const arms = skin.filter((t) => t[0].r[1] < 0.86 && Math.abs(t[0].r[0]) > 0.12);
  const arm = { L: side(arms, 1), R: side(arms, -1) };
  const [shirt, pants, sock, shoe] = [body.of(SHIRT), body.of(PANTS), body.of(SOCK), body.of(SHOE)];

  // ---- head
  const lid = body.of(SHELL).length > 0;
  const finish = { gloss: 0, matte: 1, chrome: 2, gold: 3 }[pick("helmetFinish")] ?? 0;
  if (lid) {
    const shellC = paint(
      finish === 3 ? "#ffc23a" : finish === 2 ? "#dfe5ee" : colors.trim,
      finish > 1 ? CHROME : HARD,
    );
    shell(g, body.of(SHELL), pick("helmet"), shellC, paint("#0b0c10", HARD), close);
    if (has("mask")) {
      body.hide([CAGE]);
      cage(g, pick("mask"), own("maskColor", "#1a1c22", HARD), close);
    }
    if (has("visor"))
      visor(
        g,
        {
          clear: paint("#ffffff", GLARE),
          smoke: paint("#10131c", HARD),
          mirror: paint("#7fc4ff", CHROME),
          gold: paint("#ffbe3a", CHROME),
        }[pick("visor")] ?? paint("#10131c", HARD),
        close,
      );
  }
  const guard = own("mouthColor", "#ffffff", HARD);
  if (pick("mouth") === "in")
    g.solid(
      tube(
        [
          [-0.0215, 0.9135, 0.077],
          [-0.011, 0.9145, 0.0835],
          [0, 0.915, 0.0855],
          [0.011, 0.9145, 0.0835],
          [0.0215, 0.9135, 0.077],
        ],
        0.0046,
        10,
        6,
      ),
      guard,
      SKIN,
      BI.head,
    );
  if (pick("mouth") === "hang") {
    // A fat tag swinging off the cage (or the corner of his mouth), where nobody can miss it.
    const z = lid ? 0.142 : 0.092;
    const x = lid ? 0.036 : 0.022;
    g.solid(
      tube(
        [
          [x - 0.006, 0.909, z],
          [x, 0.899, z + 0.007],
          [x + 0.003, 0.888, z + 0.005],
        ],
        0.0036,
        6,
        5,
      ),
      guard,
      SKIN,
      BI.head,
    );
    g.solid(
      bevel(0.026, 0.036, 0.012, 0.005, close ? 2 : 1).translate(x + 0.004, 0.871, z + 0.004),
      guard,
      SKIN,
      BI.head,
    );
  }
  if (has("eyeBlack")) {
    const kind = pick("eyeBlack");
    const [x0, x1, y0, y1] = ({
      strip: [0.018, 0.047, 0.9225, 0.9345],
      paint: [0.0175, 0.05, 0.905, 0.9355],
      wide: [0.01, 0.062, 0.919, 0.9355],
    }[kind] ?? [0.018, 0.047, 0.9225, 0.9345]) as [number, number, number, number];
    const face = skin.filter((t) => t[0].r[1] > 0.89 && t[0].r[1] < 0.95 && t[0].r[2] > 0.02);
    const ax: Where = (v) => Math.abs(v.r[0]);
    // Grease runs: its lower edge comes down in three fingers.
    const low: Where =
      kind === "paint"
        ? (v) => v.r[1] - 0.012 * Math.abs(Math.sin((Math.abs(v.r[0]) - 0.0175) * 290))
        : y;
    g.tris(
      slice(slice(slice(face, ax, x0, x1), y, y0, y1), low, y0 + (kind === "paint" ? 0.004 : 0), 2),
      paint("#101117"),
      () => 0.0014,
    );
  }
  if (has("neck")) {
    const tall = pick("neck") === "collar";
    const pts = Array.from({ length: 11 }, (_, i): V3 => {
      const a = (i / 10 - 0.5) * (tall ? 4.7 : 4.1) + Math.PI;
      return [
        Math.sin(a) * 0.092,
        (tall ? 0.872 : 0.866) + 0.004 * Math.cos(a),
        -0.012 + Math.cos(a) * 0.088,
      ];
    });
    g.solid(
      tube(pts, tall ? 0.0255 : 0.0195, close ? 26 : 14, close ? 9 : 6),
      tall ? white : trim,
      SHIRT,
      BI.chest,
    );
    const end = (i: number) =>
      new THREE.SphereGeometry(tall ? 0.0255 : 0.0195, 9, 7).translate(...pts[i]!);
    for (const i of [0, 10]) g.solid(end(i), tall ? white : trim, SHIRT, BI.chest);
    // The cowboy collar stands up behind his helmet: a second roll on top.
    if (tall)
      g.solid(
        tube(
          pts.slice(2, 9).map(([a, b, c]): V3 => [a * 1.04, b + 0.028, c - 0.006]),
          0.017,
          14,
          7,
        ),
        trim,
        SHIRT,
        BI.chest,
      );
  }

  // ---- jersey
  const waist = (a: number, b: number) => slice(shirt, y, a, b);
  /** Round his middle his pants stand out past his jersey at the sides, so a belt goes round both. */
  const middle = [...shirt, ...slice(pants, y, 0.54, 0.6)];
  const fit = pick("fit");
  if (fit === "tucked" || fit === "rolled" || fit === "cropped") {
    const pant = paint(colors.pants);
    if (fit === "tucked") {
      g.tris(waist(0.55, 0.57), pant, () => 0.0012);
      g.band(middle, y, 0.566, 0.592, 0.0046, ink);
      const at = body.near(SHIRT, 0, 0.579, 0.1);
      if (at)
        g.solid(
          bevel(0.034, 0.03, 0.01, 0.004, close ? 2 : 1).translate(0, 0.579, at.r[2] + 0.007),
          paint("#d9dde6", HARD),
          SHIRT,
          BI.hips,
          at,
        );
    } else if (fit === "rolled") {
      // Turned up at the waist: one fat roll with the lining showing.
      g.band(middle, y, 0.5665, 0.6045, 0.0145, trim);
    } else {
      g.tris(waist(0.55, 0.581), pant, () => 0.0012);
      g.tris(slice(middle, y, 0.58, 0.648), { kind: SKIN, c: [0, 0, 0] }, () => 0.001);
      g.band(shirt, y, 0.641, 0.659, 0.0055, trim);
    }
  }
  if (pick("sleeveCut") === "standard")
    for (const s of ["L", "R"] as const) {
      // Loose: the sleeve goes on past his pads and stands off his arm.
      g.tris(slice(arm[s], down, 0.09, 0.136), paint(colors.jersey), (v) =>
        lerp(0.0235, 0.031, clamp((down(v) - 0.09) / 0.046)),
      );
      g.band(arm[s], down, 0.127, 0.139, 0.0335, trim);
    }
  if (has("backPlate")) {
    const high = pick("backPlate") === "high";
    const [mid, half] = high ? [0.632, 0.042] : [0.588, 0.03];
    const back = middle.filter((t) => t[0].r[2] < 0 && t[1].r[2] < 0 && t[2].r[2] < 0);
    // Wider at the top, like a shield. (In front of the name and number, below them.)
    const f =
      (k: number): Where =>
      (v) =>
        Math.max(
          (Math.abs(v.r[0]) / (0.062 + (v.r[1] - mid) * 0.28)) * k,
          (Math.abs(v.r[1] - mid) / half) * k,
        );
    g.pad(back, f(1), 0.018, trim);
    g.tris(
      slice(back, f(1.42), 0, 1),
      ink,
      (v) => 0.018 * Math.sqrt(Math.max(0, 1 - f(1)(v) ** 3)) + 0.0028,
    );
  }
  if (has("towel")) {
    const where =
      { front: 0, left: Math.PI / 2, back: Math.PI, right: -Math.PI / 2 }[pick("towel")] ?? 0;
    const flat = where === 0 || where === Math.PI;
    const [sx, cz] = [Math.sin(where), Math.cos(where)];
    const spots = [SHIRT, PANTS].map((k) =>
      body.near(k, sx * 0.2 + (flat ? 0.012 : 0), 0.565, cz * 0.2),
    );
    // (Whichever stands out further there.)
    const at = spots.sort(
      (a, b) => Math.hypot(b?.r[0] ?? 0, b?.r[2] ?? 0) - Math.hypot(a?.r[0] ?? 0, a?.r[2] ?? 0),
    )[0];
    if (at) {
      const cloth = own("towelColor", "#ffffff");
      const L = 0.158;
      // Most of the way down it swings with that leg, so a high knee pushes it and doesn't cut through.
      const leg = where === Math.PI / 2 ? BI.thighp : where === -Math.PI / 2 ? BI.thighn : null;
      const hang = (r: V3): [number, number][] => {
        const k = smooth((0.57 - r[1]) / 0.1) * (leg === null ? 0.45 : 0.7);
        return leg === null
          ? [
              [BI.hips, 1 - k],
              [BI.thighp, k / 2],
              [BI.thighn, k / 2],
            ]
          : [
              [BI.hips, 1 - k],
              [leg, k],
            ];
      };
      const lay = (w: number, h: number, d: number, y0: number, out: number, c: Paint) => {
        const b = new THREE.BoxGeometry(w, h, d, 2, 6, 1).translate(0, 0, 0);
        const p = b.getAttribute("position");
        for (let i = 0; i < p.count; i++) {
          const t = clamp((y0 + h / 2 - (y0 + p.getY(i))) / L);
          // A towel folds: one long wave down it, wider at the foot.
          p.setX(i, p.getX(i) * (0.82 + 0.3 * t));
          p.setZ(i, p.getZ(i) + 0.005 * Math.sin(t * 5 + p.getX(i) * 60) + 0.016 * t);
        }
        b.computeVertexNormals();
        b.rotateY(where).translate(
          at.r[0] * (flat ? 0 : 1) + (flat ? 0.012 : 0) + sx * out,
          y0,
          at.r[2] * (flat ? 1 : 0) + cz * out,
        );
        g.solid(b, c, SHIRT, hang, at);
      };
      lay(0.062, L, 0.0095, 0.575 - L / 2, 0.012, cloth);
      const line = lum(ctx.pick["towelColor"] ?? "#ffffff") > 0.5 ? paint(colors.jersey) : white;
      for (const up of [0.02, 0.04]) lay(0.0685, 0.0105, 0.0125, 0.575 - L + up, 0.0255, line);
    }
  }
  if (has("warmer")) {
    const at = body.near(SHIRT, 0, 0.603, 0.2);
    if (at) {
      g.band(middle, y, 0.594, 0.612, 0.004, ink);
      const z = at.r[2] + 0.024;
      g.solid(
        new THREE.CapsuleGeometry(0.036, 0.085, 5, close ? 14 : 9)
          .rotateZ(Math.PI / 2)
          .scale(1, 1, 0.82)
          .translate(0, 0.606, z),
        paint(colors.jersey),
        SHIRT,
        BI.spine,
        at,
      );
      for (const s of [-1, 1])
        g.solid(
          new THREE.TorusGeometry(0.0295, 0.0085, 6, close ? 14 : 9)
            .rotateY(Math.PI / 2)
            .scale(1, 1, 0.82)
            .translate(s * 0.066, 0.606, z),
          trim,
          SHIRT,
          BI.spine,
          at,
        );
    }
  }

  // ---- arms
  const sleeve = own("sleeveColor", "#17181c");
  const band = own("bandColor", colors.trim);
  for (const s of ["L", "R"] as const) {
    const it = arm[s];
    const cut = { full: [0.075, 0.316], half: [0.075, 0.166], shooter: [0.146, 0.316] }[
      pick(`sleeve${s}`)
    ];
    if (cut) {
      g.band(it, down, cut[0]!, cut[1]!, 0.0032, sleeve);
      // A cuff in the other tone, so black on dark skin still reads as a sleeve.
      const cuff = lum(ctx.pick["sleeveColor"] ?? "#17181c") > 0.4 ? ink : trim;
      g.band(it, down, cut[1]! - 0.012, cut[1]!, 0.0052, cuff);
      if (cut[0]! > 0.1) g.band(it, down, cut[0]!, cut[0]! + 0.012, 0.0052, cuff);
    }
    const lift = cut ? 0.003 : 0;
    const bi = pick(`bicep${s}`);
    if (bi === "band") g.band(it, down, 0.121, 0.147, 0.0088 + lift, band);
    if (bi === "double")
      for (const a of [0.117, 0.14]) g.band(it, down, a, a + 0.016, 0.0088 + lift, band);
    const el = pick(`elbow${s}`);
    // The outside of his elbow: away from the way it bends.
    const out: Where = (v) => -v.n[2] / (Math.hypot(...v.n) || 1);
    const cap = (mid: number, half: number, thick: number, c: Paint) =>
      g.pad(
        it,
        (v) => Math.max(Math.abs(down(v) - mid) / half, clamp((1 - out(v)) / 0.95, 0, 9)),
        thick + lift,
        c,
      );
    if (el === "pad") {
      g.band(it, down, 0.146, 0.194, 0.0036 + lift, ink);
      cap(0.17, 0.031, 0.021, trim);
    } else if (el === "sleeve") {
      g.band(it, down, 0.122, 0.222, 0.0036 + lift, sleeve);
      for (const a of [0.149, 0.171, 0.193]) cap(a, 0.0125, 0.0155, sleeve);
    }
    const wr = pick(`wrist${s}`);
    if (wr === "thin") g.band(it, down, 0.29, 0.307, 0.0085, band);
    if (wr === "thick") g.band(it, down, 0.262, 0.306, 0.0098, band);
    if (wr === "coach") {
      // The quarterback's play sheet: a wide black cuff with a white window and rows of plays.
      g.band(it, down, 0.238, 0.306, 0.0072, ink);
      const top = it.filter((t) =>
        t.every((v) => v.n[2] / (Math.hypot(...v.n) || 1) > -0.05 && v.n[1] > -0.35),
      );
      const win = slice(top, down, 0.248, 0.296);
      g.tris(win, white, () => 0.0092);
      for (const a of [0.255, 0.267, 0.279])
        g.tris(slice(win, down, a, a + 0.0045), paint("#e0372f"), () => 0.0099);
    }
  }

  // ---- hands
  const gl = pick("gloves");
  const gloveHex =
    gl === "gold"
      ? "#ffbf2e"
      : gl === "ridgeline"
        ? isHex(ctx.pick["gloveC"])
          ? ctx.pick["gloveC"]
          : "#0f7f8c"
        : isHex(ctx.pick["gloveC"])
          ? ctx.pick["gloveC"]
          : colors.glove;
  const righty = ctx.pick["hand"] !== "left";
  if (gl && gl !== "none") {
    const flair = gl === "gold" ? white : lum(gloveHex) > 0.45 ? ink : white;
    for (const s of ["L", "R"] as const) {
      // One glove goes on the hand he doesn't throw with.
      if (gl === "qb" && (s === "L") !== righty) continue;
      const hand = arm[s].filter((t) => HANDS.has(hostOf(t[0].w[0]![0])) || down(t[0]) > 0.3);
      g.band(
        arm[s],
        down,
        gl === "lineman" ? 0.282 : 0.297,
        0.326,
        gl === "lineman" ? 0.0115 : 0.0085,
        gl === "lineman" ? paint(gloveHex) : flair,
      );
      const back: Where = (v) =>
        (v.n[0] * (s === "L" ? 0.75 : -0.75) + v.n[1] * 0.35 + v.n[2] * -0.45) /
        (Math.hypot(...v.n) || 1);
      /** A soft plate on the back of his hand, `half` long and as wide as `wide`. */
      const plate = (mid: number, half: number, wide: number, thick: number, c: Paint) =>
        g.pad(
          hand,
          (v) =>
            Math.max(
              Math.abs(down(v) - mid) / half,
              clamp((1 - back(v)) / wide, 0, 9),
              // (Not over his thumb.)
              Math.abs(acrossHand(...v.r) + 0.006) / 0.046,
            ),
          thick,
          c,
        );
      if (gl === "lineman") plate(0.362, 0.03, 0.62, 0.0125, flair);
      if (gl === "ridgeline")
        for (const a of [0.342, 0.362, 0.382]) plate(a, 0.0085, 0.6, 0.0075, paint("#ffc928"));
      if (gl === "receiver" || gl === "gold" || gl === "qb") plate(0.356, 0.014, 0.5, 0.005, flair);
    }
  }
  const tape = pick("tapeHands");
  if (tape === "wrists" || tape === "both")
    for (const s of ["L", "R"] as const)
      for (const a of [0.272, 0.2855, 0.299]) g.band(arm[s], down, a, a + 0.0175, 0.0068, white);
  if (tape === "fingers" || tape === "both")
    for (const s of ["L", "R"] as const) {
      const fingers = arm[s].filter((t) => HANDS.has(hostOf(t[0].w[0]![0])));
      for (const a of [0.392, 0.418]) g.band(fingers, down, a, a + 0.015, 0.0032, white);
    }

  // ---- legs
  const cutoff = pick("pants");
  const skinned: Paint = { kind: SKIN, c: [0, 0, 0] };
  const hem = paint(colors.pants);
  if (cutoff === "above") {
    // His knees show: the pants stop in a rolled hem on the thigh.
    const knee = slice(pants, y, 0.25, 0.352);
    g.tris(knee, skinned, () => 0.0008);
    g.band(pants, y, 0.348, 0.366, 0.006, hem);
  } else if (cutoff === "over") {
    g.band([...sock, ...slice(pants, y, 0.24, 0.29)], y, 0.196, 0.286, 0.0088, hem);
    g.band(sock, y, 0.196, 0.21, 0.0115, paint(colors.trim));
  } else if (cutoff === "knee") g.band(pants, y, 0.2575, 0.275, 0.0045, hem);
  // Where his sock ends; above it there is only leg.
  const top = { low: 0.142, mid: 0.188, high: 0.226, knee: 0.262 }[pick("socks")] ?? 0.262;
  const legC = own("legColor", "#17181c");
  const sockHex = isHex(ctx.pick["sockC"]) ? ctx.pick["sockC"] : colors.sock;
  if (top < 0.255) {
    if (cutoff !== "over") g.tris(slice(sock, y, top - 0.002, 0.3), skinned, () => 0.0007);
    else g.tris(slice(sock, y, top - 0.002, 0.2), skinned, () => 0.0007);
    g.band(sock, y, top - 0.013, top, 0.0045, paint(sockHex));
  }
  for (const s of ["L", "R"] as const) {
    const [leg, thigh] = [side(sock, s === "L" ? 1 : -1), side(pants, s === "L" ? 1 : -1)];
    const kind = pick(`legSleeve${s}`);
    if (kind !== "calf" && kind !== "full") continue;
    const cuff = lum(ctx.pick["legColor"] ?? "#17181c") > 0.4 ? ink : trim;
    g.band(leg, y, 0.112, kind === "full" ? 0.262 : 0.24, 0.0048, legC);
    g.band(leg, y, 0.112, 0.124, 0.0068, cuff);
    if (kind === "calf") g.band(leg, y, 0.228, 0.24, 0.0068, cuff);
    // All the way up: over the knee, whether or not the pants cover it, with a pad on it.
    if (kind === "full") {
      if (cutoff === "above") g.tris(slice(thigh, y, 0.25, 0.35), legC, () => 0.003);
      const front: Where = (v) => smooth((v.n[2] / (Math.hypot(...v.n) || 1) - 0.2) / 0.5);
      if (cutoff === "above") g.band(thigh, y, 0.27, 0.334, 0.0045, legC, (v) => 0.012 * front(v));
      else g.band(leg, y, 0.226, 0.262, 0.007, legC);
    }
  }

  // ---- feet
  const cl = pick("cleats");
  const shoeHex =
    cl === "gold" ? "#ffbf2e" : isHex(ctx.pick["shoeC"]) ? ctx.pick["shoeC"] : colors.shoe;
  const shoeC = paint(shoeHex);
  const flair = lum(shoeHex) > 0.45 ? ink : white;
  if (cl === "low") g.tris(slice(shoe, y, 0.0935, 0.2), paint(sockHex), () => 0.0014);
  if (cl === "high") {
    // A tall boot with a strap round the ankle.
    g.band(sock, y, 0.095, 0.166, 0.0125, shoeC);
    g.band(sock, y, 0.128, 0.147, 0.0165, flair);
  }
  if (cl === "vantor" || cl === "gold") {
    // Speed: a bright collar, and two slashes down each side.
    const pop = cl === "gold" ? white : paint("#ff4fa3");
    g.band(sock, y, 0.097, 0.118, 0.0105, pop);
    const sides = slice(shoe, y, 0.043, 0.12);
    for (const a of [0.0585, 0.079])
      g.band(sides, (v) => v.r[1] + (v.r[2] + 0.01) * 0.62, a, a + 0.0125, 0.0042, pop);
  }
  const sp = pick("spats");
  if (sp === "tape" || sp === "both")
    for (const a of [0.1, 0.1145, 0.129])
      g.band(sock, y, a, a + 0.019, cl === "high" ? 0.0175 : 0.0105, white);
  if (sp === "spats" || sp === "both") {
    const c = own("spatColor", "#ffffff");
    const upper = slice(shoe, (v) => v.r[2] - (v.r[1] - 0.05) * 0.2, -1, 0.074);
    g.band(upper, y, 0.04, 0.2, 0.0058, c);
    g.band(sock, y, 0.097, 0.124, sp === "both" ? 0.0135 : 0.0115, c);
    const line = lum(ctx.pick["spatColor"] ?? "#ffffff") > 0.4 ? ink : white;
    g.band(upper, (v) => v.r[1] + v.r[2] * 0.45, 0.071, 0.0785, 0.0074, line);
  }

  // ---- his own paint
  const set: Record<string, string> = {};
  if (isHex(ctx.pick["sockC"])) set["sockC"] = ctx.pick["sockC"];
  if (shoeHex !== colors.shoe) set["shoeC"] = shoeHex;
  if (gl && gl !== "none") set["gloveC"] = gloveHex;
  // (Which hands are gloved: neither, his left, his right, or both.)
  repaint(him, set, finish, gl === "none" ? 0 : gl === "qb" ? (righty ? 1 : 2) : 3);

  if (g.empty) return () => undefined;
  const geo = g.build();
  const wear = new THREE.SkinnedMesh(geo, him.material);
  wear.name = "gear";
  wear.castShadow = wear.receiveShadow = true;
  wear.frustumCulled = false;
  wear.layers.mask = him.layers.mask;
  him.parent!.add(wear);
  wear.bind(him.skeleton, him.bindMatrix);
  return () => {
    wear.removeFromParent();
    geo.dispose();
  };
}
