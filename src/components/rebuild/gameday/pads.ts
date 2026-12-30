/**
 * Arcade football: a blocker and his rusher stand pads to pads, not in each other. How deep they are is measured on the men as they are drawn (belly, chest, helmet and thighs, each a round bar along its
 * bones), and each is moved half of that, no more: him and his neighbors in the line. The rules aren't asked and don't notice: a picture only. (In 216 real downs: 7.8 pairs a down, mostly 14 cm deep.)
 */
import type * as THREE from "three";

/** From bone, to bone, how thick (yards). The helmet goes on past its joint by `on`. */
const BARS: readonly (readonly [from: string, to: string, r: number, on: number])[] = [
  ["hips", "chest", 0.164, 0], ["chest", "neck", 0.164, 0], ["neck", "head", 0.098, 0.13], ["thighp", "shinp", 0.087, 0], ["thighn", "shinn", 0.087, 0],
];
const N = BARS.length;
/** Where a man's bars are just now: six numbers each. No garbage: it is asked for every picture. */
export function barsOf(bones: readonly THREE.Object3D[], at: Readonly<Record<string, number>>, out: Float64Array): Float64Array {
  for (let i = 0; i < N; i++) {
    const [a, b, , on] = BARS[i]!, p = bones[at[a]!]!.matrixWorld.elements, q = bones[at[b]!]!.matrixWorld.elements, k = i * 6;
    const [x, y, z] = [q[12]! - p[12]!, q[13]! - p[13]!, q[14]! - p[14]!], far = on ? 1 + on / (Math.hypot(x, y, z) || 1) : 1;
    out[k] = p[12]!; out[k + 1] = p[13]!; out[k + 2] = p[14]!;
    out[k + 3] = p[12]! + x * far; out[k + 4] = p[13]! + y * far; out[k + 5] = p[14]! + z * far;
  }
  return out;
}
export const roomFor = (): Float64Array => new Float64Array(N * 6);
/** How near two bars come (squared). */
function near2(p: Float64Array, i: number, q: Float64Array, j: number, ox: number, oz: number): number {
  const ax = p[i]!, ay = p[i + 1]!, az = p[i + 2]!, bx = q[j]! + ox, by = q[j + 1]!, bz = q[j + 2]! + oz;
  const ux = p[i + 3]! - ax, uy = p[i + 4]! - ay, uz = p[i + 5]! - az, vx = q[j + 3]! + ox - bx, vy = q[j + 4]! - by, vz = q[j + 5]! + oz - bz, wx = ax - bx, wy = ay - by, wz = az - bz;
  const a = ux * ux + uy * uy + uz * uz || 1e-9, e = vx * vx + vy * vy + vz * vz || 1e-9, f = vx * wx + vy * wy + vz * wz, c = ux * wx + uy * wy + uz * wz, b = ux * vx + uy * vy + uz * vz, den = a * e - b * b;
  let s = den > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0, t = (b * s + f) / e;
  if (t < 0) (t = 0), (s = Math.min(1, Math.max(0, -c / a)));
  else if (t > 1) (t = 1), (s = Math.min(1, Math.max(0, (b - c) / a)));
  return (wx + ux * s - vx * t) ** 2 + (wy + uy * s - vy * t) ** 2 + (wz + uz * s - vz * t) ** 2;
}
/** How deep two men are in each other (yards); below nothing: that much air between them. The second one moved by `ox`, `oz`. */
export function deepIn(p: Float64Array, q: Float64Array, ox = 0, oz = 0): number {
  let most = -9;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) most = Math.max(most, BARS[i]![2] + BARS[j]![2] - Math.sqrt(near2(p, i * 6, q, j * 6, ox, oz)));
  return most;
}

/** They may press into each other by this much (yards): pads give. */
const GIVE = 0.03;
/** Nobody is moved further than this: his hands have to stay on the other man. */
export const MOST = 0.3;
/** Nor faster than this (yards a second). */
const FAST = 3.2, RUNS = 7;
/** One of them: his bars where the game draws him, where he stands (scene), and how far he is moved just now. */
export interface Padded { bars: Float64Array; x: number; z: number; part: [number, number]; /** Which way and how fast he goes (scene, yards a second); not said = he stands. */ v?: readonly [number, number]; /** The man with the ball: he stays where he is drawn, the other goes all the way. */ still?: boolean; /** He is on his way into a tackle, at a run: he may be moved as fast as he runs. */ runs?: boolean }
const want: [number, number][] = [];
/**
 * Which way the second is moved from the first. Two who stand: away from each other. One who runs past the other: aside, round the side he is on already. (Away from him he was pushed back until his middle
 * was past, then thrown out on the far side: through him, 70 times in 216 downs.)
 */
