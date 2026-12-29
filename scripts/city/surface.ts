/**
 * City · ONE kit of materials (CITY-GRAPHICS.md, 1, 2, 3 and 10): brick, plaster, stone, asphalt, wood, painted metal, cloth. Each has a
 * colour, a bump (normal) picture, a roughness and the dark in its joints, all made here in code, tiling without a seam. Everything that uses
 * the kit can be ONE draw and is ONE shader: the eight lie on top of each other in two array textures (512: 22.4 MB with mipmaps).
 *
 * Three ways in:
 *   Surfaces            — for the town's baked light (like Twin): `add(geometry, "brick", tint, matrix)`, `wall(a, b, tall, "brick")`, `mesh()`.
 *   surfaceStandard     — a MeshStandardMaterial with the same pictures, for rooms and people that have real lamps; `feetUV` lays them on.
 *   surfacesReady(rest) — makes the pictures one at a time before they are needed, so no frame waits for all seven.
 * A tint multiplies the colour: plaster, painted metal and cloth are near white (the tint is their colour); brick, stone, asphalt and wood
 * have their own (tint white, or shift it). Feet everywhere.
 */
import { kept } from "./kept";
import { GHOST, GHOST_HEAD, ghostBody, THING_BODY, THING_HEAD, THINGS } from "./ghost";
import * as THREE from "three";
import { SUN_HEAD, SUNU } from "./sun";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Keep } from "@/components/park/courts/kit";
import type { Hours, V3 } from "./corner-kit";
import { daylight } from "./town-day";

export const SURFACES = ["brick", "plaster", "stone", "asphalt", "wood", "metal", "cloth", "tile"] as const;
export type Surf = (typeof SURFACES)[number];
/** Feet of wall one picture covers. */
export const TILE: Record<Surf, number> = { brick: 4, plaster: 8, stone: 6, asphalt: 8, wood: 4, metal: 4, cloth: 1, tile: 4 };
export const ROUGH: Record<Surf, number> = { brick: 0.88, plaster: 0.92, stone: 0.72, asphalt: 0.9, wood: 0.62, metal: 0.36, cloth: 0.96, tile: 0.16 };
/** How deep its relief is, in feet (a little more than life: seen on a phone). */
const DEPTH: Record<Surf, number> = { brick: 0.07, plaster: 0.03, stone: 0.09, asphalt: 0.035, wood: 0.035, metal: 0.006, cloth: 0.008, tile: 0.02 };
export const SIZE = 512;

// ── noise that wraps ────────────────────────────────────────────────────────────────────────────────────────────────
const hash = (a: number, b: number, s: number) => {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth noise 0..1 over the unit square that wraps: `pu` by `pv` lumps. */
function lumps(size: number, pu: number, pv: number, seed: number): Float32Array {
  const grid = new Float32Array(pu * pv);
  for (let j = 0; j < pv; j++) for (let i = 0; i < pu; i++) grid[j * pu + i] = hash(i, j, seed);
  const out = new Float32Array(size * size);
  const ix = new Int32Array(size), iy = new Int32Array(size), fx = new Float32Array(size);
  for (let x = 0; x < size; x++) {
    const g = (x / size) * pu, f = g - Math.floor(g);
    (ix[x] = Math.floor(g) % pu), (fx[x] = f * f * (3 - 2 * f));
  }
  for (let y = 0; y < size; y++) {
    const g = (y / size) * pv, f = g - Math.floor(g), k = f * f * (3 - 2 * f);
    iy[y] = Math.floor(g) % pv;
    const r0 = iy[y]! * pu, r1 = ((iy[y]! + 1) % pv) * pu;
    for (let x = 0; x < size; x++) {
      const i0 = ix[x]!, i1 = (i0 + 1) % pu, t = fx[x]!;
      const a = grid[r0 + i0]! + (grid[r0 + i1]! - grid[r0 + i0]!) * t;
      const b = grid[r1 + i0]! + (grid[r1 + i1]! - grid[r1 + i0]!) * t;
      out[y * size + x] = a + (b - a) * k;
    }
  }
  return out;
}
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Thin wandering lines that wrap: a mask 0..1. */
function cracks(size: number, n: number, steps: number, seed: number, wide = 1.4): Float32Array {
  const out = new Float32Array(size * size);
  for (let k = 0; k < n; k++) {
    let x = hash(k, 1, seed) * size, y = hash(k, 2, seed) * size, a = hash(k, 3, seed) * Math.PI * 2;
    for (let i = 0; i < steps; i++) {
      a += (hash(k, 10 + i, seed) - 0.5) * 1.3;
      for (let s = 0; s < 6; s++) {
        (x += Math.cos(a)), (y += Math.sin(a));
        const w = wide * (1 - i / steps) + 0.4;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const v = Math.max(0, Math.min(1, w - Math.hypot(dx, dy)));
            const at = ((Math.round(y) + dy + size * 4) % size) * size + ((Math.round(x) + dx + size * 4) % size);
            if (v > out[at]!) out[at] = v;
          }
      }
    }
  }
  return out;
}

