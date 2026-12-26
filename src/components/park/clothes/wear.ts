/**
 * Everyday clothes on the arcade player (docs/arcade-style.md). They are clay like he is (scripts/athlete/arcade/street.py), on his
 * joints, with his build's sliders, joined into his one mesh and painted by his one shader: no extra draw. What they cover is left out
 * of him, so nothing comes through and he weighs no more than in a uniform. Hats are shaped round his own head here.
 *
 * What he wears is part of his gear (`GearPick`), under the names in `OUTFIT_KEYS`. Without `clTop` he is in uniform.
 */
import * as THREE from "three";
import type { GearPick } from "@/lib/career/contract";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { BI } from "@/components/rebuild/athlete/athlete";
import { decode, type Pile, type Shaped, type Street, street } from "@/components/rebuild/athlete/arcade";
import { clamp, downArm, HC, lerp, type Skull, smooth, type V3 } from "@/components/rebuild/athlete/hero-mesh";
import { STREET_FILES, STREET_LEVELS } from "./street-data";

type Level = 0 | 1 | 2;
export const PATTERNS = ["plain", "block", "stripes", "slash", "patches"] as const;
export type Pattern = (typeof PATTERNS)[number];
/** One set of clothes, as the closet and saves know it. Colors are hex. */
export interface Outfit {
  top: "hoodie";
  topA: string;
  topB: string;
  topP: Pattern;
  low: "joggers";
  lowA: string;
  lowB: string;
  hat: "none" | "cap" | "capback" | "beanie";
  hatA: string;
  hatB: string;
  shoe: string;
  shoeB: string;
  sole: string;
}
/** The outfit as his gear, which every scene already hands to him. */
export const gearOfOutfit = (o: Outfit): GearPick => ({ clTop: o.top, clTopA: o.topA, clTopB: o.topB, clTopP: o.topP, clLow: o.low, clLowA: o.lowA, clLowB: o.lowB, clHat: o.hat, clHatA: o.hatA, clHatB: o.hatB, shoeC: o.shoe, trimC: o.shoeB, soleC: o.sole });

const packs: (Record<string, Shaped> | undefined)[] = [];
const waits: (Promise<void> | undefined)[] = [];
/** Brings the clothes down, for one size of player. Until it is done everybody stays in uniform. */
export function loadStreet(level: Level = 1): Promise<void> {
  if (!arcadeOn()) return Promise.resolve();
  street.wear = wear;
  return (waits[level] ??= fetch(`/rebuild-data/arcade/${STREET_FILES[level]}`)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`street ${r.status}`))))
    .then((b) => void (packs[level] = decode(b, level, STREET_LEVELS[level]!)))
    .catch((e) => {
      waits[level] = undefined;
      throw e;
    }));
}

export const streetReady = (level: Level = 1): boolean => !!packs[level];
/**
 * What a game hands to a player, asked once, before the first whistle: his clothes if they are here for every size he may be drawn at,
 * and otherwise a plain uniform for the whole game. A file that comes late never changes him in the middle of one.
 */
export const gearForGame = (o: Outfit | undefined, levels: Level[] = [1, 2]): GearPick => (o && levels.every(streetReady) ? gearOfOutfit(o) : {});

// ── hats: rings round his own head ──────────────────────────────────────────

