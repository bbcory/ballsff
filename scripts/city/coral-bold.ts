/**
 * City · depth one sees from the walking camera, on Coral's two west houses (Jarvis, Dec 30: "bolder where the eye really goes"). Upstairs
 * windows stand in deep frames with a dark reveal and a sill that throws its shade; balconies with plants and washing; a heavy cornice against
 * the sky; in the shop windows shelves, a counter and somebody behind it; nothing on the awnings (further out looks the same head on).
 * All boxes, rods and leaves in the street's own shapes: no new draws, programs or pictures.
 * Feet. The wall is at x = -24, the street toward +x; the shoe store runs z 40 to -18 (roof 34.8), the coral house -18 to -66 (roof 44).
 */
import * as THREE from "three";
import { col } from "@/components/park/courts/kit";

type V3 = [number, number, number];
export interface Bold {
  slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color): void;
  bar(a: V3, b: V3, r: number, c: THREE.Color): void;
  ball(x: number, y: number, z: number, r: number, c: THREE.Color): void;
  /** A bush, waving a little: centre of its foot, height. */
  bush(x: number, y: number, z: number, h: number): void;
  /** A washed thing hung from `top` down `long` feet, `wide` along the street. */
  cloth(x: number, top: number, z: number, wide: number, long: number, c: THREE.Color): void;
}

const W = -24;

