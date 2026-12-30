/**
 * City · what stands in DRIP SHOP's and FRESH CUTS' windows, so that neither is a painting: things at three depths in front of the painted
 * back wall (corner-shops.ts), laid where the paint has them so that they cover their own pictures. Feet; `X` is the wall's face.
 */
import * as THREE from "three";
import { rounded } from "./surface";
import { TRY } from "./try";

export interface Piece {
  /** Brighter than its paint after dark: how many times. */
  lit?: number;
  /** Let what is under it show: 1 hides it all. */
  a?: number;
  /** Its light by day, when it does not face the street as the windows do. */
  k?: number;
  g: THREE.BufferGeometry;
  color: string;
  /** It shines after dark. */
  lamp?: boolean;
}

const NAVY = "#27324f", CORAL = "#e8735a", SUN = "#f0b84a", WHITE = "#f4f4f0", DROP = "#2aa7d8", TEAL = "#1f8f95", INK = "#20242c", WOOD = "#a5744c", GOLD = "#e9b84a";

export function windowThings(X: number): Piece[] {
  const out: Piece[] = [];
  const put = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number, o: { tilt?: number; lamp?: boolean } = {}) => {
    if (o.tilt) g.rotateX(o.tilt);
    g.translate(X + x, y, z);
    out.push({ g, color, ...(o.lamp ? { lamp: true } : {}) });
  };
  const box = (color: string, x: number, y: number, z: number, deep: number, tall: number, wide: number, r = 0.06, tilt = 0) => put(rounded(deep, tall, wide, r, 1), color, x, y, z, { tilt });
  const cyl = (color: string, x: number, y: number, z: number, top: number, low: number, tall: number) => put(new THREE.CylinderGeometry(top, low, tall, 12), color, x, y, z);
  const fy = (py: number) => 0.5 + 12.5 * (1 - py / 260);
  /** Somebody at work behind the glass (try=keeper), on the shop's floor at `y`, facing the street. */
  const keeper = (x: number, y: number, z: number, skin: string, hair: string, shirt: string) => {
    if (!TRY.has("keeper")) return;
    for (const s of [-0.27, 0.27]) box(INK, x, y + 1.0, z + s, 0.4, 2.0, 0.4, 0.12);
    box(shirt, x, y + 3.0, z, 0.62, 2.05, 1.22, 0.28);
    for (const s of [-1, 1]) {
      box(shirt, x, y + 3.45, z + s * 0.74, 0.32, 0.85, 0.3, 0.12, -s * 0.18);
      box(skin, x + 0.12, y + 2.62, z + s * 0.84, 0.24, 0.9, 0.22, 0.1, -s * 0.1);
    }
    cyl(skin, x, y + 4.14, z, 0.16, 0.18, 0.3);
    put(new THREE.SphereGeometry(0.46, 14, 10), skin, x, y + 4.68, z);
    put(new THREE.SphereGeometry(0.5, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.42).rotateZ(0.3), hair, x - 0.03, y + 4.72, z);
    for (const s of [-0.15, 0.15]) put(new THREE.SphereGeometry(0.055, 6, 4), INK, x + 0.43, y + 4.72, z + s);
  };

  // ── DRIP SHOP: 3.4 feet deep. At the back the caps on their shelf, in the middle the rail, at the glass the folded things. ──
  const dz = (px: number) => -18 - px / 20;
  box(WOOD, -3.05, fy(186) - 0.09, dz(186 + 93), 0.6, 0.16, 8.9);
  [NAVY, CORAL, WHITE, TEAL, SUN, INK].forEach((k, i) => {
    const z = dz(186 + 24 + i * 28);
    put(new THREE.SphereGeometry(0.46, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), k, -3.02, fy(186), z);
    box(k, -2.6, fy(186) + 0.05, z - 0.12, 0.45, 0.08, 0.6, 0.03);
    put(new THREE.SphereGeometry(0.07, 8, 6), WHITE, -3.02, fy(186) + 0.47, z);
  });
  box("#8aa6b0", -2.35, fy(108), dz(186 + 93), 0.08, 0.1, 9.0, 0.03);
  [CORAL, WHITE, NAVY, SUN, DROP, INK].forEach((k, i) => {
    const z = dz(186 + 22 + i * 29 + 11), turn = (i % 3) - 1;
    const x = -2.3 + turn * 0.12, y = fy(123);
    box("#8aa6b0", x, fy(108) - 0.14, z, 0.05, 0.3, 0.05, 0.02);
    box(k, x, y - 0.12, z, 0.2, 1.12, 0.8, 0.09);
    for (const s of [-1, 1]) box(k, x, y + 0.2, z + s * 0.52, 0.18, 0.62, 0.3, 0.08, -s * 0.55);
    put(new THREE.TorusGeometry(0.17, 0.05, 6, 14, Math.PI).rotateX(Math.PI).rotateY(Math.PI / 2), WHITE, x + 0.1, y + 0.46, z);
  });
  // A low table with two stacks, a pair of shoes on a block, and a cap on a stick.
  const floor = fy(234);
  box(WOOD, -0.95, floor + 0.78, dz(225), 1.1, 0.14, 2.7);
  for (const z of [dz(225) + 1.15, dz(225) - 1.15]) box(INK, -0.95, floor + 0.36, z, 0.9, 0.72, 0.12, 0.03);
  [[dz(211), [CORAL, WHITE, CORAL, NAVY]], [dz(240), [SUN, TEAL, WHITE]]].forEach(([z, stack]) =>
    (stack as string[]).forEach((k, i) => box(k, -0.95 + (i % 2) * 0.05, floor + 0.94 + i * 0.17, (z as number) + (i % 2) * 0.05, 0.85, 0.15, 1.15, 0.06)));
  box(WHITE, -1.2, floor + 0.3, dz(352), 0.9, 0.6, 1.2, 0.08);
  for (const s of [-0.28, 0.3]) {
    box(WHITE, -1.05 + s * 0.4, floor + 0.66, dz(352) + s, 0.95, 0.12, 0.38, 0.05);
    box(CORAL, -1.1 + s * 0.4, floor + 0.84, dz(352) + s, 0.7, 0.28, 0.36, 0.13);
  }
  keeper(-1.6, fy(234), dz(300), "#8a5a3c", "#1c1512", TEAL);
  // Two warm lamps over them.
  for (const z of [dz(232), dz(318)]) {
    cyl(INK, -1.9, fy(82) - 0.3, z, 0.03, 0.03, 0.6);
    cyl(NAVY, -1.9, fy(82) - 0.75, z, 0.16, 0.48, 0.42);
    put(new THREE.SphereGeometry(0.16, 10, 8), "#fff1c4", -1.9, fy(82) - 0.98, z, { lamp: true });
  }

  // ── FRESH CUTS: 5 feet deep. The mirrors in frames that stand out, a shelf with his bottles under them, lamps between. ──
  const bz = (px: number) => -42 - px / 20;
  for (let i = 0; i < 3; i++) {
    const [z, y] = [bz(28 + 18 + i * 96 + 31), fy(84 + 12 + 31)];
    const ring = (w: number, h: number, r: number, path: THREE.Path) => {
      path.moveTo(-w / 2 + r, -h / 2);
      path.lineTo(w / 2 - r, -h / 2);
      path.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
      path.lineTo(w / 2, h / 2 - r);
      path.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
      path.lineTo(-w / 2 + r, h / 2);
      path.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
      path.lineTo(-w / 2, -h / 2 + r);
      path.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
      return path;
    };
    const shape = ring(3.62, 3.48, 1.5, new THREE.Shape()) as THREE.Shape;
    shape.holes.push(ring(3.04, 2.92, 1.22, new THREE.Path()));
    put(new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 1, curveSegments: 6 }).rotateY(Math.PI / 2), GOLD, -4.86, y, z);
  }
  box("#eee7da", -4.55, fy(158), bz(28 + 145), 0.8, 0.18, 14.0);
  [[52, "#d98b2b", 0.7], [62, TEAL, 0.5], [128, DROP, 0.75], [136, CORAL, 0.45], [150, WHITE, 0.55], [224, NAVY, 0.6], [236, "#3f8a4a", 0.8], [296, CORAL, 0.55]].forEach(([px, k, tall]) => {
    const [z, t] = [bz(px as number), tall as number];
    cyl(k as string, -4.45, fy(158) + 0.09 + t / 2, z, 0.16, 0.17, t);
    cyl(INK, -4.45, fy(158) + 0.09 + t + 0.09, z, 0.07, 0.09, 0.18);
  });
  keeper(-2.4, fy(234), bz(28 + 146), "#c98a63", "#4a3020", WHITE);
  for (const px of [28 + 98, 28 + 194]) {
    cyl(INK, -3.4, fy(84) - 0.25, bz(px), 0.03, 0.03, 0.5);
    cyl(NAVY, -3.4, fy(84) - 0.68, bz(px), 0.18, 0.55, 0.45);
    put(new THREE.SphereGeometry(0.18, 10, 8), "#fff1c4", -3.4, fy(84) - 0.92, bz(px), { lamp: true });
  }
  return out;
}
