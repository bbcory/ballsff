/**
 * City · upstairs windows that sit in the wall (Cory, Dec 30: "the fronts are flat"). Round each painted window (corner-paint.ts) a stone sill,
 * a head that throws its shade on the glass and two jambs really stand out. Plain boxes in the street's own shapes: no new draws or pictures,
 * 60 triangles a window.
 */
import type * as THREE from "three";
import { col } from "@/components/park/courts/kit";

type V3 = [number, number, number];
type Ledge = (a: V3, b: V3, y0: number, y1: number, o0: number, o1: number, c: THREE.Color) => void;
/** Where the window is in its painted bay: left, right (of the width), head, foot (of the height, from the top). */
export type Win = [number, number, number, number];
export const BAYS: Record<"brick" | "coral" | "cream", { win: Win[]; stone: string }> = {
  brick: { win: [[0.292, 0.708, 0.206, 0.762]], stone: "#e8dcc6" },
  coral: { win: [[0.317, 0.683, 0.22, 0.74], [0.317, 0.683, 0.22, 0.74], [0.325, 0.675, 0.2, 0.95]], stone: "#f6efe2" },
  cream: { win: [[0.31, 0.69, 0.214, 0.771]], stone: "#fbf6ea" },
};

/** One bay: from `p` to `q` along the wall, its floor at `y`, `tall` high; `kind` which painting it got. */
export function deep(ledge: Ledge, p: V3, q: V3, y: number, tall: number, bay: keyof typeof BAYS, kind: number): void {
  const { win, stone } = BAYS[bay], [u0, u1, t0, t1] = win[kind] ?? win[0]!;
  const at = (u: number): V3 => [p[0] + (q[0] - p[0]) * u, p[1], p[2] + (q[2] - p[2]) * u];
  const long = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, f = (feet: number) => feet / long;
  const [top, foot] = [y + tall * (1 - t0), y + tall * (1 - t1)];
  const trim = col(stone), shade = col("#2a2430");
  // The sill, broad and deep; the head over it, heavier; a band of shade right under the head; the two jambs.
  ledge(at(u0 - f(0.7)), at(u1 + f(0.7)), foot - 0.6, foot, 0, 1.15, trim);
  ledge(at(u0 - f(0.6)), at(u1 + f(0.6)), top, top + 0.8, 0, 1.0, trim);
  ledge(at(u0), at(u1), top - 0.55, top, 0, 0.3, shade);
  ledge(at(u0 - f(0.45)), at(u0), foot, top, 0, 0.6, trim);
  ledge(at(u1), at(u1 + f(0.45)), foot, top, 0, 0.6, trim);
}
