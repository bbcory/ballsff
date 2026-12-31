/**
 * Hair and beards for the new player, from a definition (hero-look.ts). Two ways of making it, in one mesh:
 *  - grown: thin layers over the skin, each a slice through thousands of strands (buzz cuts to afros, beards);
 *  - modelled: twists, braids, locs, ponytails, as tapered tubes that follow the head and then hang.
 * Where hair starts, how it fades and the shape of a beard are curves the paint follows, so their edges stay sharp.
 */
import * as THREE from "three";
import { type BeardDef, beardDef, type HairDef, hairDef } from "./hero-look";
import { clamp, curveAt, dice, HC, lerp, type Part, type Put, Sheet, Skull, smooth, tube, type V3 } from "./hero-mesh";

export const LIP_Y = 0.90166;
type Curve = [number, number][];
const LINE: Record<string, { c: Curve; soft: number }> = {
  sharp: { c: [[0, 0.9735], [25, 0.973], [38, 0.97], [46, 0.964], [50, 0.955], [55, 0.949], [60, 0.946], [63, 0.937], [66, 0.926], [78, 0.922], [100, 0.93], [108, 0.915], [125, 0.9], [150, 0.893], [180, 0.889]], soft: 0.0008 },
  natural: { c: [[0, 0.9745], [22, 0.974], [36, 0.9725], [48, 0.963], [56, 0.951], [63, 0.941], [68, 0.928], [78, 0.922], [100, 0.93], [108, 0.913], [125, 0.898], [150, 0.89], [180, 0.885]], soft: 0.0042 },
  round: { c: [[0, 0.977], [18, 0.976], [32, 0.972], [44, 0.963], [54, 0.95], [62, 0.938], [68, 0.926], [78, 0.922], [100, 0.93], [108, 0.915], [125, 0.9], [150, 0.892], [180, 0.888]], soft: 0.001 },
  high: { c: [[0, 0.981], [25, 0.9805], [38, 0.978], [46, 0.972], [52, 0.96], [58, 0.95], [63, 0.939], [67, 0.926], [78, 0.922], [100, 0.93], [108, 0.915], [125, 0.9], [150, 0.893], [180, 0.889]], soft: 0.001 },
  peak: { c: [[0, 0.967], [8, 0.973], [20, 0.979], [32, 0.978], [44, 0.968], [54, 0.952], [62, 0.94], [67, 0.927], [78, 0.922], [100, 0.93], [108, 0.914], [125, 0.899], [150, 0.891], [180, 0.887]], soft: 0.002 },
  back: { c: [[0, 0.978], [10, 0.981], [22, 0.99], [34, 0.993], [44, 0.988], [52, 0.97], [60, 0.95], [66, 0.93], [78, 0.922], [100, 0.93], [108, 0.914], [125, 0.899], [150, 0.891], [180, 0.887]], soft: 0.0035 },
};
/** Where a fade starts to thicken and where it is full. The last number: how bare it starts. */
const FADE: Record<string, [number, number, number]> = { none: [-9, -8, 1], taper: [0.893, 0.924, 0.25], low: [0.905, 0.944, 0.2], mid: [0.918, 0.962, 0.14], high: [0.936, 0.976, 0.12], skin: [0.944, 0.968, 0] };

/** Everything the paint needs to know about where hair is (uniforms shared by the skin and the hair). */
export function hairMap(style: string, line: string | undefined, fade: string | undefined, beard: string) {
  const h = hairDef(style);
  const b = beardDef(beard);
  const l = LINE[line ?? (h.group === "Long" ? "natural" : "sharp")] ?? LINE["sharp"]!;
  const f = FADE[fade ?? h.fade ?? "none"] ?? FADE["none"]!;
  const lines: THREE.Vector4[] = [];
  const low: Curve = b.low ? b.low.map(([a, y]) => [a, LIP_Y + y / 1000]) : [[0, 0.8725], [22, 0.8715], [40, 0.868], [60, 0.871], [90, 0.888]];
  for (let i = 0; i <= 36; i++) {
    const az = i * 5;
    lines.push(new THREE.Vector4(h.len ? curveAt(l.c, az) : 2, LIP_Y + curveAt(b.up, az) / 1000, curveAt(low, az), 0));
  }
  return { h, b, lines, soft: l.soft, fade: new THREE.Vector3(...f), mus: b.mus ?? 0, strip: h.strip ?? 0, pat: h.pat === "waves" ? 1 : h.pat === "rows" ? 2 : 0 };
}
export type HairMap = ReturnType<typeof hairMap>;

