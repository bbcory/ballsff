/**
 * City · Gull Lane beyond the barber: the first two houses on each side of it, with windows that stand in frames, shutters, a door and a
 * cornice, over the pale background rows (coral-behind.ts) that one saw as blank walls from the corner. In the kit's materials; the panes
 * ride with the shop windows' things, a few of them lit after dark. Feet; the lane runs toward -x.
 */
import * as THREE from "three";
import { col } from "@/components/park/courts/kit";
import type { Piece } from "./corner-windows";
import type { Surf, Surfaces } from "./surface";

export function laneFronts(S: Surfaces): Piece[] {
  const out: Piece[] = [];
  const M = new THREE.Matrix4();
  const [trim, stone, navy] = [col("#f6efe2"), col("#e6dccb"), col("#27324f")];
  // `face` -1: the side that looks toward -z (your left is the greater x); 1: the side across.
  for (const [face, front, walls, doors] of [[-1, -58.7, ["#d98f74", "#e6c58e"], ["#1f6f74", "#8a4a3a"]], [1, -107.3, ["#a9c2ae", "#e4ae8c"], ["#3f6f9a", "#1f6f74"]]] as const) {
    [-66, -85].forEach((from, h) => {
      const wide = 18, tall = h ? 23 : 26;
      const x = (u: number) => from + (face < 0 ? -u : u);
      const part = (u: number, y: number, o: number, w: number, high: number, deep: number, s: Surf, tint: THREE.Color) => {
        const g = new THREE.BoxGeometry(w, high, deep);
        S.add(g, s, tint, M.makeTranslation(x(u), y, front + face * o));
        g.dispose();
      };
      const pane = (u: number, y: number, o: number, w: number, high: number, color: string, lamp: boolean) => {
        const g = new THREE.PlaneGeometry(w, high);
        if (face < 0) g.rotateY(Math.PI);
        out.push({ g: g.translate(x(u), y, front + face * o), color, k: 0.72, lamp });
      };
      const tint = col(walls[h]!);
      S.wall([x(0), 0.5, front], [x(wide), 0.5, front], tall - 0.5, "plaster", tint, { cell: 6, foot: 0.5 });
      part(wide / 2, 2, 0.15, wide, 3, 0.3, "stone", stone);
      part(wide / 2, tall, 0.35, wide + 0.6, 0.6, 0.9, "stone", stone);
      part(wide / 2, 9.4, 0.2, wide, 0.35, 0.4, "stone", stone);
      for (let f = 0; f < (h ? 2 : 3); f++)
        for (let i = 0; i < 2; i++) {
          if (f === 0 && i === h) continue;
          const [u, y] = [4.6 + i * 8.8, 6 + f * 7.2 + (f ? 0.6 : 0)];
          const lit = (i + f * 2 + h + (face > 0 ? 1 : 0)) % 3 === 0;
          pane(u, y, 0.05, 2.8, 4.2, lit ? "#8d7a5c" : "#2c4058", lit);
          part(u, y, 0.12, 0.14, 4.2, 0.1, "metal", trim);
          for (const s of [-1, 1]) part(u + s * 1.55, y, 0.15, 0.3, 4.5, 0.3, "metal", trim);
          part(u, y + 2.25, 0.2, 3.7, 0.4, 0.4, "stone", stone);
          part(u, y - 2.25, 0.35, 3.8, 0.3, 0.7, "stone", stone);
          for (const s of [-1, 1]) part(u + s * 2.35, y, 0.12, 1.2, 4.3, 0.2, "metal", col(doors[h]!));
        }
      // The door, in a stone frame, a step before it.
      const d = 4.6 + h * 8.8;
      part(d, 4.3, 0.1, 3, 7.6, 0.2, "wood", col(doors[h]!));
      for (const s of [-1, 1]) part(d + s * 1.75, 4.4, 0.2, 0.5, 7.8, 0.4, "stone", stone);
      part(d, 8.5, 0.2, 4, 0.5, 0.4, "stone", stone);
      part(d, 0.65, 0.6, 4, 0.3, 1.2, "stone", stone);
      part(d + 0.9, 4.2, 0.28, 0.22, 0.22, 0.16, "metal", navy);
    });
  }
  return out;
}
