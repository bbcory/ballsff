/**
 * City · the cream block across Gull Lane, close up and from far: window jambs that stand out, two drainpipes, the streaks
 * under its sills, two windows standing open, and the record shop beyond PACK DAY. The wall from z -155 on is the career's: empty.
 */
import * as THREE from "three";
import { col } from "@/components/park/courts/kit";
import { SIGN, TEXT, rr, text } from "./corner-paint";

type V3 = [number, number, number];
type Col = THREE.Color;
export function creamFront(o: {
  group: THREE.Group;
  night: boolean;
  slab: (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Col, more?: { glow?: Col; dayGlow?: Col }) => unknown;
  ledge: (a: V3, b: V3, y0: number, y1: number, o0: number, o1: number, c: Col, more?: { glow?: Col; dayGlow?: Col }) => unknown;
  /** A cloth that stirs: its four corners, bottom left first, and its colour. */
  cloth: (a: V3, b: V3, c: V3, d: V3, tint: Col) => void;
}) {
  const { slab, ledge, cloth } = o;
  const [stone, streak, dark, pipe] = [col("#e6dccb"), col("#c9bda3"), col("#35323c"), col("#5d6b70")];
  const walls: [V3, V3, number, V3][] = [[[-24, 0, -100], [-24, 0, -190], 8, [1, 0, 0]], [[-64, 0, -100], [-24, 0, -100], 3, [0, 0, 1]]];
  walls.forEach(([a, b, n, out], w) => {
    const at = (k: number, y: number, off = 0): V3 => [a[0] + (b[0] - a[0]) * k + out[0] * off, y, a[2] + (b[2] - a[2]) * k + out[2] * off];
    const strip = (k0: number, k1: number, y0: number, y1: number, o1: number, c: Col, more = {}) => ledge(at(k0, 0), at(k1, 0), y0, y1, 0, o1, c, more);
    for (let f = 0; f < 2; f++)
      for (let i = 0; i < n; i++) {
        const y = 12 + f * 10;
        for (const u of [0.29, 0.68]) strip((i + u) / n, (i + u + 0.03) / n, y + 2.3, y + 7.9, 0.45, stone);
        // Rain has run off the ends of the sill, never twice the same length.
        [0.31, 0.66].forEach((u, j) => strip((i + u) / n, (i + u + 0.014) / n, y + 1.95 - (0.7 + ((i * 7 + f * 3 + j * 5) % 5) * 0.42), y + 1.95, 0.03, streak));
        if (!((w === 1 && f === 0 && i === 2) || (w === 0 && f === 1 && i === 1))) continue;
        // Open: the room behind (lamp lit after dark), the two leaves swung out, a curtain blown over the sill.
        strip((i + 0.33) / n, (i + 0.67) / n, y + 2.4, y + 7.8, 0.08, dark, { glow: new THREE.Color(1.5, 1.0, 0.55), dayGlow: dark });
        for (const u of [0.33, 0.67]) {
          const p = at((i + u) / n, 0, 0.1);
          const q = at((i + u) / n, 0, 1.5);
          slab(Math.min(p[0], q[0]) - 0.06, Math.max(p[0], q[0]) + 0.06, y + 2.4, y + 7.8, Math.min(p[2], q[2]) - 0.06, Math.max(p[2], q[2]) + 0.06, col("#3d7f86"));
        }
        const tint = col(w ? "#f0b84a" : "#f6efe2");
        cloth(at((i + 0.34) / n, y + 2.1, 0.75), at((i + 0.48) / n, y + 2.5, 0.35), at((i + 0.45) / n, y + 7.7, 0.14), at((i + 0.34) / n, y + 7.7, 0.14), tint);
        cloth(at((i + 0.55) / n, y + 3.0, 0.3), at((i + 0.66) / n, y + 2.6, 0.5), at((i + 0.66) / n, y + 7.7, 0.14), at((i + 0.55) / n, y + 7.7, 0.14), tint);
      }
    // A drainpipe from the roof to the pavement, its collars on the wall.
    for (const k of w ? [0.035] : [0.25, 0.752]) {
      strip(k - 0.0035 * (w ? 2.2 : 1), k + 0.0035 * (w ? 2.2 : 1), 0.5, 31.6, 0.75, pipe);
      for (const y of [3, 9.5, 16, 22.5, 29]) strip(k - 0.006 * (w ? 2.2 : 1), k + 0.006 * (w ? 2.2 : 1), y, y + 0.3, 0.85, dark);
    }
  });

  // The record shop, between PACK DAY and the empty wall.
  const cv = document.createElement("canvas");
  [cv.width, cv.height] = [512, 288];
  const c = cv.getContext("2d")!;
  c.fillStyle = "#1f4f57";
  c.fillRect(0, 0, 512, 288);
  text(c, "RECORDS", 282, 40, SIGN(46), "#f6efe2", "center", 360);
  // (A disc beside the word.)
  for (const [r, ink] of [[28, "#14141a"], [11, "#f0b84a"], [3, "#14141a"]] as const) {
    c.fillStyle = ink;
    c.beginPath();
    c.arc(132, 40, r, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = "#f0b84a";
  rr(c, 16, 76, 344, 200, 10);
  c.fill();
  for (const [row, y] of [112, 196].entries()) {
    for (let i = 0; i < 4; i++) {
      c.fillStyle = ["#c8423a", "#27324f", "#2c9aa0", "#f6efe2", "#58a85a"][(i + row * 2) % 5]!;
      c.fillRect(32 + i * 80, y - 24, 70, 70);
      c.fillStyle = "#1b1b22";
      c.beginPath();
      c.arc(32 + i * 80 + 35, y + 11, 24, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#f0b84a";
      c.beginPath();
      c.arc(32 + i * 80 + 35, y + 11, 7, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = "#8a5a3a";
    c.fillRect(24, y + 48, 328, 8);
  }
  c.fillStyle = "#cfeef7";
  c.fillRect(384, 76, 108, 212);
  c.fillStyle = "#27324f";
  c.fillRect(396, 150, 8, 70);
  text(c, "OPEN", 446, 120, TEXT(26), "#1f4f57", "center", 90);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(17, 9.6), new THREE.MeshBasicMaterial({ map, color: o.night ? 0xcfc4b4 : 0xc9c6c0, toneMapped: false }));
  front.rotation.y = Math.PI / 2;
  front.position.set(-23.86, 5.3, -145.5);
  o.group.add(front);
  slab(-23.95, -23.6, 10.1, 10.5, -154.3, -136.7, stone);
  for (const z of [-154.1, -136.9]) slab(-23.95, -23.6, 0.5, 10.1, z - 0.25, z + 0.25, stone);
}