export function coralBold(k: Bold): void {
  const { slab, bar, ball, bush, cloth } = k;
  const iron = col("#20242c"), stone = col("#f6efe2"), reveal = col("#33262c");

  /** A window from z0 to z1 (z0 the larger), y0 to y1: the frame stands a foot out, dark inside its head and one jamb, a deep sill, its shade. */
  const window_ = (z0: number, z1: number, y0: number, y1: number, shade: THREE.Color) => {
    slab(W, W + 0.85, y1, y1 + 0.75, z1 - 0.65, z0 + 0.65, stone);
    for (const [a, b] of [[z0, z0 + 0.5], [z1 - 0.5, z1]] as const) slab(W, W + 0.7, y0, y1, a, b, stone);
    slab(W, W + 0.34, y1 - 0.6, y1, z1, z0, reveal);
    slab(W, W + 0.34, y0, y1 - 0.6, z0 - 0.45, z0, reveal);
    slab(W, W + 1.3, y0 - 0.55, y0, z1 - 0.75, z0 + 0.75, stone);
    slab(W, W + 0.07, y0 - 1.35, y0 - 0.55, z1 - 0.5, z0 + 0.3, shade);
  };
  /** A balcony from z0 to z1 at floor y: slab, iron rail, pots with green in them; washing over its rail if `wash`. */
  const balcony = (z0: number, z1: number, y: number, wash: boolean) => {
    const out = 3.9, x = W + out, high = y + 3.5;
    slab(W, x, y - 0.45, y, z1, z0, stone);
    slab(W, x - 0.5, y - 0.95, y - 0.45, z1 + 0.3, z0 - 0.3, col("#a9887a"));
    for (const [a, b] of [[[W, z0], [x, z0]], [[x, z0], [x, z1]], [[x, z1], [W, z1]]] as const) {
      bar([a[0], high, a[1]], [b[0], high, b[1]], 0.14, iron);
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.95));
      for (let i = 0; i <= n; i++) {
        const [px, pz] = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
        bar([px, y, pz], [px, high, pz], 0.065, iron);
      }
    }
    for (const [z, h] of [[z0 - 0.8, 2.6], [z1 + 0.9, 3.4]] as const) {
      slab(x - 1.2, x - 0.25, y, y + 1.1, z - 0.55, z + 0.55, col("#c0603c"));
      bush(x - 0.7, y + 1.0, z, h);
    }
    if (wash) {
      const tones = ["#f6efe2", "#2f9aa8", "#f0b84a"];
      for (let i = 0; i < 3; i++) {
        const w = (z0 - z1 - 2.6) / 3, z = z0 - 1.5 - w * (i + 0.5);
        cloth(x + 0.2, high + 0.1, z, w * 0.82, i === 1 ? 3.8 : 2.9, col(tones[i]!));
      }
    }
  };
  /** A cornice: three steps out and up, with blocks under it, so the roof line stands against the sky. */
  const cornice = (z0: number, z1: number, y: number, c: THREE.Color) => {
    slab(W, W + 0.9, y, y + 0.6, z1, z0, c.clone().multiplyScalar(0.8));
    slab(W, W + 2.0, y + 0.6, y + 1.5, z1 - 0.3, z0 + 0.3, c);
    slab(W, W + 2.7, y + 1.5, y + 2.2, z1 - 0.5, z0 + 0.5, stone);
    for (let z = z0 - 1; z > z1 + 0.5; z -= 2.6) slab(W, W + 1.7, y - 0.55, y + 0.6, z - 0.9, z - 0.15, c);
  };

  // ── the shoe store: its top floor's five windows, two of them with a balcony, the cornice ──
  const brickShade = col("#4a2620");
  for (let i = 0; i < 5; i++) {
    const z = 40 - i * 11.6, [z0, z1] = [z - 11.6 * 0.28, z - 11.6 * 0.72];
    window_(z0, z1, 25.7, 32.0, brickShade);
    if (i === 1 || i === 2) balcony(z0 + 1.6, z1 - 1.6, 25.2, i === 2);
  }
  cornice(40, -18, 33.4, col("#d9cdb8"));

  // ── the coral house: the windows that had only a thin sill, three balconies more, the cornice ──
  const coralShade = col("#8e4438");
  // (Which bays had a balcony already, floor by floor: corner-scene.ts `lives`.)
  const had = [[0], [2], [2]];
  for (let f = 0; f < 3; f++)
    for (let i = 0; i < 4; i++) {
      if (had[f]!.includes(i)) continue;
      const z = -18 - i * 12, [z0, z1, y] = [z - 12 * 0.32, z - 12 * 0.68, 13 + f * 10];
      window_(z0, z1, y + 2.65, y + 7.75, coralShade);
      if ((f === 0 && i === 2) || (f === 1 && i === 0) || (f === 2 && i === 1)) balcony(z0 + 1.7, z1 - 1.7, y + 2.0, f !== 2);
    }
  cornice(-18, -66, 42.4, col("#e9b9a0"));

  // ── inside the shoe store's two windows and DRIP's: shelves that stand off the back, a counter, somebody behind it ──
  const person = (x: number, z: number, shirt: string, skin: string, hair: string) => {
    slab(x - 0.55, x + 0.55, 3.2, 5.9, z - 0.95, z + 0.95, col(shirt));
    for (const s of [-1.2, 1.2]) slab(x - 0.3, x + 0.3, 3.3, 5.6, z + s - 0.28, z + s + 0.28, col(shirt));
    ball(x, 6.75, z, 0.78, col(skin));
    ball(x - 0.15, 7.15, z, 0.74, col(hair));
  };
  const counter = (x0: number, x1: number, z0: number, z1: number) => {
    slab(x0, x1, 1.6, 3.5, z1, z0, col("#7a4a30"));
    slab(x0 - 0.1, x1 + 0.2, 3.5, 3.85, z1 - 0.15, z0 + 0.15, col("#e9c88a"));
    slab(x1 - 0.5, x1 - 0.1, 3.85, 4.7, z0 - 1.6, z0 - 0.5, col("#2b2f36"));
  };
  // (The shoe windows are 2.2 deep: z 20.4 to 5.9 and -1.9 to -16.5, y 1.6 to 8.9.)
  for (const [z0, z1] of [[20.2, 6.1], [-2.1, -16.3]] as const) {
    for (const y of [5.3, 7.3]) {
      slab(W - 2.15, W - 1.45, y - 0.18, y, z1, z0, col("#c99a5c"));
      const n = Math.floor((z0 - z1) / 1.9);
      for (let i = 0; i < n; i++) slab(W - 2.1, W - 1.55, y, y + 0.55 + (i % 3) * 0.12, z0 - 0.4 - i * 1.9 - 1.1, z0 - 0.4 - i * 1.9, col(["#e8735a", "#f6efe2", "#2f9aa8", "#f0b84a", "#3b5a9a"][i % 5]!));
    }
  }
  counter(W - 1.25, W - 0.15, 19.6, 13.6);
  person(W - 1.7, 16.2, "#2f9aa8", "#8d5524", "#1d1614");
  counter(W - 1.25, W - 0.15, -2.4, -8.6);
  person(W - 1.7, -4.6, "#e8735a", "#d9a273", "#3a2418");
  // (DRIP's window is 3.4 deep: z -27.3 to -36.6, y 1.75 to 9.)
  counter(W - 1.9, W - 0.6, -31.8, -36.2);
  person(W - 2.6, -34, "#f6efe2", "#6b3f22", "#141010");
}
