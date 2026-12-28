/**
 * City · what one sees with one's back to the sea: the town goes on. Rows of roofs behind the end of Coral Street, three depths of them, then green hills with a water
 * tower and a mast; after dark a few lit windows. Shapes and pictures the street has already, in its own draws (no draw of its own).
 */
import * as THREE from "three";
import { at, col, roll, type dots } from "@/components/park/courts/kit";
import type { Faces, Twin, UV } from "./corner-kit";

export interface BehindKit {
  night: boolean;
  T: Twin;
  F: Faces;
  halos: Parameters<typeof dots>[0];
  farBlock: UV[];
}
/** Where the ground of the street ends, on the land side: the first row stands behind it. */
export const BEHIND_FROM = 150;

export function behind(k: BehindKit): void {
  // (Dice of its own: nobody else's street changes by it.)
  const rnd = roll(7719), c3 = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}) => k.T.add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), c, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), more);
  const tints = [c3(1.0, 0.95, 0.95), c3(1.25, 1.35, 1.4), c3(0.95, 0.8, 0.78), c3(0.72, 1.0, 1.25), c3(1.5, 1.3, 1.15), c3(0.6, 1.15, 1.2)], roofs = ["#a5533c", "#8a5a44", "#4a4f58", "#b86a4e"];
  for (const [z, x0, x1, wide, low, high] of [[BEHIND_FROM, -330, 330, 44, 24, 42], [270, -560, 560, 62, 44, 72], [430, -860, 860, 88, 62, 104]] as const)
    for (let x = x0 + rnd() * 20, i = 0; x < x1; i++) {
      const w = wide * (0.7 + rnd() * 0.6), h = low + (high - low) * rnd() ** 1.4 * (rnd() < 0.12 ? 1.7 : 1), deep = w * 0.7, tint = tints[(i * 5 + Math.floor(rnd() * 3)) % 6]!;
      // (Another part of the picture for each, so big windows stand beside small ones; and here and there a wall without any.)
      const part = (uv: UV): UV => { const w9 = 0.45 + 0.55 * rnd(), u = rnd() * (1 - w9); return [uv[0] + (uv[2] - uv[0]) * u, uv[1], uv[0] + (uv[2] - uv[0]) * (u + w9), uv[1] + (uv[3] - uv[1]) * (0.5 + 0.5 * rnd())]; };
      const bare = rnd() < 0.22;
      // (They look toward the street: from right to left as one stands before them.)
      if (bare) box(x, x + w, 0, h, z - 0.2, z + 0.6, col(["#e6c9a8", "#c9d6d8", "#d8a48c"][i % 3]!).multiplyScalar(0.62));
      else k.F.wall([x + w, 0, z], [x, 0, z], h, part(k.farBlock[i % k.farBlock.length]!), { cell: 60, k: 0.6, glow: c3(4.2, 2.7, 1.2), tint });
      k.F.wall([x, 0, z], [x, 0, z + deep], h, k.farBlock[(i + 1) % k.farBlock.length]!, { cell: 60, k: 0.6, glow: c3(3, 1.9, 0.85), tint: tint.clone().multiplyScalar(0.86) });
      k.F.wall([x + w, 0, z + deep], [x + w, 0, z], h, k.farBlock[(i + 1) % k.farBlock.length]!, { cell: 60, k: 0.6, glow: c3(3, 1.9, 0.85), tint: tint.clone().multiplyScalar(0.86) });
      box(x - 1.5, x + w + 1.5, h, h + 3, z - 1.5, z + deep, col(roofs[Math.floor(rnd() * 4)]!));
      if (rnd() < 0.4) box(x + w * 0.55, x + w * 0.75, h + 3, h + 11, z + 6, z + 14, col("#8a8378"));
      x += w + (rnd() < 0.3 ? 14 * rnd() : 0);
    }
  const hill = (x: number, z: number, w: number, h: number, c: string) => k.T.add(new THREE.IcosahedronGeometry(1, 3), col(c), new THREE.Matrix4().compose(new THREE.Vector3(x, -10, z), new THREE.Quaternion(), new THREE.Vector3(w, h, w * 0.4)));
  hill(-700, 1300, 900, 250, "#3f7358");
  hill(420, 1450, 1100, 320, "#3a6a5a");
  hill(1500, 1200, 800, 210, "#467a58");
  hill(-1800, 1350, 900, 240, "#3a6a50");
  // The water tower on the hill, the thing one finds one's way by from this side.
  const [tx, tz, ty] = [170, 640, 150];
  for (const [dx, dz] of [[-9, -9], [9, -9], [-9, 9], [9, 9]] as const) box(tx + dx - 1, tx + dx + 1, 0, ty, tz + dz - 1, tz + dz + 1, col("#8f959c"));
  k.T.add(new THREE.CylinderGeometry(17, 17, 26, 16), col("#e8735a"), at(tx, ty + 13, tz));
  k.T.add(new THREE.CylinderGeometry(17.2, 17.2, 7, 16), col("#f3e6cc"), at(tx, ty + 13, tz));
  k.T.add(new THREE.ConeGeometry(19, 11, 16), col("#27324f"), at(tx, ty + 31.5, tz));
  if (k.night) k.halos.push({ at: [tx, ty + 40, tz], size: 9, kind: 2, c: c3(1, 0.13, 0.09) });
}
