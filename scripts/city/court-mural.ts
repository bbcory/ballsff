/**
 * City · BAY BALL on real bricks: the paint of the wall behind the court (the same picture as corner-paint.ts's mural), laid thin over the
 * kit's brick so that every joint shows through it. The wall faces the court from x = 84: your left is the smaller z. Feet.
 */
import * as THREE from "three";
import type { Piece } from "./corner-windows";

export const COURT_X = 83.94;
/** Where the two words stand: the middle of each (z, y), and its letters' height in feet. */
export const COURT_WORDS = [["BAY", -18, 21.6, "#f6efe2"], ["BALL", -18, 11.4, "#f0b84a"]] as const;

export function courtMural(): Piece[] {
  const out: Piece[] = [];
  const [z, y] = [-44.4, 0.6];
  const bands = ["#27324f", "#3f6f9a", "#1f8f95", "#2c9aa0", "#f0b84a", "#e58a6e", "#f6efe2"];
  bands.forEach((color, i) => {
    const far = 30 * (0.92 - i * 0.13);
    const near = i === bands.length - 1 ? 0 : 30 * (0.92 - (i + 1) * 0.13);
    // (Half a ring, its foot on the court: turned to face it.)
    const g = near ? new THREE.RingGeometry(near, far, 32, 1, 0, Math.PI) : new THREE.CircleGeometry(far, 24, 0, Math.PI);
    out.push({ g: g.rotateY(-Math.PI / 2).translate(COURT_X - 0.03, y, z), color, a: 0.66, k: 0.95 });
  });
  // (Soft rings alone read as a wall not yet painted: each gets a dark edge, and the sun in the middle its rays.)
  const lay = (g: THREE.BufferGeometry, color: string) => out.push({ g: g.rotateY(-Math.PI / 2).translate(COURT_X - 0.05, y, z), color, a: 0.8, k: 0.95 });
  for (let i = 0; i <= bands.length - 1; i++) {
    const r = 30 * (0.92 - i * 0.13);
    lay(new THREE.RingGeometry(r - 0.2, r + 0.2, 32, 1, 0, Math.PI), "#141826");
  }
  for (let i = 1; i < 12; i++) {
    const [from, to] = [4.9, i % 2 ? 7.5 : 6.3];
    lay(new THREE.PlaneGeometry(to - from, 0.55).translate((from + to) / 2, 0, 0).rotateZ((i * Math.PI) / 12), "#f6efe2");
  }
  return out;
}