export function wayOut(a: Padded, b: Padded, dx: number, dz: number, d: number): [number, number] {
  const [hx, hz] = d > 0.05 ? [dx / d, dz / d] : [1, 0], [vx, vz] = [(b.v?.[0] ?? 0) - (a.v?.[0] ?? 0), (b.v?.[1] ?? 0) - (a.v?.[1] ?? 0)], fast = Math.hypot(vx, vz), k = Math.min(1, Math.max(0, (fast - 1.5) / 1.5));
  if (!k) return [hx, hz];
  const [tx, tz] = [vx / fast, vz / fast], along = dx * tx + dz * tz, [cx, cz] = [dx - along * tx, dz - along * tz], c = Math.hypot(cx, cz);
  // (Head on: always to the same side of the way they go, whoever is asked first.)
  const [sx, sz] = c > 0.02 ? [cx / c, cz / c] : [-tz, tx], [x, z] = [hx + (sx - hx) * k, hz + (sz - hz) * k], l = Math.hypot(x, z);
  return l > 0.05 ? [x / l, z / l] : [sx, sz];
}
/** Two of them, if they are in each other: each half of it away from the other. */
function push(men: readonly Padded[], i: number, j: number): boolean {
  const [a, b, p, q] = [men[i]!, men[j]!, want[i]!, want[j]!], [dx, dz] = [b.x + q[0] - a.x - p[0], b.z + q[1] - a.z - p[1]], d = Math.hypot(dx, dz);
  if (d > 1.7) return false;
  if (a.still && b.still) return false;
  const deep = deepIn(a.bars, b.bars, q[0] - p[0], q[1] - p[1]) - GIVE;
  if (deep <= 0.005) return false;
  const [ux, uz] = wayOut(a, b, dx, dz, d);
  const his = a.still ? 0 : b.still ? 1 : 0.5;
  (p[0] -= ux * deep * his), (p[1] -= uz * deep * his), (q[0] += ux * deep * (1 - his)), (q[1] += uz * deep * (1 - his));
  return true;
}
/** Moves everybody who is in his neighbor just so far that they touch: at once when he is, softly back when he isn't any more. `part` is what is added to where he is drawn. */
export function partPads(men: readonly Padded[], dt: number): void {
  while (want.length < men.length) want.push([0, 0]);
  for (let i = 0; i < men.length; i++) want[i]![0] = want[i]![1] = 0;
  // (A few times round: legs that cross need more than they are deep, and one who is pushed out of one man may be pushed into the next.)
  for (let n = 0, more = true; n < 7 && more; n++) {
    more = false;
    for (let i = 0; i < men.length; i++) for (let j = i + 1; j < men.length; j++) if (push(men, i, j)) more = true;
  }
  // (Back only slowly: their legs go all the time, and a pair that closed up after every step would be in each other at the next.)
  const come = 1 - Math.exp(-40 * dt), at1 = 1 - Math.exp(-120 * dt), back = 1 - Math.exp(-14 * dt), go = 1 - Math.exp(-0.7 * dt);
  men.forEach((m, i) => {
    const w = want[i]!, far = Math.hypot(w[0], w[1]), k = far > MOST ? MOST / far : 1, quick = far > Math.hypot(m.part[0], m.part[1]) ? (m.runs ? at1 : come) : m.runs ? back : go;
    // (He is moved, he doesn't jump.)
    const x = (w[0] * k - m.part[0]) * quick, z = (w[1] * k - m.part[1]) * quick, slow = Math.min(1, ((m.runs ? RUNS : FAST) * dt) / (Math.hypot(x, z) || 1));
    (m.part[0] += x * slow), (m.part[1] += z * slow);
  });
}
/** One who isn't asked any more (he is tackled, he has the ball): back to where the game has him, softly. */
export function eased(part: [number, number], dt: number): boolean {
  if (!part[0] && !part[1]) return false;
  const k = Math.exp(-6 * dt);
  (part[0] *= k), (part[1] *= k);
  if (Math.hypot(part[0], part[1]) < 0.004) part[0] = part[1] = 0;
  return true;
}
