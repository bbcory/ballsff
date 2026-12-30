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
export const MOST = 0.4;
/** Nor faster than this (yards a second), on top of how fast the two come together: at the first push both are at a run, and nobody sees a man stop a little sooner. */
const FAST = 3.2, RUNS = 7, HURRY = 3;
/** Two who come together are parted this long before they touch (seconds; never more than LEAD_MOST yards of air), so that the first push begins at the pads and not behind them. */
const LEAD = 0.03, LEAD_MOST = 0.12;
/** One of them: his bars where the game draws him, where he stands (scene), and how far he is moved just now. */
export interface Padded { bars: Float64Array; x: number; z: number; part: [number, number]; /** How he was moved on the last picture: he sets off and stops softly. */ pace?: [number, number]; /** Which way he has been giving way lately (yards, fading): back against it he goes only slowly. */ lately?: [number, number]; /** Which way and how fast he goes (scene, yards a second); not said = he stands. */ v?: readonly [number, number]; /** The man with the ball: he stays where he is drawn, the other goes all the way. */ still?: boolean; /** He is on his way into a tackle, at a run: he may be moved as fast as he runs. */ runs?: boolean }
/** How softly he sets off and stops (a second). Without it he went from standing to full speed between two pictures. */
const SOFT = 45;
/** How much of a step back against the way he has been giving is left, and how fast that way is forgotten (a second). */
const AGAINST = 0.15, FADE = 4;
const want: [number, number][] = [], /** How fast somebody comes at him (yards a second). */ comes: number[] = [], moved: number[] = [];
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
  const shut = Math.max(0, -(((b.v?.[0] ?? 0) - (a.v?.[0] ?? 0)) * dx + ((b.v?.[1] ?? 0) - (a.v?.[1] ?? 0)) * dz) / (d || 1));
  const deep = deepIn(a.bars, b.bars, q[0] - p[0], q[1] - p[1]) - GIVE + Math.min(LEAD_MOST, shut * LEAD);
  if (deep <= 0.005) return false;
  (comes[i] = Math.max(comes[i]!, shut)), (comes[j] = Math.max(comes[j]!, shut));
  const [ux, uz] = wayOut(a, b, dx, dz, d);
  const his = a.still ? 0 : b.still ? 1 : 0.5;
  (p[0] -= ux * deep * his), (p[1] -= uz * deep * his), (q[0] += ux * deep * (1 - his)), (q[1] += uz * deep * (1 - his));
  return true;
}
/** Moves everybody who is in his neighbor just so far that they touch: at once when he is, softly back when he isn't any more. `part` is what is added to where he is drawn. */
export function partPads(men: readonly Padded[], dt: number): void {
  while (want.length < men.length) want.push([0, 0]);
  // (From where he is drawn just now, a little back towards his own place: only what is missing is added. Reckoned from his own place, an old push could hold him in the next man. Back only slowly: their
  // legs go all the time, and a pair that closed up after every step would be in each other at the next.)
  const come = 1 - Math.exp(-40 * dt), at1 = 1 - Math.exp(-120 * dt), back = Math.exp(-14 * dt), go = Math.exp(-0.7 * dt), soft = 1 - Math.exp(-SOFT * dt), fade = Math.exp(-FADE * dt);
  men.forEach((m, i) => { const k = m.runs ? back : go; (want[i]![0] = m.part[0] * k), (want[i]![1] = m.part[1] * k), (comes[i] = 0), (moved[i] = 0); });
  // (A few times round: legs that cross need more than they are deep, and one who is pushed out of one man may be pushed into the next.)
  for (let n = 0, more = true; n < 7 && more; n++) {
    more = false;
    // (Two who haven't been moved since they were asked aren't asked again. `moved`: the last round he was moved in.)
    for (let i = 0; i < men.length; i++) for (let j = i + 1; j < men.length; j++) if ((moved[i]! >= n - 1 || moved[j]! >= n - 1) && push(men, i, j)) (moved[i] = moved[j] = n), (more = true);
  }
  men.forEach((m, i) => {
    const w = want[i]!, far = Math.hypot(w[0], w[1]), k = far > MOST ? MOST / far : 1, dx = w[0] * k - m.part[0], dz = w[1] * k - m.part[1], quick = m.runs ? at1 : come;
    // (He is moved, he doesn't jump.)
    const slow = Math.min(quick, ((m.runs ? RUNS : FAST + Math.min(HURRY, comes[i]!)) * dt) / (Math.hypot(dx, dz) || 1));
    let [x, z] = [dx * slow, dz * slow];
    if (m.pace && !m.runs) {
      (x = m.pace[0] + (x - m.pace[0]) * soft), (z = m.pace[1] + (z - m.pace[1]) * soft);
      // (Never past where he should be.)
      const l = Math.hypot(x, z), most = Math.hypot(dx, dz);
      if (l > most) (x *= most / l), (z *= most / l);
    }
    if (m.lately) {
      // (He gives way in one direction until the two are apart: to and fro, a lineman trembles.)
      const q = m.lately, l = Math.hypot(q[0], q[1]), against = l > 0.02 ? (x * q[0] + z * q[1]) / l : 0;
      if (against < 0) (x -= (q[0] / l) * against * (1 - AGAINST)), (z -= (q[1] / l) * against * (1 - AGAINST));
      (q[0] = q[0] * fade + x), (q[1] = q[1] * fade + z);
    }
    if (m.pace) (m.pace[0] = x), (m.pace[1] = z);
    (m.part[0] += x), (m.part[1] += z);
  });
}
/** One who isn't asked any more (he is tackled, he has the ball): back to where the game has him, softly. */
export function eased(part: [number, number], dt: number, /** How fast (a second). */ rate = 6): boolean {
  if (!part[0] && !part[1]) return false;
  const k = Math.exp(-rate * dt);
  (part[0] *= k), (part[1] *= k);
  if (Math.hypot(part[0], part[1]) < 0.004) part[0] = part[1] = 0;
  return true;
}