/** Shader side of the map: `hairAt` and `beardAt` say how much grows at a place on the resting head. */
export const HAIR_GLSL = `
uniform vec4 lines[37]; uniform vec3 fadeK; uniform float edgeK, musK, stripK; uniform int patK;
vec4 lineAt( float az ) { float f = clamp( az / 5.0, 0.0, 35.99 ); int i = int( f ); return mix( lines[ i ], lines[ i + 1 ], fract( f ) ); }
float azOf( vec3 r ) { return degrees( abs( atan( r.x, r.z - 0.018 ) ) ); }
float fadeAt( vec3 r ) { float y = r.y + 0.012 * smoothstep( 0.0, 0.05, -r.z ); return smoothstep( fadeK.x, fadeK.y, y ); }
float rowAt( vec3 r ) { return abs( sin( atan( r.x, max( 0.004, r.y - 0.915 ) ) * 13.0 ) ); }
float hairAt( vec3 r, float ear ) {
  float m = smoothstep( -edgeK, edgeK, r.y - lineAt( azOf( r ) ).x ) * ( 1.0 - smoothstep( 0.25, 0.39, ear ) );
  return m;
}
float stripAt( vec3 r ) { return stripK > 0.0 ? 1.0 - smoothstep( stripK - 0.0007, stripK + 0.0007, abs( r.x ) ) : 1.0; }
float beardAt( vec3 r, float lip, float ear ) {
  float az = azOf( r ); vec4 c = lineAt( az );
  float b = smoothstep( -0.0013, 0.0013, c.y - r.y ) * smoothstep( -0.004, 0.004, r.y - c.z ) * ( 1.0 - smoothstep( 79.0, 86.0, az ) );
  float m = musK > 0.0 ? ( 1.0 - smoothstep( musK - 3.0, musK + 1.5, az ) ) * smoothstep( ${(LIP_Y + 0.0012).toFixed(5)}, ${(LIP_Y + 0.0034).toFixed(5)}, r.y + 0.00006 * az ) * ( 1.0 - smoothstep( ${(LIP_Y + 0.0098).toFixed(5)}, ${(LIP_Y + 0.0132).toFixed(5)}, r.y + 0.00030 * az ) ) : 0.0;
  return max( b, m ) * clamp( 1.0 - lip * 2.2, 0.0, 1.0 ) * ( 1.0 - smoothstep( 0.2, 0.36, ear ) ) * step( 0.0, r.z );
}`;

const rad = Math.PI / 180;
const azDeg = (x: number, z: number) => Math.abs(Math.atan2(x, z - HC[2])) / rad;

interface Wear {
  map: HairMap;
  level: 0 | 1 | 2;
  seed: number;
  /** A headband: its height at the front and half its width, or null. */
  band: { y: (az: number) => number; half: number } | null;
  /** Modelled hair laid over his head, and the head it was made on. */
  piece?: Part | undefined;
  plain?: Skull | undefined;
}

/** All of it. Null when he is bald and shaven. */
export function growHair(skin: Part, skull: Skull, put: Put, w: Wear): THREE.BufferGeometry | null {
  const g = new Sheet(put);
  const { h, b } = w.map;
  if (h.len) shells(g, skin, w, h, null);
  if (h.locks) locks(g, skull, w, h);
  if (w.piece && w.plain) lay(g, w.piece, w.plain, skull);
  // From across the floor a short beard is paint.
  if (b.len > (w.level === 2 ? 0.004 : 0)) shells(g, skin, w, h, b);
  return g.ix.length ? g.build() : null;
}

