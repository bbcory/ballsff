/**
 * Two men up for one ball, the part that is steered and not drawn (FREE-FOOTBALL.md): what a hand does once it has knocked the ball away, and how two who only go up
 * side by side feel each other. Laid over whatever jump plays, like the hands that go to the ball (in-the-air.ts), and in the same places: x across, y up, z towards
 * the camera, yards; H = how tall he is. It decides nothing and nothing is by chance.
 */
import { from, type Man3, REACH, type V3 } from "./in-the-air";

const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const out = (u: number) => 1 - (1 - Math.min(1, Math.max(0, u))) ** 2;
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);

/** A hand on the ball that isn't his: which hand, where it met it, and which way it sent it (yards a second). */
export interface Struck {
  s: 0 | 1;
  met: V3;
  v: V3;
}
/** `spike`: down through it. `tip`: up off the fingertips, a short one. `slap`: away to a side. */
export const strokeOf = (h: Struck): "spike" | "tip" | "slap" => {
  const up = h.v[1] / (len(h.v) || 1);
  return up > 0.35 ? "tip" : up < -0.35 ? "spike" : "slap";
};
/** The whole of it, seconds. */
export const STROKE = 0.46;
/** Where that hand is `t` seconds after it met the ball, and how much of the arm it still has: through the ball the way it went, then down and the drawing's again. */
export function follow(m: Man3, h: Struck, t: number): { at: V3; k: number; palm: number } | null {
  if (t < 0 || t >= STROKE) return null;
  const n = len(h.v) || 1, tip = strokeOf(h) === "tip", go = (tip ? 0.12 : 0.55) * m.H * out(t / 0.15), drop = 0.42 * m.H * smooth((t - (tip ? 0.14 : 0.09)) / 0.2);
  const sh = m.shoulders[h.s];
  const p = [0, 1, 2].map((i) => h.met[i]! + (h.v[i]! / n) * go - (i === 1 ? drop : 0) - sh[i]!) as unknown as V3;
  // (Round his shoulder: an arm gets no longer for it.)
  const d = len(p), most = REACH * m.H, f = d > most ? most / d : 1;
  return { at: [sh[0] + p[0] * f, sh[1] + p[1] * f, sh[2] + p[2] * f], k: 1 - smooth((t - 0.28) / (STROKE - 0.28)), palm: 1 - smooth(t / 0.15) };
}

/** The other man up there with him. */
export interface Rival {
  shoulders: readonly [V3, V3];
  chest: V3;
  /** Feet over the grass, yards. */
  up: number;
}
/** Nearer than this (heights, middle to middle) they feel each other; at a quarter of a height they touch (play/air.ts never lets them nearer). */
export const FEELS = 0.44;
const TOUCH = 0.26;
export interface Beside {
  /** For his trunk: leaned to his right, turned to his left (radians). */
  trunk: [number, number];
  /** The arm between them, if it isn't after the ball: which, where its hand goes, how much. */
  arm: { s: 0 | 1; at: V3; k: number } | null;
}
/** Up side by side. The higher one leans over the other with a hand on his shoulder ("mossed"), the lower one is bent away under him, his arm against his chest;
 *  level with each other they go shoulder to shoulder, each with the near one in front. `up` = his own feet; `busy` = how far each hand is on its way to the ball. */
export function beside(m: Man3, up: number, o: Rival, busy: readonly [number, number]): Beside | null {
  const mid: V3 = [(o.shoulders[0][0] + o.shoulders[1][0]) / 2, (o.shoulders[0][1] + o.shoulders[1][1]) / 2, (o.shoulders[0][2] + o.shoulders[1][2]) / 2];
  const at = from(m, mid), flat = Math.hypot(at.right, at.ahead), near = smooth((FEELS - flat) / (FEELS - TOUCH));
  if (near <= 0) return null;
  const side = at.right >= 0 ? 1 : -1, s = side > 0 ? 1 : 0;
  // (In front of him or behind him there is no shoulder to lean on: less of all of it.)
  const across = Math.min(1, Math.abs(at.right) / Math.max(0.01, flat)), over = Math.max(-1, Math.min(1, (up - o.up) / (0.22 * m.H))), k = near * across;
  const mine = o.shoulders[0].reduce((a, x, i) => a + (x - m.shoulders[s][i]!) ** 2, 0) < o.shoulders[1].reduce((a, x, i) => a + (x - m.shoulders[s][i]!) ** 2, 0) ? 0 : 1;
  const free = 1 - Math.min(1, busy[s] * 2.5), hand = over > 0 ? o.shoulders[mine] : o.chest;
  return {
    trunk: [side * k * (over > 0 ? 0.13 : 0.2) * over, side * k * 0.16 * (1 - Math.abs(over))],
    arm: free * k > 0.05 ? { s, at: [hand[0], hand[1] + (over > 0 ? 0.04 * m.H : 0), hand[2]], k: 0.7 * free * k } : null,
  };
}