export interface Painted {
  /** Colour, and in the fourth number the roughness. */
  colour: Uint8Array;
  /** The bump as a normal (x along the wall, y up), and in the fourth number how open the point is (dark in joints and cracks). */
  relief: Uint8Array;
}
type Dot = (x: number, y: number, i: number) => [r: number, g: number, b: number, height: number, rough: number, open: number];

function painter(s: Surf, size: number): Dot {
  const k = size / 512;
  const fine = lumps(size, 128, 128, 11), grain = lumps(size, 256, 256, 12), mid = lumps(size, 24, 24, 13), big = lumps(size, 5, 5, 14), huge = lumps(size, 3, 3, 15);
  if (s === "brick" || s === "stone") {
    const brickly = s === "brick";
    // (Rows even in number, so the bond closes on itself.)
    const rows = brickly ? 18 : 6, per = brickly ? 6 : 3, joint = (brickly ? 5 : 6) * k, bevel = (brickly ? 8 : 13) * k;
    const bh = size / rows, bw = size / per;
    return (x, y, i) => {
      const row = Math.floor(y / bh), shift = row % 2 ? bw / 2 : 0;
      const bx = (x + shift) % size, col = Math.floor(bx / bw);
      // (No edge is ruled: it wanders a dot or two.)
      const wob = (mid[i]! - 0.5) * 5 * k + (fine[i]! - 0.5) * 3 * k;
      const ex = Math.min(bx - col * bw, (col + 1) * bw - bx), ey = Math.min(y - row * bh, (row + 1) * bh - y);
      const edge = Math.min(ex, ey) - joint / 2 + wob;
      const own = hash(col, row, 21), tone = hash(col, row, 22);
      if (edge <= 0) {
        const v = 0.86 + grain[i]! * 0.22 - mid[i]! * 0.08;
        return brickly ? [188 * v, 174 * v, 154 * v, 0.18 + grain[i]! * 0.22, 0.97, 0.7] : [146 * v, 136 * v, 122 * v, 0.2 + grain[i]! * 0.2, 0.95, 0.66];
      }
      const round = smooth(0, bevel, edge);
      // A corner knocked off here and there, pits in the face.
      const chip = own < 0.22 ? smooth(0.56, 0.72, mid[i]!) * (1 - smooth(bevel, bevel * 2.4, edge)) : 0;
      const pit = smooth(0.74, 0.86, fine[i]!);
      const v = (brickly ? 0.8 + own * 0.34 : 0.88 + own * 0.18) + (grain[i]! - 0.5) * 0.2 + (big[i]! - 0.5) * 0.14 - pit * 0.12 + chip * 0.14;
      let r: number, g: number, b: number;
      if (brickly) {
        // (Most are red; some burnt dark, some pale.)
        [r, g, b] = tone < 0.1 ? [104, 62, 58] : tone > 0.86 ? [190, 124, 88] : [164, 82 + tone * 14, 60];
      } else {
        [r, g, b] = tone < 0.3 ? [206, 194, 172] : tone > 0.75 ? [224, 214, 192] : [216, 206, 188];
        const vein = smooth(0.02, 0, Math.abs(mid[i]! - 0.5));
        (r -= vein * 14), (g -= vein * 16), (b -= vein * 16);
      }
      const h = 0.45 + round * 0.5 + (grain[i]! - 0.5) * 0.16 - chip * 0.35 - pit * 0.18;
      return [r * v, g * v, b * v, h, brickly ? 0.86 : 0.7, 0.82 + 0.18 * smooth(0, bevel * 0.7, edge)];
    };
  }
  if (s === "plaster") {
    // (Quiet: nothing in it is a thing one could count coming round again. Chips and stains are laid by whoever builds the wall.)
    const run = lumps(size, 40, 3, 31);
    return (_x, _y, i) => {
      const v = 0.96 + (grain[i]! - 0.5) * 0.04 + (mid[i]! - 0.5) * 0.035 + (big[i]! - 0.5) * 0.07;
      const stain = smooth(0.62, 0.92, run[i]!) * smooth(0.35, 0.85, huge[i]!);
      const h = 0.7 + (grain[i]! - 0.5) * 0.16 + (fine[i]! - 0.5) * 0.2 + (mid[i]! - 0.5) * 0.45;
      return [240 * v - stain * 9, 237 * v - stain * 11, 232 * v - stain * 14, h, 0.92, 1];
    };
  }
  if (s === "asphalt") {
    const line = cracks(size, 5, 30, 41, 2 * k), patch = lumps(size, 4, 4, 42);
    return (_x, _y, i) => {
      const stone = smooth(0.62, 0.8, fine[i]!), pale = smooth(0.82, 0.92, grain[i]!);
      const tar = smooth(0.62, 0.66, patch[i]! * 0.8 + mid[i]! * 0.2);
      const v = (88 + (big[i]! - 0.5) * 26 + (grain[i]! - 0.5) * 26 + stone * 20 + pale * 52) * (1 - tar * 0.24);
      const c = line[i]!;
      return [v * (1 - c * 0.55), v * (1 - c * 0.55), (v + 6) * (1 - c * 0.55), 0.4 + stone * 0.4 + (grain[i]! - 0.5) * 0.4 - c * 0.5, 0.9 - tar * 0.28, 1 - c * 0.35];
    };
  }
  if (s === "wood") {
    const boards = 8, bw = size / boards;
    const run = lumps(size, 96, 5, 51), sway = lumps(size, 6, 4, 52);
    return (x, y, i) => {
      const n = Math.floor(x / bw), own = hash(n, 0, 53);
      // (Each board is cut at its own height.)
      const end = (hash(n, 1, 54) * size) | 0, ey = Math.abs(((y - end + size + size / 2) % size) - size / 2);
      const ex = Math.min(x - n * bw, (n + 1) * bw - x);
      const gap = Math.min(ex - 2 * k, ey - 1.6 * k);
      const ring = Math.sin((x / bw) * 11 + sway[i]! * 9 + own * 20 + (run[i]! - 0.5) * 7) * 0.5 + 0.5;
      // A knot on some boards.
      const kx = (n + 0.3 + hash(n, 2, 55) * 0.4) * bw, ky = hash(n, 3, 56) * size;
      const kd = Math.hypot(x - kx, (((y - ky + size + size / 2) % size) - size / 2) * 0.55);
      const knot = own < 0.5 ? 1 - smooth(3 * k, 10 * k, kd) : 0;
      if (gap <= 0) return [52, 36, 26, 0.1, 0.9, 0.55];
      const v = 0.82 + own * 0.3 + (ring - 0.5) * 0.2 + (grain[i]! - 0.5) * 0.1 - knot * 0.45;
      return [172 * v, 122 * v, 80 * v, 0.55 + smooth(0, 6 * k, gap) * 0.3 + (ring - 0.5) * 0.14 - knot * 0.15, 0.55 + run[i]! * 0.2, 0.84 + 0.16 * smooth(0, 7 * k, gap)];
    };
  }
  if (s === "metal") {
    // (Painted and kept: no spots. Wear belongs on edges where hands and shoes come, and is laid there by whoever builds.)
    const dent = lumps(size, 9, 9, 63);
    return (_x, _y, i) => {
      const v = 0.96 + (big[i]! - 0.5) * 0.06 + (grain[i]! - 0.5) * 0.02;
      return [234 * v, 236 * v, 238 * v, 0.6 + (dent[i]! - 0.5) * 0.3 + (mid[i]! - 0.5) * 0.08, 0.36 + (big[i]! - 0.5) * 0.1, 1];
    };
  }
  if (s === "tile") {
    // Glazed tiles half a foot square, a thin dark joint between them; each sits a hair differently and shines on its own.
    const n = 8, t = size / n, joint = 3 * k;
    return (x, y, i) => {
      const cx = Math.floor(x / t), cy = Math.floor(y / t);
      const edge = Math.min(x - cx * t, (cx + 1) * t - x, y - cy * t, (cy + 1) * t - y) - joint / 2;
      if (edge <= 0) return [96, 108, 116, 0.2, 0.9, 0.75];
      const own = hash(cx, cy, 71), v = 0.96 + own * 0.06 + (big[i]! - 0.5) * 0.04;
      const tilt = ((x - cx * t) / t - 0.5) * (hash(cx, cy, 72) - 0.5) * 0.35;
      return [236 * v, 242 * v, 243 * v, 0.5 + smooth(0, 7 * k, edge) * 0.45 + tilt, 0.14 + own * 0.08, 0.92 + 0.08 * smooth(0, 4 * k, edge)];
    };
  }
  // Cloth: threads over and under.
  const t = 64;
  return (x, y, i) => {
    const u = (x / size) * t, v = (y / size) * t, over = (Math.floor(u) + Math.floor(v)) % 2 === 0;
    const across = Math.sin((u % 1) * Math.PI), along = Math.sin((v % 1) * Math.PI);
    const h = over ? across * 0.8 + along * 0.2 : along * 0.8 + across * 0.2;
    const c = 214 + h * 26 + (grain[i]! - 0.5) * 16 + (big[i]! - 0.5) * 14;
    return [c, c, c, h, 0.96, 0.84 + h * 0.16];
  };
}

