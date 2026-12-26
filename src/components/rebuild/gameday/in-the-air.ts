/**
 * Hands that go to the ball (FREE-FOOTBALL.md): where each of his hands has to be this very moment, whatever his legs are doing. A jump is drawn without a ball; this
 * is what makes it a catch. Nothing here decides anything: it only looks at where the ball is and where it is going. World as the stage has it: x across, y up,
 * z towards the camera, yards; H = how tall he is.
 */
export type V3 = readonly [number, number, number];
export interface Flying {
  at: V3;
  /** Yards a second, and whether it falls (a ball in the air) or just goes on (in somebody's hands). */
  v: V3;
  falls: boolean;
}
export interface Man3 {
  /** His shoulder joints, left and right. */
  shoulders: readonly [V3, V3];
  /** How he moves (yards a second). */
  v: V3;
  /** Which way his chest points, on the ground (unit). */
  ahead: readonly [number, number];
  H: number;
}
export interface Hands {
  /** Where the middle of the ball will be when his hands have it (or is, once it's there). */
  at: V3;
  /** How far each hand is on its way there (0 to 1), left and right. */
  k: readonly [number, number];
  /** Only one of them gets there: 0 left, 1 right. */
  one: 0 | 1 | null;
  /** Seconds until it is in reach; 0 = now. */
  left: number;
}
/** An arm from the shoulder joint to the middle of a ball in the palm (heights); behind him it is shorter. */
export const REACH = 0.4, BEHIND = 0.29;
/** He starts to reach this long before it is there. */
export const SOON = 0.26;
/** Farther than this to one side of the middle of him, one hand goes alone (heights); it takes less to bring the second one back. */
const ALONE = 0.3, TOGETHER = 0.22;
const GRAVITY = 10.7;
const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** Where the ball is in t seconds. */
export const later = (b: Flying, t: number): V3 => [b.at[0] + b.v[0] * t, b.at[1] + b.v[1] * t - (b.falls ? 0.5 * GRAVITY * t * t : 0), b.at[2] + b.v[2] * t];

/** Seen from between his shoulders: to his right, up, ahead (heights). */
export function from(m: Man3, p: V3): { right: number; up: number; ahead: number } {
  const [l, r] = m.shoulders;
  const [x, y, z] = [p[0] - (l[0] + r[0]) / 2, p[1] - (l[1] + r[1]) / 2, p[2] - (l[2] + r[2]) / 2];
  const [fx, fz] = m.ahead;
  return { right: (-fz * x + fx * z) / m.H, up: y / m.H, ahead: (fx * x + fz * z) / m.H };
}
const far = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Can this hand get to it? How much too far (yards; under 0 = in reach). */
export function short(m: Man3, s: 0 | 1, p: V3): number {
  const { ahead } = from(m, p);
  return far(m.shoulders[s], p) - m.H * (REACH + (BEHIND - REACH) * smooth(-ahead / 0.15));
}

/** Where his hands go now. `was` = what they did the frame before (which hand he had chosen). Null: it is nowhere near him yet, or it is gone. */
export function handsTo(m: Man3, b: Flying, was: Hands | null): Hands | null {
  // When it is in reach first, and where; if it never quite is, where it comes nearest: he tries.
  let [best, when, near] = [Infinity, 0, false];
  for (let i = 0; i <= 15; i++) {
    const t = i * 0.03;
    const p = later(b, t);
    const moved: V3 = [p[0] - m.v[0] * t, p[1] - m.v[1] * t, p[2] - m.v[2] * t];
    const d = Math.min(short(m, 0, moved), short(m, 1, moved));
    if (d <= 0) {
      [best, when, near] = [0, t, true];
      break;
    }
    if (d < best) [best, when] = [d, t];
  }
  // (Half an arm more than he has: beyond that he doesn't look foolish trying.)
  if (!near && best > 0.22 * m.H) return null;
  const p = later(b, when);
  const at: V3 = [p[0] - m.v[0] * when, p[1] - m.v[1] * when, p[2] - m.v[2] * when];
  const { right, ahead } = from(m, at);
  const alone = was?.one != null ? Math.abs(right) > TOGETHER || ahead < -0.02 : Math.abs(right) > ALONE || ahead < -0.08;
  // (The hand he has begun with stays the one.)
  const one = !alone ? null : (was?.one ?? (right > 0 ? 1 : 0));
  const k = smooth(1 - when / SOON) * (near ? 1 : 0.92);
  return { at, one, left: when, k: [one === 1 ? 0 : k, one === 0 ? 0 : k] };
}

/** It is his: out of the air and down to his chest in this long. The first part is a snap, then he has it and only brings it in. */
export const IN = 0.3;
/** Where the ball is while he brings it in: `t` seconds after it met his hands at `met`, `chest` = where he will hold it. It gives a little with the throw first. */
export function broughtIn(met: V3, v: V3, chest: V3, t: number): V3 {
  const give = 0.05 * Math.sin(Math.PI * Math.min(1, t / 0.12)), n = Math.hypot(...v) || 1, k = smooth((t - 0.05) / (IN - 0.05));
  return [0, 1, 2].map((i) => (met[i]! + (v[i]! / n) * give) * (1 - k) + chest[i]! * k) as unknown as V3;
}
/** Not his: his hands close where it was and fall away. How firmly they are still there, `t` seconds after it went by. */
export const letGo = (t: number) => 1 - smooth((t - 0.05) / 0.22);
