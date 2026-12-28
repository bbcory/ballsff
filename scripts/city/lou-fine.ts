/**
 * City · Lou's stand in the kit's materials: glazed checks round the counter's front, a thick wooden top, grained planks on the side and
 * back, a basket of corn and a bowl of limes. It stands where corner-scene.ts builds it: x 15 to 25, z -4 to 6. Feet.
 */
import * as THREE from "three";
import { col } from "@/components/park/courts/kit";
import type { Piece } from "./corner-windows";
import { rounded, type Surfaces } from "./surface";

export function louFine(S: Surfaces): Piece[] {
  const [x0, x1, z0, z1] = [15, 25, -4, 6];
  const [sea, cream] = [col("#2c9aa0"), col("#f6efe2")];
  // The front, check by check.
  for (let i = 0; i < 20; i++)
    for (let j = 0; j < 7; j++) {
      const [y, at] = [0.5 + j * 0.5, i * 0.5];
      const tint = (i + j) % 2 ? sea : cream;
      S.wall([x0 - 0.03, y, z0 + at], [x0 - 0.03, y, z0 + at + 0.5], 0.5, "tile", tint, { cell: 1 });
      S.wall([x0 + at, y, z1 + 0.03], [x0 + at + 0.5, y, z1 + 0.03], 0.5, "tile", tint, { cell: 1 });
    }
  const woods = ["#b9855a", "#a87550", "#c49468"].map((c) => col(c));
  const M = new THREE.Matrix4();
  const board = (w: number, h: number, d: number, x: number, y: number, z: number, tint: THREE.Color) => {
    const g = rounded(w, h, d, 0.08);
    S.add(g, "wood", tint, M.makeTranslation(x, y, z));
    g.dispose();
  };
  board(0.9, 0.35, z1 - z0 + 0.6, x0 - 0.05, 4.18, (z0 + z1) / 2, woods[0]!);
  board(x1 - x0 + 0.1, 0.35, 0.9, (x0 + x1) / 2 + 0.35, 4.18, z1 + 0.05, woods[2]!);
  // The planks of the back and the side, grain running up them.
  for (let z = z0, i = 0; z < z1 - 0.05; z += 0.9, i++) S.wall([x1 + 0.15, 0.5, Math.min(z1, z + 0.86)], [x1 + 0.15, 0.5, z + 0.04], 8, "wood", woods[i % 3]!, { cell: 2.7, turn: true });
  for (let x = x0, i = 0; x < x1 - 0.05; x += 0.9, i++) S.wall([Math.min(x1, x + 0.86), 0.5, z0 - 0.15], [x + 0.04, 0.5, z0 - 0.15], 8, "wood", woods[(i + 1) % 3]!, { cell: 2.7, turn: true });

  // What stands on the counter.
  const out: Piece[] = [];
  const put = (g: THREE.BufferGeometry, x: number, y: number, z: number, color: string) => out.push({ g: g.translate(x, y, z), color, k: 0.85 });
  const basket = (x: number, z: number) => put(new THREE.CylinderGeometry(0.62, 0.45, 0.45, 10), x, 4.58, z, "#8a5a3a");
  basket(x0 + 0.05, -2.2);
  for (let i = 0; i < 6; i++) put(new THREE.CylinderGeometry(0.09, 0.16, 0.95, 6).rotateX(Math.PI / 2 - 0.25).rotateY((i - 2.5) * 0.22), x0 + 0.05 + (i - 2.5) * 0.14, 4.86 + (i % 2) * 0.12, -2.2, i % 2 ? "#f2c64a" : "#e8b03a");
  basket(x0 + 2.2, z1 + 0.05);
  for (let i = 0; i < 7; i++) put(new THREE.IcosahedronGeometry(0.2, 0), x0 + 2.2 + Math.cos(i * 2.4) * (i ? 0.34 : 0), 4.86 + (i ? 0 : 0.14), z1 + 0.05 + Math.sin(i * 2.4) * (i ? 0.34 : 0), i % 3 ? "#8fbf3f" : "#b9d24c");
  return out;
}