/** One surface's two pictures. Row 0 is the bottom (v up the wall). */
export function paintSurface(s: Surf, size = SIZE): Painted {
  const dot = painter(s, size);
  const colour = new Uint8Array(size * size * 4), relief = new Uint8Array(size * size * 4), height = new Float32Array(size * size);
  const byte = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : (v + 0.5) | 0);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x, [r, g, b, h, rough, open] = dot(x, y, i);
      (colour[i * 4] = byte(r)), (colour[i * 4 + 1] = byte(g)), (colour[i * 4 + 2] = byte(b)), (colour[i * 4 + 3] = byte(rough * 255));
      relief[i * 4 + 3] = byte(open * 255);
      height[i] = h;
    }
  // (The slope between neighbours, in feet of rise per foot of wall.)
  const steep = (DEPTH[s] * size) / TILE[s] / 2;
  for (let y = 0; y < size; y++) {
    const up = ((y + 1) % size) * size, down = ((y + size - 1) % size) * size;
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const dx = (height[y * size + ((x + 1) % size)]! - height[y * size + ((x + size - 1) % size)]!) * steep;
      const dy = (height[up + x]! - height[down + x]!) * steep;
      const l = Math.hypot(dx, dy, 1);
      (relief[i * 4] = byte((-dx / l) * 127.5 + 127.5)), (relief[i * 4 + 1] = byte((-dy / l) * 127.5 + 127.5)), (relief[i * 4 + 2] = byte((1 / l) * 127.5 + 127.5));
    }
  }
  return { colour, relief };
}