const HEAD = new Uint8Array([BI.head, 0, 0, 0]);
const ONE = new Uint8Array([255, 0, 0, 0]);
/** How low a hat comes, going round from his nose: brow, over the ear, back of the head. */
const rim = (kind: string, az: number): number => {
  const c = Math.cos(kind === "capback" ? az + Math.PI : az);
  if (kind === "beanie") return 0.958 + (c > 0 ? 0.032 * smooth(c) : 0.03 * c);
  return kind === "capback" ? 0.968 - 0.006 * c + (Math.cos(az) > 0 ? 0.018 * smooth(Math.cos(az)) : 0) : 0.968 + (c > 0 ? 0.027 * smooth(c) : 0.02 * c);
};
function hat(g: Pile, sk: Skull, kind: string, level: Level) {
  const [A, E] = ([[56, 12], [36, 8], [20, 5]] as const)[level];
  const mean = Array.from({ length: 12 }, (_, i) => sk.at((i / 12) * Math.PI * 2, 0.9)).reduce((a, b) => a + b, 0) / 12;
  const turn = kind === "capback" ? Math.PI : 0;
  /** How far the cloth is from the middle of his head: his own shape, evened out, never inside it. */
  const out = (az: number, el: number, off: number) => {
    const s = sk.at(az, el);
    const near = (sk.at(az + 0.25, el) + sk.at(az - 0.25, el)) / 2;
    return Math.max(s + 0.004, lerp((s + near) / 2, mean * (el < 0.7 ? 1.01 : 1), 0.22 * (1 - smooth((el - 0.7) / 0.7)))) + off;
  };
  const place = (az: number, el: number, r: number): V3 => [HC[0] + Math.sin(az) * Math.sin(el) * r, HC[1] + Math.cos(el) * r, HC[2] + Math.cos(az) * Math.sin(el) * r];
  // [share of the way up from the rim, off his head, which part]
  const prof: [number, number, number][] = kind === "beanie" ? [[0, -0.0042, 0], [0, 0.0062, 0], [0.001, 0.0085, 2], [0.03, 0.0125, 2], [0.2, 0.0135, 2], [0.255, 0.0115, 2], [0.262, 0.0065, 1]] : [[0, -0.0042, 0], [0, 0.0042, 0], [0.001, 0.0062, 1], [0.03, 0.0082, 1]];
  const from = prof.at(-1)![0];
  for (let e = 1; e <= E; e++) prof.push([lerp(from, 1, e / E), kind === "beanie" ? 0.0075 + 0.013 * smooth((e / E - 0.25) / 0.75) : 0.009, 1]);
  const rows: V3[][] = prof.map(([t, off]) =>
    Array.from({ length: A + 1 }, (_, j) => {
      const az = (j / A) * Math.PI * 2;
      const e0 = sk.down(az, rim(kind, az));
      const el = e0 * (1 - t);
      // The front of a cap stands up.
      const up = kind === "beanie" ? 0 : 0.0085 * smooth((Math.cos(az - turn) - 0.25) / 0.6) * Math.sin(clamp(t * 1.25) * Math.PI) ** 0.8;
      return place(az, el, out(az, el, off + up));
    }),
  );
  const base = g.size;
  const W = A + 1;
  rows.forEach((row, i) =>
    row.forEach((p, j) => {
      const [l, r] = [row[(j + A - 1) % A]!, row[(j + 1) % A]!];
      const [d, u] = [rows[Math.max(0, i - 1)]![j]!, rows[Math.min(rows.length - 1, i + 1)]![j]!];
      const a = [r[0] - l[0], r[1] - l[1], r[2] - l[2]];
      const b = [u[0] - d[0], u[1] - d[1], u[2] - d[2]];
      let n: V3 = [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
      const q = Math.hypot(...n);
      n = i === rows.length - 1 || q < 1e-9 ? [0, 1, 0] : [n[0] / q, n[1] / q, n[2] / q];
      if (n[0] * (p[0] - HC[0]) + n[1] * (p[1] - HC[1]) + n[2] * (p[2] - HC[2]) < 0) n = [-n[0], -n[1], -n[2]];
      g.add(...p, ...n, j / A - turn / (Math.PI * 2), prof[i]![0], HEAD, ONE, 0, i < 1 ? 110 : 245, 0, 0, KINDS.hat, 0, 0, 0, prof[i]![2]);
    }),
  );
  for (let i = 0; i + 1 < rows.length; i++)
    for (let j = 0; j < A; j++) {
      const [a, b] = [base + i * W + j, base + (i + 1) * W + j];
      g.ix.push(a, a + 1, b + 1, a, b + 1, b);
    }
  if (kind === "beanie") return;
  // The brim: a bent tongue, thick enough to catch the light.
  const [N, M] = ([[22, 5], [14, 4], [8, 2]] as const)[level];
  const wide = 1.02;
  for (const top of [1, 0]) {
    const at = g.size;
    for (let m = 0; m <= M; m++)
      for (let j = 0; j <= N; j++) {
        const s = (j / N) * 2 - 1;
        const az = turn + s * wide;
        const y0 = rim(kind, az) + 0.004;
        const root = place(az, sk.down(az, y0), out(az, sk.down(az, y0), 0.003));
        const reach = 0.066 * Math.sqrt(Math.max(0, 1 - Math.abs(s) ** 2.6));
        const t = m / M;
        const f = Math.cos(turn);
        const droop = 0.013 * s * s + 0.012 * t * t;
        const p: V3 = [root[0] * (1 + 0.1 * t * (1 - s * s)), root[1] - droop * (0.35 + 0.65 * t) + (top ? 0.0026 : -0.0026) * (m === M ? 0.35 : 1), root[2] + f * reach * t];
        g.add(...p, s * 0.45 * (top ? 1 : -1), top ? 0.88 : -0.88, f * 0.2, s, t, HEAD, ONE, 0, top ? 250 : 120, 0, 0, KINDS.hat, 0, 0, 0, 3);
      }
    for (let m = 0; m < M; m++)
      for (let j = 0; j < N; j++) {
        const [a, b] = [at + m * (N + 1) + j, at + (m + 1) * (N + 1) + j];
        if (!!top) g.ix.push(a, b, b + 1, a, b + 1, a + 1);
        else g.ix.push(a, b + 1, b, a, a + 1, b + 1);
      }
  }
  // (Its front edge.)
  const L = g.size;
  const under = L - (N + 1);
  const over = L - (M + 1) * (N + 1) - (N + 1);
  for (let j = 0; j < N; j++) g.ix.push(over + j, under + j, under + j + 1, over + j, under + j + 1, over + j + 1);
}
/** Hair under a hat lies flat on his head and comes out below it, whatever style it is. */
const tuckUnder = (kind: string) => (sk: Skull) => (x: number, y: number, z: number): V3 => {
  const d = [x - HC[0], y - HC[1], z - HC[2]] as const;
  const r = Math.hypot(...d);
  if (r < 1e-6) return [x, y, z];
  const az = Math.atan2(d[0], d[2]);
  const below = Math.max(0, rim(kind, az) - 0.002 - y);
  const most = sk.at(az, Math.acos(clamp(d[1] / r, -1, 1))) + 0.0028 + below * 1.15;
  if (r <= most) return [x, y, z];
  const k = most / r;
  return [HC[0] + d[0] * k, HC[1] + d[1] * k, HC[2] + d[2] * k];
};

// ── the paint ───────────────────────────────────────────────────────────────

const KINDS = { top: 30, low: 31, hat: 32 } as const;
const HEAD_GLSL = `
uniform vec3 topA, topB, lowA, lowB, hatA, hatB; uniform int topP;
/** Knitted cuffs and hems: soft ribs, gone before they could shimmer. */
float ribs( float a ) { float w = fwidth( a ); return mix( mix( 0.80, 1.06, smoothstep( -0.35, 0.5, sin( a ) ) ), 0.95, smoothstep( 0.7, 1.8, w ) ); }
/** Where the second color goes on a top: the same on every size of man, because it is drawn on the resting one. */
float topMark( vec3 r ) {
  float ax = abs( r.x ); float al = dot( vec3( ax, r.yz ) - vec3( 0.11455, 0.81148, 0.01148 ), normalize( vec3( 0.10223, -0.11466, 0.00184 ) ) );
  bool arm = ax > 0.135 + 0.30 * max( 0.0, 0.70 - r.y ) && al > 0.0;
  if ( topP == 1 ) return arm ? 1.0 : aa( 0.752 - r.y );
  if ( topP == 2 ) { float v = arm ? al - 0.062 : 0.742 - r.y; return max( aa( abs( v ) - 0.011 ), aa( abs( v - 0.026 ) - 0.0052 ) ); }
  if ( topP == 3 ) { float v = ( r.z > 0.0 ? r.x : - r.x ) * 0.72 + r.y - 0.700; return arm ? ( r.x > 0.0 ? 0.0 : 1.0 ) : aa( - v ); }
  if ( topP == 4 ) { vec2 c = vec2( ( r.z > 0.0 ? r.x : 0.7 - r.x ), r.y ) * 17.0; float n = vn( c ) * 0.65 + vn( c * 2.1 + 9.0 ) * 0.35; return smoothstep( 0.52, 0.535, n ); }
  return 0.0;
}`;
const BODY_GLSL = `else if ( kind == ${KINDS.top} ) {
  vec3 r = vR.xyz; col = mix( topA, topB, topMark( r ) ); float wr = downArm( r ); bool arm = ax > 0.2;
  if ( ! arm && r.y > 0.55 && r.y < 0.72 && r.z > 0.02 ) { float pk = max( ax - 0.074 + 0.55 * max( r.y - 0.612, 0.0 ), abs( r.y - 0.6250 ) - 0.0390 ); col *= 1.0 - 0.34 * aa( abs( pk + 0.0014 ) - 0.0016 ); }
  if ( arm ) { vec3 o = vec3( ax, r.yz ) - vec3( 0.29351, 0.62271, 0.12442 ); float a = atan( o.z, o.x + o.y ); col = mix( col, topB * ribs( a * 22.0 ), 1.0 - aa( wr + 0.0305 ) ); }
  else if ( r.y < 0.60 ) { float a = atan( r.x, r.z ); col = mix( col, topB * ribs( a * 46.0 ), aa( r.y - 0.5665 ) ); }
  if ( r.y > 0.80 && ax < 0.13 ) { col = mix( col, mix( vec3( 0.93 ), topB, 0.15 ), smoothstep( 0.45, 0.6, vK.y ) ); col = mix( col, topB * 0.62, smoothstep( 0.4, 0.6, vK.z ) ); }
  rough = 0.86; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.low} ) {
  vec3 r = vR.xyz; col = lowA; float out1 = ax - mix( 0.110, 0.082, clamp( ( r.y - 0.10 ) / 0.42, 0.0, 1.0 ) );
  col = mix( col, lowB, aa( abs( r.z - 0.006 ) - 0.0135 ) * step( 0.02, out1 ) * step( r.y, 0.62 ) );
  float a = atan( r.z - 0.008, out1 ); col = mix( col, lowB * ribs( a * 20.0 ), aa( r.y - 0.1465 ) );
  rough = 0.84; col *= mix( 0.62, 1.0, vK.x );
} else if ( kind == ${KINDS.hat} ) {
  float a = vMapUv.x * 6.28318;
  if ( vR.w < 0.5 ) col = hatA * 0.2;
  else if ( vR.w > 2.5 ) { col = hatB; col *= 1.0 - 0.16 * aa( abs( fract( vMapUv.y * 4.0 ) - 0.5 ) - 0.05 ) * step( 0.1, vMapUv.y ); }
  else if ( vR.w > 1.5 ) col = hatB * ribs( a * 34.0 );
  else { col = hatA; if ( hatSeam > 0.5 ) { float s = abs( fract( vMapUv.x * 6.0 + 0.5 ) - 0.5 ) * ( 1.02 - vMapUv.y ); col *= 1.0 - 0.28 * aa( s - 0.012 ); col = mix( col, hatB, step( 0.955, vMapUv.y ) );
    // The gap over the strap, across from the brim: what tells a cap worn backwards from a beanie.
    float d = abs( fract( vMapUv.x ) - 0.5 ) * 6.28318; float gap = length( vec2( d / 0.46, vMapUv.y / 0.36 ) ) - 1.0;
    col = mix( col, hatA * 0.62, aa( gap - 0.13 ) ); col = mix( col, hairC * 0.75, aa( gap ) ); col = mix( col, hatB, aa( vMapUv.y - 0.105 ) * step( d, 0.62 ) ); } else col *= ribs( a * 28.0 ) * 0.98; }
  rough = 0.85; col *= mix( 0.6, 1.0, vK.x );
}`;
const color = (v: string | undefined, plain: string) => new THREE.Color(/^#[0-9a-f]{6}$/i.test(v ?? "") ? v! : plain);

function wear(gear: GearPick, level: Level): Street | null {
  const files = packs[level];
  if (!files || !gear["clTop"] || !gear["clLow"]) return null;
  const [top, low] = [files[gear["clTop"]], files[gear["clLow"]]];
  if (!top || !low) return null;
  const kind = gear["clHat"] ?? "none";
  const hats = kind === "cap" || kind === "capback" || kind === "beanie";
  return {
    hat: hats,
    keep: (x, y, z) => (Math.abs(x) < 0.1 && y > 0.872) || (Math.abs(x) < 0.058 && y > 0.838) || (y < 0.75 && Math.abs(x) > 0.2 && downArm(x, y, z) > 0.3),
    dress({ g, part, fit, skull, level }) {
      part(fit(top), KINDS.top);
      part(fit(low), KINDS.low);
      if (!hats) return;
      g.mode = "head";
      // (`head` mode keeps the paint's number as it is.)
      hat(g, skull, kind, level);
      g.mode = "raw";
    },
    tuck: hats ? tuckUnder(kind) : undefined,
    paint: {
      key: "street-1",
      head: `${HEAD_GLSL}\nuniform float hatSeam;`,
      body: BODY_GLSL,
      uniforms: {
        topA: { value: color(gear["clTopA"], "#2b2f38") },
        topB: { value: color(gear["clTopB"], "#e8e4da") },
        topP: { value: Math.max(0, PATTERNS.indexOf((gear["clTopP"] ?? "plain") as Pattern)) },
        lowA: { value: color(gear["clLowA"], "#23262e") },
        lowB: { value: color(gear["clLowB"], "#e8e4da") },
        hatA: { value: color(gear["clHatA"], "#2b2f38") },
        hatB: { value: color(gear["clHatB"], "#e8e4da") },
        hatSeam: { value: kind === "beanie" ? 0 : 1 },
      },
    },
  };
}
