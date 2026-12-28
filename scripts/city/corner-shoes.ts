/**
 * City · THE SHOE WALL's two windows with real things in them: in front of each painted box its lit back, a wooden shelf along each row,
 * and a shoe standing on it (Friday's box stays as painted, empty). The same places as the painting (corner-shops.ts), in feet.
 */
import * as THREE from "three";
import type { Piece } from "./corner-windows";

const TONES = ["#e58a6e", "#1f8f95", "#f6efe2", "#3f6f9a", "#f0b84a", "#ffffff", "#c8423a", "#2c9aa0", "#7a5aa8", "#58a85a"];

export function shoeThings(X: number): Piece[] {
  const out: Piece[] = [];
  const back = X - 2.16; // the window's back wall is 2.2 ft in
  const z = (px: number) => 22 - px / 26;
  const y = (py: number) => 0.5 + 12.5 * (1 - py / 338);
  const box = (dx: number, dy: number, dz: number, x: number, yy: number, zz: number, color: string) =>
    out.push({ g: new THREE.BoxGeometry(dx, dy, dz).translate(x, yy, zz), color });
  // A shoe seen from its side, the toe to the right as you face the window.
  const side = new THREE.Shape(([[0, 0.12], [1.45, 0.12], [1.44, 0.3], [1.18, 0.4], [0.74, 0.46], [0.54, 0.64], [0.12, 0.68], [0, 0.5]] as const).map(([u, v]) => new THREE.Vector2(u, v)));
  const [cw, ch, gap] = [57.5, 42.75, 5];
  [40, 620].forEach((x0, k) => {
    for (let j = 0; j < 4; j++) {
      const by = 112 + gap + j * (ch + gap);
      const shelf = y(by + ch * 0.8) - 0.1;
      // The shelf runs the window's width, its front edge paler.
      box(0.8, 0.09, 14.5, back + 0.4, shelf, z(x0 + 190), "#b98552");
      box(0.04, 0.13, 14.5, back + 0.82, shelf, z(x0 + 190), "#e8c590");
      for (let i = 0; i < 6; i++) {
        if (k === 1 && i === 2 && j === 1) continue;
        const bx = x0 + gap + i * (cw + gap);
        const tone = TONES[(i * 3 + j * 5 + k * 2) % TONES.length]!;
        const pale = tone === "#ffffff" || tone === "#f6efe2";
        const mz = z(bx + cw / 2);
        out.push({ g: new THREE.PlaneGeometry((cw + 1) / 26, (ch + 1) / 27).rotateY(Math.PI / 2).translate(back, y(by + ch / 2), mz), color: (i + j) % 3 ? "#f7ecd6" : "#efd9b4", lit: 1.3 });
        const turn = (((i * 5 + j * 3 + k) % 5) - 2) * 0.09;
        const place = (g: THREE.BufferGeometry) => g.translate(0, shelf + 0.045, 0).rotateY(turn).translate(back + 0.5, 0, mz);
        const upper = new THREE.ExtrudeGeometry(side, { depth: 0.42, bevelEnabled: false }).translate(-0.72, 0, -0.21).rotateY(Math.PI / 2);
        out.push({ g: place(upper), color: pale ? "#e3dac6" : tone });
        out.push({ g: place(new THREE.BoxGeometry(0.52, 0.15, 1.52).translate(0, 0.075, 0)), color: pale ? "#c8423a" : "#f6efe2" });
        // A stripe along its side and two laces over its instep.
        const stripe = pale ? "#3f6f9a" : "#fdf8ee";
        out.push({ g: place(new THREE.PlaneGeometry(0.62, 0.09).rotateY(Math.PI / 2).rotateX(0.2).translate(0.216, 0.3, 0.02)), color: stripe });
        for (const d of [0, 0.22]) out.push({ g: place(new THREE.BoxGeometry(0.44, 0.04, 0.09).rotateX(-0.6).translate(0, 0.5 + d * 0.62, -0.2 + d)), color: stripe });
      }
    }
  });
  return out;
}