// ── on the graphics chip ────────────────────────────────────────────────────────────────────────────────────────────
const made = new Map<string, Painted>();
const paintedOf = (s: Surf, size: number) => {
  let p = made.get(`${s}${size}`);
  if (!p) {
    // (Kept by the app between two visits: kept.ts.)
    const [colour, relief] = kept(`surface ${s} ${size}`, () => { const q = paintSurface(s, size); return [q.colour, q.relief]; });
    made.set(`${s}${size}`, (p = { colour: colour!, relief: relief! }));
  }
  return p;
};
export async function surfacesReady(rest: () => Promise<void> | void = () => new Promise<void>((ok) => setTimeout(ok, 0)), size = SIZE): Promise<void> {
  for (const s of SURFACES) if (!made.has(`${s}${size}`)) (paintedOf(s, size), await rest());
}
function dress<T extends THREE.Texture>(t: T, colour: boolean, aniso: number): T {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}
/** A square picture of four bytes a point at half its width, each point the mean of four. */
function halved(a: Uint8Array, size: number): Uint8Array {
  const h = size / 2, out = new Uint8Array(h * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0, i = y * h * 4, j = y * size * 8; x < h * 4; x++, i++) {
      const at = j + (x >> 2) * 8 + (x & 3);
      out[i] = (a[at]! + a[at + 4]! + a[at + size * 4]! + a[at + size * 4 + 4]! + 2) >> 2;
    }
  return out;
}
let arrays: { colour: THREE.DataArrayTexture; relief: THREE.DataArrayTexture; size: number } | null = null;
/** The seven, one on top of the other (in SURFACES' order). Made once and shared: nobody lets them go. */
export function surfaceArrays(aniso = 4, size = SIZE) {
  if (arrays) return arrays;
  // (The bumps at half the colour's width: they only lean the light, and are 8 MB less on the graphics card.)
  const [one, half] = [size * size * 4, size / 2];
  const [c, r] = [new Uint8Array(one * SURFACES.length), new Uint8Array(half * half * 4 * SURFACES.length)];
  SURFACES.forEach((s, i) => {
    const p = paintedOf(s, size);
    c.set(p.colour, i * one);
    r.set(halved(p.relief, size), i * half * half * 4);
  });
  const of = (data: Uint8Array, wide: number, colour: boolean) => dress(new THREE.DataArrayTexture(data, wide, wide, SURFACES.length), colour, aniso);
  return (arrays = { colour: of(c, size, true), relief: of(r, half, false), size });
}

