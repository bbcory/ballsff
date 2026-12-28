/**
 * City · small life that costs nothing to draw: what has blown along the pavements (painted into the ground), and a
 * cat who sits where it can see the street (a few hundred triangles in the street's own shapes).
 */
import * as THREE from "three";
import { col } from "@/components/park/courts/kit";
import type { V3 } from "./corner-kit";

type C2 = CanvasRenderingContext2D;

/** Scraps, cups, leaves and caps along both edges of each pavement. Painted in feet. */
export function litter(c: C2, roll: () => number, walks: readonly { x0: number; x1: number; z0: number; z1: number }[]) {
  const paint = ["#f2ede0", "#e8735a", "#1f8f95", "#f0b84a", "#7b9a4a", "#9a6238", "#d8dde2"];
  for (const s of walks) {
    const many = Math.min(120, Math.round(((s.x1 - s.x0) * (s.z1 - s.z0)) / 55));
    for (let i = 0; i < many; i++) {
      // (Most of it has come to rest near an edge.)
      const near = roll() < 0.5 ? roll() * roll() : 1 - roll() * roll();
      const x = s.x0 + 0.4 + near * (s.x1 - s.x0 - 0.8), z = s.z0 + roll() * (s.z1 - s.z0);
      c.save();
      c.translate(x, z);
      c.rotate(roll() * 6.3);
      c.fillStyle = paint[Math.floor(roll() * paint.length)]!;
      if (roll() < 0.3) {
        c.beginPath();
        c.ellipse(0, 0, 0.14, 0.14, 0, 0, 7);
        c.fill();
      } else c.fillRect(-0.3, -0.12, 0.35 + roll() * 0.45, 0.2 + roll() * 0.2);
      c.restore();
    }
  }
}

type Tools = {
  bar(a: V3, b: V3, r: number, c: THREE.Color, r2?: number): void;
  ball(x: number, y: number, z: number, r: number, c: THREE.Color): void;
};
/** A cat sitting, its feet at `at`, looking along `turn` (0: toward +z), its tail curled round and hanging. */
export function cat({ bar, ball }: Tools, at: V3, turn: number, coat = "#d98b45") {
  const fur = col(coat), pale = col("#f3e6cc"), dark = col("#23262c");
  const [s, k] = [Math.sin(turn), Math.cos(turn)];
  const to = (right: number, up: number, on: number): V3 => [at[0] + right * k + on * s, at[1] + up, at[2] - right * s + on * k];
  const dot = (p: V3, r: number, c: THREE.Color) => ball(p[0], p[1], p[2], r, c);
  bar(to(0, 0.45, -0.3), to(0, 1.25, 0.05), 0.55, fur, 0.36);
  dot(to(0, 0.5, -0.32), 0.58, fur);
  dot(to(0, 0.9, 0.22), 0.28, pale);
  for (const side of [-1, 1]) {
    bar(to(side * 0.2, 0, 0.36), to(side * 0.2, 0.9, 0.18), 0.12, fur);
    dot(to(side * 0.2, 0.08, 0.44), 0.14, pale);
    bar(to(side * 0.27, 1.86, 0.1), to(side * 0.36, 2.22, 0.1), 0.17, fur, 0.02);
    dot(to(side * 0.14, 1.68, 0.53), 0.065, dark);
  }
  dot(to(0, 1.63, 0.14), 0.45, fur);
  dot(to(0, 1.5, 0.47), 0.17, pale);
  dot(to(0, 1.56, 0.62), 0.05, col("#c4604a"));
  bar(to(0.3, 0.2, -0.6), to(0.82, 0.15, -0.1), 0.15, fur, 0.13);
  bar(to(0.82, 0.15, -0.1), to(0.9, -0.65, 0.15), 0.13, fur, 0.09);
}
