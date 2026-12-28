/**
 * City · what one sees with one's back to the sea: the town goes on. Three rows of houses behind the end of Coral Street, a church, a crane, a water tower, green hills. It is a
 * background and must stay one: every row is paler than the one before it, windows are only a shade darker than their wall, no pattern goes on for long; after dark all of
 * it is navy with a few warm windows. The colors are given as they are seen (no sun on them), so nothing back there can become the brightest thing. In the street's own draw.
 */
import * as THREE from "three";
import { at, col, roll, type dots } from "@/components/park/courts/kit";
import type { Twin } from "./corner-kit";

export interface BehindKit {
  night: boolean;
  T: Twin;
  halos: Parameters<typeof dots>[0];
}
/** Where the first row stands (z, feet): well behind the end of the street. */
export const BEHIND_FROM = 150;
const [AIR, DARK] = [new THREE.Color(0.52, 0.66, 0.82), new THREE.Color(0.012, 0.02, 0.05)];

export function behind(k: BehindKit): void {
  // (Dice of its own: nobody else's street changes by it.)
  const rnd = roll(7719), pickOf = <A>(a: readonly A[]): A => a[Math.floor(rnd() * a.length)]!;
  /** A color as it is seen through so much air by day, and what is left of it at night. */
  const seen = (c: THREE.Color, air: number, shade = 1) => ({ dayGlow: c.clone().multiplyScalar(0.72 * shade).lerp(AIR, air), glow: c.clone().multiplyScalar(0.05 * shade).lerp(DARK, 0.45 + air * 0.5) });
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, air: number, shade = 1) => k.T.add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), c, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), seen(c, air, shade));
  /** A flat piece on a front that looks toward the street (toward -z). */
  const flat = (x0: number, x1: number, y0: number, y1: number, z: number, c: THREE.Color, how: { dayGlow: THREE.Color; glow: THREE.Color }) => k.T.add(new THREE.PlaneGeometry(x1 - x0, y1 - y0).rotateY(Math.PI), c, at((x0 + x1) / 2, (y0 + y1) / 2, z), how);
  const WALLS = ["#e8c9ac", "#d9b7a6", "#e9ddc6", "#b9c6c4", "#d3a28c", "#c8cfd6", "#e2d2a8", "#a9bcc6"].map((c) => col(c)), ROOFS = ["#b9826a", "#8d8f96", "#a3745e", "#7f98a0"].map((c) => col(c)), WARM = new THREE.Color(1.15, 0.7, 0.3);
  const front = (x0: number, x1: number, h: number, z: number, c: THREE.Color, air: number, how: number) => {
    const pane = seen(c, air + 0.06, 0.72), w = x1 - x0;
    // (One in five has a light on, some hardly.)
    const lit = () => (rnd() < 0.2 ? { dayGlow: pane.dayGlow, glow: WARM.clone().multiplyScalar(0.12 + 0.36 * rnd() ** 2) } : pane);
    if (how === 0) for (let y = 7; y < h - 6; y += 10) for (let n = Math.max(3, Math.round(w / 9)), i = 0; i < n; i++) flat(x0 + (w * (i + 0.3)) / n, x0 + (w * (i + 0.7)) / n, y, y + 5.4, z, c, lit());
    // (Tall ones, two or three to a house. Long bands. A bare wall with one row under the roof.)
    else if (how === 1) for (let n = Math.max(3, Math.round(w / 11)), i = 0; i < n; i++) flat(x0 + (w * (i + 0.34)) / n, x0 + (w * (i + 0.66)) / n, 8, h - 5, z, c, pane);
    else if (how === 2) for (let y = 10; y < h - 8; y += 11) flat(x0 + w * 0.08, x1 - w * 0.08, y, y + 4, z, c, pane);
    else for (let n = Math.max(3, Math.round(w / 10)), i = 0; i < n; i++) flat(x0 + (w * (i + 0.25)) / n, x0 + (w * (i + 0.75)) / n, h - 11, h - 5, z, c, lit());
  };
  for (const [z, x0, x1, wide, low, high, air] of [[BEHIND_FROM, -330, 330, 44, 20, 44, 0.17], [270, -560, 560, 58, 34, 80, 0.4], [430, -860, 860, 84, 50, 124, 0.6]] as const)
    for (let x = x0 + rnd() * 20, i = 0, last = -1; x < x1; i++) {
      const w = wide * (0.55 + rnd() * 0.8), h = low + (high - low) * rnd() ** 1.3, deep = w * 0.7, c = pickOf(WALLS);
      let how = Math.floor(rnd() * 4);
      if (how === last) how = (how + 1) % 4;
      last = how;
      box(x, x + w, 0, h, z, z + deep, c, air);
      front(x, x + w, h, z - 0.4, c, air, how);
      const r = pickOf(ROOFS);
      if (rnd() < 0.4) {
        // (A pitched roof, its ridge along the street.)
        const g = new THREE.CylinderGeometry(0.01, 1, 1, 4, 1).rotateY(Math.PI / 4).scale((w + 4) / Math.SQRT2, 6 + w * 0.16, (deep + 4) / Math.SQRT2);
        k.T.add(g, r, at(x + w / 2, h + (6 + w * 0.16) / 2, z + deep / 2), seen(r, air));
      } else {
        box(x - 1, x + w + 1, h, h + 2.2, z - 1, z + deep, r, air);
        if (rnd() < 0.5) box(x + w * 0.55, x + w * 0.75, h + 2.2, h + 9, z + 6, z + 13, c, air, 0.85);
      }
      x += w + (rnd() < 0.35 ? 5 + 16 * rnd() : 0);
    }
  // Hedges and a few round trees at the foot of the first row: the ground does not end in a line.
  box(-900, 900, -1.2, -0.15, 60, 1250, col("#7f9a80"), 0.2);
  box(-420, 420, 0, 6.5, BEHIND_FROM - 9, BEHIND_FROM - 5, col("#5d8a68"), 0.12);
  for (let x = -300, i = 0; x < 300; x += 38 + 22 * rnd(), i++) {
    const [r, c] = [6 + 4 * rnd(), col(i % 2 ? "#5f9070" : "#4f8064")];
    k.T.add(new THREE.IcosahedronGeometry(1, 1), c, new THREE.Matrix4().compose(new THREE.Vector3(x, r * 1.5, BEHIND_FROM - 8), new THREE.Quaternion(), new THREE.Vector3(r, r * 1.1, r * 0.8)), seen(c, 0.14));
  }
  // A church over the roofs, left of the street's middle; a crane where they are still building.
  {
    const [x, z, c, r] = [-96, 330, col("#efe3cf"), col("#7f98a0")], air = 0.5;
    box(x - 11, x + 11, 0, 104, z, z + 22, c, air);
    flat(x - 3, x + 3, 74, 92, z - 0.4, c, seen(c, air + 0.06, 0.66));
    k.T.add(new THREE.ConeGeometry(16.5, 46, 4).rotateY(Math.PI / 4), r, at(x, 127, z + 11), seen(r, air));
    const [cx, cz, y, steel] = [232, 400, 148, col("#e0b070")];
    box(cx - 2, cx + 2, 0, y + 14, cz, cz + 4, steel, 0.56);
    box(cx - 34, cx + 92, y, y + 3, cz, cz + 3, steel, 0.56);
    box(cx - 34, cx - 24, y - 9, y, cz, cz + 4, col("#8d8f96"), 0.56);
    box(cx + 69.6, cx + 70.4, y - 44, y, cz + 1, cz + 1.8, col("#8d8f96"), 0.56);
    if (k.night) k.halos.push({ at: [cx, y + 17, cz], size: 8, kind: 2, c: new THREE.Color(0.9, 0.12, 0.08) });
  }
  const hill = (x: number, z: number, w: number, h: number, c: string) => k.T.add(new THREE.IcosahedronGeometry(1, 3), col(c), new THREE.Matrix4().compose(new THREE.Vector3(x, -10, z), new THREE.Quaternion(), new THREE.Vector3(w, h, w * 0.4)), seen(col(c), 0.72));
  hill(-700, 1300, 900, 250, "#3f7358");
  hill(420, 1450, 1100, 320, "#3a6a5a");
  hill(1500, 1200, 800, 210, "#467a58");
  hill(-1800, 1350, 900, 240, "#3a6a50");
  // The water tower, the thing one finds one's way by from this side.
  const [tx, tz, ty, air] = [150, 640, 150, 0.56];
  for (const [dx, dz] of [[-9, -9], [9, -9], [-9, 9], [9, 9]] as const) box(tx + dx - 1, tx + dx + 1, 0, ty, tz + dz - 1, tz + dz + 1, col("#8f959c"), air);
  const [tank, band, lid] = [col("#d98a74"), col("#efe3cf"), col("#7f98a0")];
  k.T.add(new THREE.CylinderGeometry(17, 17, 26, 16), tank, at(tx, ty + 13, tz), seen(tank, air));
  k.T.add(new THREE.CylinderGeometry(17.2, 17.2, 7, 16), band, at(tx, ty + 13, tz), seen(band, air));
  k.T.add(new THREE.ConeGeometry(19, 11, 16), lid, at(tx, ty + 31.5, tz), seen(lid, air));
  if (k.night) k.halos.push({ at: [tx, ty + 40, tz], size: 9, kind: 2, c: new THREE.Color(0.9, 0.12, 0.08) });
}