/** A hairpiece, moved out or in to where his own head is. */
function lay(g: Sheet, p: Part, from: Skull, to: Skull) {
  const o = g.size;
  for (let i = 0; i < p.v; i++) {
    const [x, y, z] = [p.rest[i * 3]! - HC[0], p.rest[i * 3 + 1]! - HC[1], p.rest[i * 3 + 2]! - HC[2]];
    const r = Math.hypot(x, y, z) || 1;
    const [az, el] = [Math.atan2(x, z), Math.acos(clamp(y / r, -1, 1))];
    // Hair that hangs below his ears doesn't follow his chin.
    const k = (to.at(az, Math.min(el, 1.75)) - from.at(az, Math.min(el, 1.75)) + 0.0006) / r + 1;
    g.add(HC[0] + x * k, HC[1] + y * (el > 1.75 ? 1 : k), HC[2] + z * k, p.nor[i * 3]!, p.nor[i * 3 + 1]!, p.nor[i * 3 + 2]!, p.uv[i * 2]!, p.uv[i * 2 + 1]!, p.bi, p.bw, i * 4, clamp(1 - y / r / 1.4) * 255, 0, p.ao[i]!, 5);
  }
  for (const i of p.ix) g.ix.push(i + o);
}

function shells(g: Sheet, d: Part, w: Wear, h: HairDef, beard: BeardDef | null) {
  const L0 = beard ? beard.len : h.len;
  const most = [30, 11, 5][w.level]!;
  const layers = Math.max(w.level === 2 ? 2 : 3, Math.min(most, Math.round(most * (0.22 + L0 / 0.02))));
  const { lines, fade } = w.map;
  const at = (az: number, k: "x" | "y" | "z") => {
    const f = clamp(az / 5, 0, 35.99);
    const i = Math.floor(f);
    return lerp(lines[i]![k], lines[i + 1]![k], f - i);
  };
  // Which corners have any hair (with room to spare: the paint draws the real edge).
  const grows = new Uint8Array(d.v);
  for (let i = 0; i < d.v; i++) {
    const [x, y, z] = [d.rest[i * 3]!, d.rest[i * 3 + 1]!, d.rest[i * 3 + 2]!];
    if (y < 0.855) continue;
    const az = azDeg(x, z);
    if (beard) grows[i] = z > -0.01 && az < 92 && ((y < at(az, "y") + 0.004 && y > at(az, "z") - 0.006) || (!!beard.mus && az < beard.mus + 6 && y > LIP_Y - 0.002 && y < LIP_Y + 0.017)) ? 1 : 0;
    else grows[i] = y > at(az, "x") - 0.008 && (!h.strip || Math.abs(x) < h.strip + 0.008) ? 1 : 0;
  }
  const ids = new Map<number, number>();
  const keys: number[] = [];
  const tri: number[] = [];
  for (let i = 0; i < d.ix.length; i += 3) {
    const t = [d.ix[i]!, d.ix[i + 1]!, d.ix[i + 2]!];
    if (!grows[t[0]!] && !grows[t[1]!] && !grows[t[2]!]) continue;
    for (const k of t) {
      if (!ids.has(k)) (ids.set(k, keys.length), keys.push(k));
      tri.push(ids.get(k)!);
    }
  }
  for (let q = 1; q <= layers; q++) {
    const t = q / layers;
    const o = g.size;
    for (const i of keys) {
      const [rx, ry, rz] = [d.rest[i * 3]!, d.rest[i * 3 + 1]!, d.rest[i * 3 + 2]!];
      const [x, y, z] = [d.pos[i * 3]!, d.pos[i * 3 + 1]!, d.pos[i * 3 + 2]!];
      let [nx, ny, nz] = [d.nor[i * 3]!, d.nor[i * 3 + 1]!, d.nor[i * 3 + 2]!];
      const az = Math.atan2(rx, rz - HC[2]);
      let [L, mx, my, mz, up] = [L0, 0, 0, 0, 1];
      if (beard) {
        // Fuller down the front; the chin's hangs.
        const front = smooth(Math.cos(az) * 1.7 - 0.35);
        L *= 0.35 + 0.65 * front;
        // Trimmed round the mouth.
        L *= 0.22 + 0.78 * smooth((Math.hypot((ry - LIP_Y) * 1.15, Math.max(0, Math.abs(rx) - 0.012)) - 0.006) / 0.012);
        const low = smooth((LIP_Y - 0.008 - ry) / 0.018) * front;
        const c = (beard.chin ?? 0) * low * (beard.v === "ducktail" ? 1 - 0.6 * smooth(Math.abs(rx) / 0.022) : 1);
        [mx, my, mz] = [beard.v === "ducktail" ? -rx * 0.45 * low : 0, -c - L * 0.35, c * 0.4];
      } else {
        const yy = ry + 0.012 * smooth(-rz / 0.05);
        const high = smooth((ry - 0.942) / 0.036);
        up = fade.x > 0 ? smooth((yy - fade.x) / (fade.y - fade.x)) : 1;
        L *= fade.x > 0 ? lerp(0.05, 1, up) : lerp(h.side ?? 1, 1, high);
        // Hair thins into the skin at the hairline.
        L *= 0.35 + 0.65 * smooth((ry - at(Math.abs(az) / rad, "x")) / 0.012);
        if (h.strip) L *= Math.sqrt(clamp(1 - (rx / (h.strip + 0.003)) ** 2));
        // A level top: every strand stops at the same height, and the sides go straight up.
        if (h.flat) {
          const k = smooth((ry - 0.938) / 0.028);
          [nx, ny, nz] = [nx * lerp(1, 0.16, k), lerp(ny, 1, k * 0.9), nz * lerp(1, 0.16, k)];
          L = Math.min(L, Math.max(0.001, (h.flat - y) / Math.max(0.35, ny)));
        }
        if (w.band) {
          const dy = ry - w.band.y(az);
          const big = L0 > 0.012;
          const press = dy > 0 ? smooth((dy - w.band.half * 0.75) / (big ? 0.014 : 0.006)) : smooth((-dy - w.band.half * 0.75) / (big ? 0.022 : 0.006)) * (big ? 0.72 : 1);
          L *= 0.1 + 0.9 * press;
        }
        if (h.comb) {
          const way: V3 = h.way === "front" ? [0, -0.25, 1] : h.way === "back" ? [0, -0.1, -1] : h.way === "side" ? [rx > 0.02 ? 1 : -1, -0.25, 0.25] : [Math.sin(az) * 0.4, -1, Math.cos(az) * 0.25];
          const dot = way[0] * nx + way[1] * ny + way[2] * nz;
          const k = h.comb * L * t;
          [mx, my, mz] = [(way[0] - nx * dot) * k, (way[1] - ny * dot) * k, (way[2] - nz * dot) * k];
          L *= 1 - 0.55 * h.comb * (h.way === "front" ? 1 - 0.7 * smooth(Math.cos(az) * 1.5 - 0.4) : 1);
        }
      }
      const f = L * t;
      const s = beard ? t * t : t;
      g.add(x + nx * f + mx * s, y + ny * f + my * s, z + nz * f + mz * s, nx, ny, nz, d.uv[i * 2]!, d.uv[i * 2 + 1]!, d.bi, d.bw, i * 4, Math.round(t * 255), beard ? d.a[i]! : Math.round(up * 255), d.b[i]!, beard ? 1 : 0, rx, ry, rz, 0);
    }
    for (const k of tri) g.ix.push(k + o);
  }
}

