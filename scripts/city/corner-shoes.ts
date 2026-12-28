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

/**
 * The record shop beyond PACK DAY (cream-front.ts paints it 17 by 9.6 feet): its two shelves stand out, a sleeve on each place with its
 * record showing, so that along the pavement it has a depth.
 */
export function recordThings(): Piece[] {
  const out: Piece[] = [];
  const x = -23.86;
  const z = (px: number) => -145.5 + 8.5 - (px * 17) / 512;
  const y = (py: number) => 10.1 - (py * 9.6) / 288;
  const disc = (r: number, segments: number, dx: number, yy: number, zz: number, color: string) => out.push({ g: new THREE.CircleGeometry(r, segments).rotateY(Math.PI / 2).translate(x + dx, yy, zz), color });
  [112, 196].forEach((row, j) => {
    out.push({ g: new THREE.BoxGeometry(0.55, 0.22, 11.1).translate(x + 0.27, y(row + 52), z(188)), color: "#a8743f" });
    for (let i = 0; i < 4; i++) {
      const [mz, my] = [z(32 + i * 80 + 35), y(row + 11)];
      out.push({ g: new THREE.BoxGeometry(0.14, 2.3, 2.3).translate(x + 0.3, my, mz), color: ["#c8423a", "#27324f", "#2c9aa0", "#f6efe2", "#58a85a"][(i + j * 2) % 5]! });
      // (Half out of its sleeve, one in three.)
      const out_ = (i + j) % 3 === 0 ? 0.55 : 0;
      disc(0.82, 16, 0.39, my + out_ * 0.3, mz - out_, "#1b1b22");
      disc(0.24, 10, 0.4, my + out_ * 0.3, mz - out_, "#f0b84a");
    }
  });
  return out;
}
