/**
 * City · the first street corner: a plane's light over the hills after dark (shared notes city/big-things.md: "a plane's light, slow, once every few minutes").
 * Where it is at a moment is plain arithmetic and tested; the scene (corner-scene.ts) makes the two lamps once and moves them in its tick.
 */
import * as THREE from "three";
import type { dots } from "@/components/park/courts/kit";
import type { V3 } from "./corner-kit";

type Lamps = Parameters<typeof dots>[0];
const c3 = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const pos = (t: number, n: number) => ((t % n) + n) % n;

/** At night only. (From the street it shows left and right of the skyline; in the middle of its way the towers hide it. Seen in a picture at t=60.) Every `every` seconds it is in the sky for `takes`, low and slow from left to right behind the lighthouse, climbing a little. */
export const PLANE = { every: 170, takes: 48, from: [-2600, 620, -4200] as V3, to: [2600, 980, -4000] as V3 } as const;
export function planeAt(t: number): V3 | null {
  const p = pos(t - 20, PLANE.every);
  if (p >= PLANE.takes) return null;
  const k = p / PLANE.takes, [a, b] = [PLANE.from, PLANE.to];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
/** A white light that is always on and a red one beside it that winks (the scene shows the second by `planeWinks`). */
export const planeLamps = (): [Lamps, Lamps] => [[{ at: [0, 0, 0], size: 80, kind: 2, c: c3(1.0, 1.0, 0.95) }], [{ at: [-34, 4, 0], size: 64, kind: 2, c: c3(1.0, 0.15, 0.1) }]];
export const planeWinks = (t: number) => pos(t, 1.2) < 0.18;