export function locks(g: Sheet, sk: Skull, w: Pick<Wear, "map" | "level" | "seed" | "band"> & { /** A hat is on: what would stand out from under it hangs by his ears. */ under?: boolean }, h: HairDef) {
  const lk = h.locks!;
  const rnd = dice(w.seed + 11);
  const { lines, fade } = w.map;
  const lineY = (az: number) => {
    const f = clamp(Math.abs(((((az + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI) / rad / 5, 0, 35.99);
    const i = Math.floor(f);
    return lerp(lines[i]!.x, lines[i + 1]!.x, f - i);
  };
  const n = Math.round(lk.n * [1, 0.8, 0.45][w.level]!);
  const thick = lk.r * [1, 1.1, 1.4][w.level]!;
  const sides = [7, 5, 3][w.level]!;
  const steps = [9, 6, 4][w.level]!;
  const bandOff = (az: number, y: number) => !!w.band && Math.abs(y - w.band.y(az)) < w.band.half + 0.0025;
  const draw = (pts: V3[], r = thick, o: { flat?: number; loose?: boolean; side?: V3 } = {}) =>
    tube(g, pts, (u) => r * (0.82 + 0.18 * Math.sin(Math.min(1, u * 6) * 1.57)) * (u > 0.93 ? 0.5 : 1) * (lk.go === "ribbon" ? 1 - 0.55 * u : 1 - 0.18 * u), sides, [0, Math.round((lk.twist ?? 0) * 80), Math.round(rnd() * 255), 2], [0, 0, 0, 0], o);
  /** Spread evenly over whatever part of the scalp has real length. */
  const roots: [number, number][] = [];
  for (let i = 0; i < n * 6 && roots.length < n; i++) {
    const el = Math.acos(1 - ((i + 0.5) / (n * 1.9)) * 1.25);
    if (!(el < 2.2)) break;
    const az = i * 2.39996 + (rnd() - 0.5) * 0.25;
    const p = sk.spot(az, el);
    const yy = p[1] + 0.012 * smooth(-p[2] / 0.05);
    if (p[1] < lineY(az) + 0.0035 || (fade.x > 0 && yy < lerp(fade.x, fade.y, 0.75)) || bandOff(az, p[1])) continue;
    roots.push([az, el]);
  }
  if (lk.go === "stand") {
    for (const [az, el] of roots) {
      const a = sk.spot(az, el, 0.0008);
      const len = lk.len * (0.8 + rnd() * 0.4);
      const [da, de] = [az + (rnd() - 0.5) * 0.5, clamp(el + (rnd() - 0.45) * 0.4, 0, 2.2)];
      const out: V3 = [Math.sin(da) * Math.sin(de), Math.cos(de), Math.cos(da) * Math.sin(de)];
      const q = Math.hypot(out[0] * 0.22, 1, out[2] * 0.22);
      const d: V3 = w.under ? [(out[0] * 0.22) / q, -1 / q, (out[2] * 0.22) / q] : out;
      const droop = w.under ? 0 : clamp((len - 0.012) / 0.03) * 0.95;
      const k = [5, 4, 3][w.level]!;
      const pts: V3[] = [];
      for (let i = 0; i <= k; i++) {
        const f = i / k;
        pts.push([a[0] + d[0] * len * f, a[1] + d[1] * len * f - droop * f * f * len, a[2] + d[2] * len * f]);
      }
      draw(pts);
    }
    return;
  }
  /** From its root down over the head, then hanging free: `len` in all. */
  const hang = (az0: number, el0: number, len: number, r: number, o: { flat?: number; wide?: number } = {}) => {
    // Hair at the front goes round to the side of his face.
    const a = ((((az0 + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    const s = a < 0 ? -1 : 1;
    const to = s * Math.max(Math.abs(a), 1.12 + rnd() * 0.16);
    const lift = 0.0012 + r * 0.4 + rnd() * 0.0045;
    const turn = 1.5;
    const over = Math.max(0, turn - el0) * 0.056;
    const pts: V3[] = [];
    const nOver = over > 0.012 ? Math.max(2, Math.round(steps * 0.45)) : 1;
    for (let i = 0; i <= nOver; i++) {
      const f = i / nOver;
      pts.push(sk.spot(lerp(a, to, smooth(f * 1.15)), lerp(el0, Math.max(el0, turn), f), (i ? lift : 0.0004) + 0.0015 * Math.sin(f * 3.14)));
    }
    const p = pts[pts.length - 1]!;
    const drop = Math.max(0.012, len - over);
    const back = Math.cos(to) < 0.05;
    const sway = (rnd() - 0.5) * 0.008;
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      const y = p[1] - drop * f;
      const past = smooth((0.89 - y) / 0.05);
      // Below the jaw: down his back, or forward of the shoulder.
      pts.push([p[0] * (1 + 0.1 * Math.sin(f * 2) - (back ? 0.05 : -0.1) * past) + sway * f, y, p[2] + (back ? -0.02 - 0.03 * smooth((0.86 - y) / 0.04) : 0.03 + 0.012 * smooth((0.85 - y) / 0.04)) * past - (back ? 0.006 * f : 0)]);
    }
    draw(pts, r, { loose: true, ...(o.flat ? { flat: o.flat, side: [Math.cos(to), 0, -Math.sin(to)] } : {}) });
  };
  if (lk.go === "hang" || lk.go === "ribbon") for (const [az, el] of roots) hang(az, el, lk.len * (0.86 + rnd() * 0.28) + Math.max(0, 1.2 - el) * 0.02, thick, lk.go === "ribbon" ? { flat: 2.4 } : {});
  else if (lk.go === "tails") for (let i = 0; i < n; i++) hang(Math.PI + ((i - (n - 1) / 2) / n) * 2.3, 1.72, lk.len * (0.85 + rnd() * 0.3), thick);
  else {
    // Gathered: everything runs back to a tie, then up, round or down.
    const tie = lk.go === "pony" ? sk.spot(Math.PI, 1.0, 0.003) : sk.spot(Math.PI, 0.52, 0.002);
    const m = Math.min(roots.length, Math.round(n * (lk.go === "bun" ? 0.6 : 1)));
    for (let i = 0; i < m && h.pat !== "rows"; i++) {
      const [az, el] = roots[Math.floor((i / m) * roots.length)]!;
      const pts: V3[] = [];
      const [A, T] = [sk.spot(az, el, 0), tie];
      for (let q = 0; q <= 4; q++) {
        const f = q / 4;
        const p: V3 = [lerp(A[0], T[0], f), lerp(A[1], T[1], f), lerp(A[2], T[2], f)];
        const d = [p[0] - HC[0], p[1] - HC[1], p[2] - HC[2]] as const;
        const l = Math.hypot(...d) || 1;
        pts.push(f === 1 ? T : sk.spot(Math.atan2(d[0], d[2]), Math.acos(clamp(d[1] / l, -1, 1)), 0.0045));
      }
      draw(pts, thick * 0.9, lk.twist ? {} : { flat: 2.6, side: [Math.cos(az), 0, -Math.sin(az)] });
    }
    if (lk.go === "bun") {
      // Coils wound round each other.
      const R = 0.0105 + thick * 1.3;
      const c: V3 = [tie[0], tie[1] + 0.007, tie[2] - 0.009];
      for (let k = 0; k < 3; k++) {
        const pts: V3[] = [];
        for (let i = 0; i <= 16; i++) {
          const f = (i / 16) * Math.PI * 2;
          const rr = R * [1, 0.8, 0.42][k]!;
          const up = [-0.002, 0.005, 0.0095][k]!;
          pts.push([c[0] + Math.sin(f) * rr, c[1] + up + Math.cos(f) * rr * 0.55, c[2] + Math.cos(f) * rr * 0.65 - up * 0.8]);
        }
        draw(pts, thick * 1.75);
      }
    } else {
      const cnt = Math.max(8, Math.round(n * 0.7));
      for (let i = 0; i < cnt; i++) {
        const [f0, wd] = [i * 2.39996, Math.sqrt((i + 0.5) / cnt)];
        const [ox, oz] = [Math.cos(f0) * wd, Math.sin(f0) * wd];
        const pts: V3[] = [tie];
        const len = lk.len * (0.85 + rnd() * 0.3);
        for (let q = 1; q <= steps; q++) {
          const f = q / steps;
          if (lk.go === "up") pts.push([tie[0] + ox * 0.034 * Math.sin(f * 1.7), tie[1] + len * (0.95 * Math.sin(f * 2.2) - 0.25 * f * wd), tie[2] - 0.004 + oz * 0.034 * Math.sin(f * 1.7) - 0.01 * f]);
          else pts.push([tie[0] + ox * 0.013 * smooth(f * 2.2), tie[1] + 0.012 * Math.sin(Math.min(1, f * 3) * 3.14) - len * f, tie[2] - 0.02 * smooth(f * 4) + oz * 0.009 * smooth(f * 2) - 0.012 * smooth((0.86 - (tie[1] - len * f)) / 0.05)]);
        }
        draw(pts, thick, { loose: lk.go === "pony", ...(lk.twist ? {} : { flat: 1.6 }) });
      }
      // The tie itself.
      const ring: V3[] = [];
      for (let i = 0; i <= 10; i++) ring.push([tie[0] + Math.sin((i / 10) * 6.283) * 0.008, tie[1] + 0.003 + Math.cos((i / 10) * 6.283) * 0.008, tie[2] - 0.008]);
      tube(g, ring, () => 0.0028, sides, [0, 0, 0, 3], [0, 0, 0, 0]);
    }
  }
}

const NOISE = `
float h21( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
vec2 h22( vec2 p ) { float n = h21( p ); return vec2( n, h21( p + n * 17.3 ) ); }
float vn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h21( i ), h21( i + vec2( 1, 0 ) ), f.x ), mix( h21( i + vec2( 0, 1 ) ), h21( i + vec2( 1, 1 ) ), f.x ), f.y ); }`;
export { NOISE };

export const mapUniforms = (m: HairMap) => ({ lines: { value: m.lines }, fadeK: { value: m.fade }, edgeK: { value: m.soft }, musK: { value: m.mus }, stripK: { value: m.strip }, patK: { value: m.pat } });

export function hairMaterial(m: HairMap, hair: string, tips: string | undefined, beard: string, locksT: THREE.Texture | null): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9, metalness: 0, envMapIntensity: 0.25, alphaToCoverage: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  const { h, b } = m;
  const u = {
    ...mapUniforms(m),
    locksT: { value: locksT },
    hairC: { value: new THREE.Color(hair) },
    tipC: { value: new THREE.Color(tips ?? hair) },
    beardC: { value: new THREE.Color(beard) },
    many: { value: new THREE.Vector2(h.many ?? 420, b.len > 0.005 ? 480 : 660) },
    curl: { value: new THREE.Vector2(h.curl ?? 0.6, b.len > 0.005 ? 1 : 0.7) },
    thick: { value: h.thick ?? 1 },
    tuft: { value: new THREE.Vector2(h.tuft ?? 0.5, 0.35) },
    dens: { value: b.v === "stubble" ? 0.22 : b.len < 0.002 ? 0.6 : 1 },
    sheen: { value: (h.curl ?? 0.6) < 0.3 ? 1 : 0.25 },
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aK; attribute vec4 aR; varying vec4 vK; varying vec3 vR; varying vec2 vU; flat varying int vKind;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvK = aK; vR = aR.xyz; vU = uv; vKind = int( aK.w * 255.0 + 0.5 );");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec4 vK; varying vec3 vR; varying vec2 vU; flat varying int vKind; uniform vec3 hairC, tipC, beardC; uniform vec2 many, curl, tuft; uniform float thick, dens, sheen; uniform sampler2D locksT;${NOISE}${HAIR_GLSL}`)
      .replace(
        "#include <map_fragment>",
        `int kind = vKind;
         float shine = 0.0;
         if ( kind == 5 ) {
           vec4 t = texture2D( locksT, vU );
           diffuseColor.a = t.g; if ( t.g < 0.28 ) discard;
           diffuseColor.a = smoothstep( 0.28, 0.6, t.g );
           diffuseColor.rgb = mix( hairC, tipC, smoothstep( 0.55, 0.9, vK.x ) ) * mix( 0.35, 1.45, t.r ) * mix( 0.35, 1.0, vK.z );
           shine = 0.55 * t.r;
         } else if ( kind >= 2 ) {
           // A lock: strands wound round it.
           float tw = vK.y * 255.0 / 80.0;
           float w = tw > 1.5 ? abs( sin( vU.y * 1.35 + ( vU.x < 0.5 ? 1.0 : -1.0 ) * vU.x * 6.283 ) ) : tw > 0.7 ? 0.5 + 0.5 * sin( vU.y * 1.9 + vU.x * 6.283 ) : tw > 0.1 ? vn( vec2( vU.x * 7.0, vU.y * 1.3 ) ) : vn( vec2( vU.x * 26.0, vU.y * 0.25 ) );
           diffuseColor.rgb = kind == 3 ? vec3( 0.012 ) : mix( hairC, tipC, smoothstep( 0.45, 0.8, vK.x ) ) * mix( 0.42, 1.12, w ) * ( 0.8 + 0.4 * vK.z ) * mix( 0.6, 1.0, smoothstep( 0.0, 0.2, vK.x ) );
           shine = tw < 0.1 ? 0.6 : 0.15;
         } else {
           bool be = kind == 1;
           float t = vK.x; float n = be ? many.y : many.x; float cu = be ? curl.y : curl.x;
           vec2 q = mat2( 0.83, 0.56, -0.56, 0.83 ) * vU * n;
           q += cu * 0.85 * t * ( vec2( vn( q * 0.55 + t * 2.3 ), vn( q * 0.55 + 31.0 - t * 2.1 ) ) - 0.5 ) * 2.2;
           vec2 id = floor( q ); vec2 f = fract( q ) - 0.5; vec2 r = h22( id ); f -= ( r - 0.5 ) * 0.8;
           float tf = be ? tuft.y : tuft.x;
           float clump = 0.5 + 0.5 * mix( 0.8, vn( vU * n * 0.17 ), tf );
           float tall = ( 0.45 + 0.55 * r.y ) * mix( 0.7, 1.25, clump );
           float here = be ? beardAt( vR, vK.y, vK.z ) : hairAt( vR, vK.z ) * stripAt( vR );
           float lit = 1.0;
           if ( ! be && patK == 2 ) { float c = rowAt( vR ); float al = atan( vR.z, vR.y - 0.915 ) * 46.0; tall *= smoothstep( 0.1, 0.8, c ); clump *= smoothstep( 0.1, 0.8, c ); here *= smoothstep( 0.07, 0.2, c ); lit = 0.55 + 0.7 * abs( sin( al + ( fract( atan( vR.x, max( 0.004, vR.y - 0.915 ) ) * 4.138 ) < 0.5 ? 1.0 : -1.0 ) * c * 2.0 ) ); }
           if ( ! be && patK == 1 ) { float dd = distance( vR, vec3( 0.0, 0.998, -0.022 ) ); lit = 0.5 + 0.9 * smoothstep( -0.5, 0.9, sin( dd * 1150.0 + 2.2 * vn( vR.xz * 90.0 ) + 1.3 * vn( vR.xy * 210.0 ) ) ); }
           float wide = 0.62 * thick * ( 1.0 - 0.72 * t / max( tall, 0.05 ) );
           float px = max( fwidth( vU.x ), fwidth( vU.y ) ) * n;
           float far = smoothstep( 0.35, 1.1, px );
           float strand = t > tall ? 0.0 : 1.0 - smoothstep( wide - 0.10 - px * 0.5, wide + px * 0.5, length( f ) );
           strand = mix( strand, 1.0 - smoothstep( clump - 0.16, clump + 0.16, t ), far );
           float thin = be ? dens : mix( mix( fadeK.z, 1.0, vK.y ), 1.0, step( 0.98, vK.y ) );
           diffuseColor.a = strand * smoothstep( 0.30, 0.55, here + ( r.x - 0.5 ) * 0.22 * ( 1.0 - far ) ) * mix( 1.0, thin, far );
           if ( ! be && r.x > thin + 0.25 ) discard;
           if ( diffuseColor.a < 0.06 ) discard;
           vec3 col = be ? beardC : mix( hairC, tipC, smoothstep( 0.4, 0.75, t ) );
           diffuseColor.rgb = col * mix( 0.34, 1.0, t ) * ( 0.75 + 0.5 * r.x ) * mix( 0.42 + 1.16 * vn( vU * n * 0.24 ), 0.8 + 0.4 * vn( vU * n * 0.24 ), max( far, 1.0 - tf ) ) * lit;
           shine = be ? 0.05 : sheen * 0.28;
         }`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix( 0.95, 0.5, shine );")
      // Black hair is black: only combed hair shines.
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n material.specularColor *= mix( 0.16, 0.8, shine ); material.specularColorBlended *= mix( 0.16, 0.8, shine );");
  };
  mat.customProgramCacheKey = () => "hero-hair-3";
  return mat;
}
