/**
 * City · a lamp on behind an upstairs window at night, seen through curtains, with its glazing bars; now and then somebody's shape, or a
 * set's blue. For walls at x = -24 that face +x. Plain boxes: no new draws.
 */
import * as THREE from "three";
import { col } from "@/components/park/courts/kit";

export type Lit = "warm" | "rose" | "who" | "set";
export interface Panes {
  slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, glow?: THREE.Color): void;
  ball(x: number, y: number, z: number, r: number, c: THREE.Color): void;
}

const W = -24;

/** The window from z0 to z1 (z0 the larger), y0 to y1. */
export function litPane(k: Panes, z0: number, z1: number, y0: number, y1: number, how: Lit): void {
  const { slab, ball } = k;
  const dark = col("#241a20"), mid = (z0 + z1) / 2, wide = z0 - z1;
  const [room, curtain, glow] = how === "set" ? ["#4a78b8", "#27324a", new THREE.Color(0.5, 1.0, 2.4)] as const : how === "rose" ? ["#e8a07a", "#a8483a", new THREE.Color(1.5, 0.85, 0.6)] as const : ["#f0c878", "#b8743a", new THREE.Color(1.7, 1.15, 0.6)] as const;
  slab(W, W + 0.12, y0, y1 - 0.6, z1 + 0.45, z0 - 0.5, col(room), glow);
  for (const [a, b] of [[z0 - 0.5, z0 - 0.5 - wide * 0.2], [z1 + 0.45 + wide * 0.2, z1 + 0.45]] as const) slab(W, W + 0.16, y0, y1 - 0.6, b, a, col(curtain), glow.clone().multiplyScalar(0.45));
  if (how === "who") {
    slab(W, W + 0.19, y0, y0 + 2.1, mid - 0.85, mid + 0.5, dark);
    ball(W + 0.05, y0 + 2.75, mid - 0.18, 0.62, dark);
  } else if (how === "set") slab(W, W + 0.19, y0, y0 + 1.2, mid - 0.9, mid + 0.9, dark);
  slab(W, W + 0.21, y0, y1 - 0.6, mid - 0.1, mid + 0.1, dark);
  slab(W, W + 0.21, y0 + (y1 - y0) * 0.55, y0 + (y1 - y0) * 0.55 + 0.18, z1 + 0.45, z0 - 0.5, dark);
}