const VERTEX = `attribute vec2 aUv; attribute float aLayer; attribute vec3 aDay; attribute vec3 aNight; uniform float n; uniform vec3 tint;
varying vec2 vUv; flat varying int vLayer; varying vec3 vL; varying vec3 vW; varying vec3 vN; varying float vLit;
#ifdef THIN
varying vec3 vQ;
${THING_HEAD}
#endif
void main() {
#ifdef THIN
  vQ = (modelViewMatrix * vec4(position, 1.0)).xyz;
  ${THING_BODY}
#endif
  vUv = aUv; vLayer = int(aLayer + 0.5); vL = mix(aDay * tint, aNight, n);
  vLit = clamp(dot(aDay, vec3(0.4)), 0.0, 1.0);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz; vN = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAGMENT = `precision highp sampler2DArray;
${SUN_HEAD}uniform sampler2DArray colour; uniform sampler2DArray relief; uniform float n; uniform vec3 sunDir; uniform vec3 moonDir;
varying vec2 vUv; flat varying int vLayer; varying vec3 vL; varying vec3 vW; varying vec3 vN; varying float vLit;
#ifdef THIN
varying vec3 vQ;
${GHOST_HEAD}
#endif
void main() {
#ifdef THIN
  ${ghostBody("vQ")}
#endif
  vec4 c = texture(colour, vec3(vUv, float(vLayer)));
  vec4 r = texture(relief, vec3(vUv, float(vLayer)));
  // (So that no picture is seen to come round again: a second, far larger and turned, leans on its tone.)
  float wide = texture(colour, vec3(vUv.yx * 0.131 + vec2(0.37, 0.11), 1.0)).g;
  vec3 base = c.rgb * (0.62 + 0.46 * wide) * (0.35 + 0.65 * r.a);
  vec3 V = normalize(cameraPosition - vW);
  vec3 N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
  vec3 dp1 = dFdx(vW), dp2 = dFdy(vW); vec2 du1 = dFdx(vUv), du2 = dFdy(vUv);
  vec3 p2 = cross(dp2, N), p1 = cross(N, dp1);
  vec3 T = p2 * du1.x + p1 * du2.x, B = p2 * du1.y + p1 * du2.y;
  float m = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
  vec3 t = r.xyz * 2.0 - 1.0;
  vec3 up = normalize(T * m * t.x + B * m * t.y + N * t.z);
  vec3 L = normalize(mix(sunDir, moonDir, n));
  // The bump: what turns toward the sun (and the sky) is brighter, what turns away darker.
  float shade = clamp(1.0 + 0.85 * (dot(up, L) - dot(N, L)) * (0.35 + 0.65 * vLit) + 0.45 * (up.y - N.y), 0.45, 1.6);
  float smoothness = 1.0 - c.a;
  float spec = pow(max(dot(up, normalize(L + V)), 0.0), mix(6.0, 90.0, smoothness)) * smoothness * smoothness;
  vec3 shine = mix(vec3(1.3, 1.0, 0.72) * vLit, vec3(0.12, 0.15, 0.24), n) * spec * 1.6;
  gl_FragColor = vec4(sunLit(base * vL * shade + shine, vW), 1.0);
}`;
const materials = new WeakMap<object, THREE.ShaderMaterial>(), thinned = new WeakMap<object, THREE.ShaderMaterial>();
/** THE material: one for each hour-dial `n` (and one shader for all of them). */
export function surfaceMaterial(sun: THREE.Vector3, n: { value: number }, aniso = 4, moon: V3 = [0.36, 0.3, -0.88], thin = false): THREE.ShaderMaterial {
  // (`thin`: the street's own, with its poles in it: what stands between him and the camera thins away, ghost.ts.)
  const cache = thin ? thinned : materials;
  let m = cache.get(n);
  if (!m) {
    const t = surfaceArrays(aniso);
    cache.set(n, (m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, defines: thin ? { THIN: "" } : {}, uniforms: { ...SUNU, tint: daylight.tint, ...(thin ? { uGhost: GHOST, uThings: THINGS } : {}), n, colour: { value: t.colour }, relief: { value: t.relief }, sunDir: { value: sun.clone().normalize() }, moonDir: { value: new THREE.Vector3(...moon).normalize() } }, vertexShader: VERTEX, fragmentShader: FRAGMENT })));
  }
  return m;
}

/** A block with rounded edges, for everything that would catch a line of light (kerbs, sills, frames, counters, benches, signs). */
export const rounded = (w: number, h: number, d: number, r = 0.08, turns = 1): THREE.BufferGeometry => {
  const k = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
  return turns > 1 ? new RoundedBoxGeometry(w, h, d, turns, k) : chamfered(w, h, d, k);
};
/** The same block with one flat cut along each edge: 44 triangles for the 108 of a rounded one, shaded the same (each corner of a face keeps
 *  that face's direction, so the light still runs round the edge). The bulge left out is a twentieth of an edge a few hundredths of a foot wide. */
function chamfered(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  const half = [w / 2, h / 2, d / 2], pos: number[] = [], nor: number[] = [];
  /** The corner (sx, sy, sz) as the face that looks along `axis` has it: on that face's plane, drawn in along the other two. */
  const at = (c: number[], axis: number) => c.map((sign, i) => sign * (half[i]! - (i === axis ? 0 : r)));
  const tri = (...v: [number[], number][]) => {
    const p = v.map(([c, axis]) => ({ p: at(c, axis), n: [0, 1, 2].map((i) => (i === axis ? c[i]! : 0)) }));
    const [a, b, c] = p.map((q) => new THREE.Vector3(...(q.p as [number, number, number])));
    // (Wound to face outward.)
    if (b!.clone().sub(a!).cross(c!.clone().sub(a!)).dot(a!.clone().add(b!).add(c!)) < 0) [p[1], p[2]] = [p[2]!, p[1]!];
    for (const q of p) (pos.push(...q.p), nor.push(...q.n));
  };
  const quad = (a: [number[], number], b: [number[], number], c: [number[], number], e: [number[], number]) => (tri(a, b, c), tri(a, c, e));
  for (let axis = 0; axis < 3; axis++) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    const corner = (s0: number, s1: number, s2: number) => {
      const c = [0, 0, 0];
      [c[axis], c[u], c[v]] = [s0, s1, s2];
      return c;
    };
    for (const s0 of [-1, 1]) quad([corner(s0, -1, -1), axis], [corner(s0, 1, -1), axis], [corner(s0, 1, 1), axis], [corner(s0, -1, 1), axis]);
    // (The four edges that run along this axis.)
    for (const a of [-1, 1]) for (const b of [-1, 1]) quad([corner(-1, a, b), u], [corner(1, a, b), u], [corner(1, a, b), v], [corner(-1, a, b), v]);
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri([[x, y, z], 0], [[x, y, z], 1], [[x, y, z], 2]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Lays a surface's pictures on a geometry by its size in feet: each face is seen straight on (from x, y or z, whichever it looks to). */
export function feetUV(g: THREE.BufferGeometry, s: Surf, name = "uv", shift: [number, number] = [0, 0], turn = false): THREE.BufferGeometry {
  const p = g.getAttribute("position"), no = g.getAttribute("normal"), uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    // (A whole triangle looks one way, or a rounded edge would smear.)
    let [x, y, z] = [0, 0, 0];
    for (let k = 0; k < 3 && i + k < p.count; k++) (x += no.getX(i + k)), (y += no.getY(i + k)), (z += no.getZ(i + k));
    for (let k = 0; k < 3 && i + k < p.count; k++) {
      const j = i + k, ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
      const [u, v] = ax >= ay && ax >= az ? [x > 0 ? -p.getZ(j) : p.getZ(j), p.getY(j)] : ay >= az ? [p.getX(j), -p.getZ(j)] : [z > 0 ? p.getX(j) : -p.getX(j), p.getY(j)];
      const [a, b] = turn ? [v, -u] : [u, v];
      (uv[j * 2] = a / TILE[s] + shift[0]), (uv[j * 2 + 1] = b / TILE[s] + shift[1]);
    }
  }
  g.setAttribute(name, new THREE.BufferAttribute(uv, 2));
  return g;
}

export interface Laid {
  /** How much of the light it takes (as Twin's). */
  k?: number;
  /** Dark where it meets whatever is at this height (a pavement, a sill, a counter). */
  foot?: number;
  /** Slides the pictures, so two walls of one kind do not match. */
  shift?: [number, number];
  /** A quarter turn of the picture: boards that stand become boards that lie, and the other way. */
  turn?: boolean;
}
/** The town's baked light, with the kit's pictures: everything added is glued into ONE mesh, one draw. */
export class Surfaces {
  private pos: number[] = [];
  private nor: number[] = [];
  private uv: number[] = [];
  private layer: number[] = [];
  private day: number[] = [];
  private night: number[] = [];
  constructor(private h: Hours) {}
  add(g: THREE.BufferGeometry, s: Surf, tint: THREE.Color, at?: THREE.Matrix4, o: Laid = {}): this {
    const one = g.index ? g.toNonIndexed() : g.clone();
    if (at) one.applyMatrix4(at);
    if (!one.getAttribute("normal")) one.computeVertexNormals();
    feetUV(one, s, "uv", o.shift, o.turn);
    const p = one.getAttribute("position"), no = one.getAttribute("normal"), uv = one.getAttribute("uv");
    const [day, night] = this.h.paints(tint, o.k ?? 1);
    const [v, n, c, layer] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Color(), SURFACES.indexOf(s)];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      n.fromBufferAttribute(no, i).normalize();
      const dark = o.foot === undefined ? 1 : 0.5 + 0.5 * Math.min(1, Math.max(0, (v.y - o.foot) / 1.4));
      this.pos.push(v.x, v.y, v.z);
      this.nor.push(n.x, n.y, n.z);
      this.uv.push(uv.getX(i), uv.getY(i));
      this.layer.push(layer);
      day(v, n, c);
      this.day.push(c.r * dark, c.g * dark, c.b * dark);
      night(v, n, c);
      this.night.push(c.r * dark, c.g * dark, c.b * dark);
    }
    one.dispose();
    return this;
  }
  /** A wall from `a` to `b` (its left and right foot as you face it), `tall` high, cut finely enough (`cell` feet) for the lamps to show on it. */
  wall(a: V3, b: V3, tall: number, s: Surf, tint: THREE.Color, o: Laid & { cell?: number } = {}): this {
    const wide = Math.hypot(b[0] - a[0], b[2] - a[2]), cell = o.cell ?? 3;
    const g = new THREE.PlaneGeometry(wide, tall, Math.max(1, Math.ceil(wide / cell)), Math.max(1, Math.ceil(tall / cell)));
    const x = new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize(), y = new THREE.Vector3(0, 1, 0);
    const m = new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)).setPosition((a[0] + b[0]) / 2, a[1] + tall / 2, (a[2] + b[2]) / 2);
    this.add(g, s, tint, m, o);
    g.dispose();
    return this;
  }
  get triangles() {
    return this.pos.length / 9;
  }
  mesh(keep: Keep, u: { n: { value: number } }, aniso = 4, thin = false): THREE.Mesh {
    const g = keep(new THREE.BufferGeometry());
    const put = (name: string, a: number[], k: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, k));
    put("position", this.pos, 3);
    put("normal", this.nor, 3);
    put("aUv", this.uv, 2);
    put("aLayer", this.layer, 1);
    put("aDay", this.day, 3);
    put("aNight", this.night, 3);
    const mesh = new THREE.Mesh(g, surfaceMaterial(this.h.sun, u.n, aniso, undefined, thin));
    mesh.frustumCulled = false;
    return mesh;
  }
}

const flats = new Map<Surf, { map: THREE.DataTexture; normalMap: THREE.DataTexture }>();
/** For rooms and people with real lamps: a standard material with the surface's pictures (lay them with `feetUV`). `color` is the tint. */
export function surfaceStandard(s: Surf, color: THREE.ColorRepresentation = "#ffffff", more: THREE.MeshStandardMaterialParameters = {}, size = SIZE): THREE.MeshStandardMaterial {
  let t = flats.get(s);
  if (!t) {
    const p = paintedOf(s, size);
    const of = (data: Uint8Array, colour: boolean) => dress(new THREE.DataTexture(data, size, size), colour, 4);
    // (The standard material reads the fourth number of the colour as see-through: here it is solid.)
    const solid = p.colour.slice();
    for (let i = 3; i < solid.length; i += 4) solid[i] = 255;
    flats.set(s, (t = { map: of(solid, true), normalMap: of(p.relief, false) }));
  }
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: ROUGH[s], metalness: 0, color, ...more });
}
