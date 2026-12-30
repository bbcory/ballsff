/**
 * City · depth one sees from the walking camera, on Coral's two west houses (Jarvis, Dec 30: "bolder where the eye really goes"). Upstairs
 * windows stand in deep frames with a dark reveal and a sill that throws its shade; balconies with plants and washing; a heavy cornice against
 * the sky; in the shop windows shelves, a counter and somebody behind it; nothing on the awnings (further out looks the same head on).
 * All boxes, rods and leaves in the street's own shapes: no new draws, programs or pictures.
 * Feet. The wall is at x = -24, the street toward +x; the shoe store runs z 40 to -18 (roof 34.8), the coral house -18 to -66 (roof 44).
 */
import * as THREE from "three";
import { col } from "@/components/park/courts/kit";
import { litPane, type Lit } from "./lit-pane";

type V3 = [number, number, number];
export interface Bold {
  night: boolean;
  slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, glow?: THREE.Color): void;
  bar(a: V3, b: V3, r: number, c: THREE.Color): void;
  ball(x: number, y: number, z: number, r: number, c: THREE.Color): void;
  /** A bush, waving a little: centre of its foot, height. */
  bush(x: number, y: number, z: number, h: number): void;
  /** A washed thing hung from `top` down `long` feet, `wide` along the street. */
  cloth(x: number, top: number, z: number, wide: number, long: number, c: THREE.Color): void;
}

const W = -24;

export function coralBold(k: Bold): void {
  const { slab, bar, ball, bush, cloth, night } = k;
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
  const lit = (z0: number, z1: number, y0: number, y1: number, how: Lit) => {
    if (night) litPane(k, z0, z1, y0, y1, how);
  };

  /** A balcony from z0 to z1 at floor y: slab, iron rail, and on each something of its own, so no two are alike. */
  const balcony = (z0: number, z1: number, y: number, kind: "wash" | "chairs" | "flowers" | "rug" | "leaner") => {
    const out = 3.9, x = W + out, high = y + 3.5, mid = (z0 + z1) / 2, wide = z0 - z1;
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
    const pot = (z: number, h: number, c = "#c0603c") => {
      slab(x - 1.2, x - 0.25, y, y + 1.1, z - 0.55, z + 0.55, col(c));
      bush(x - 0.7, y + 1.0, z, h);
    };
    if (kind === "wash") {
      const tones = ["#f6efe2", "#2f9aa8", "#f0b84a"];
      for (let i = 0; i < 3; i++) {
        const w = (wide - 0.6) / 3, z = z0 - 0.5 - w * (i + 0.5);
        cloth(x + 0.2, high + 0.1, z, w * 0.82, i === 1 ? 3.8 : 2.9, col(tones[i]!));
      }
    } else if (kind === "chairs") {
      for (const [z, c, back] of [[z0 - 1.2, "#e8c22e", 0.55], [z1 + 1.2, "#c8323a", -0.55]] as const) {
        slab(x - 1.6, x - 0.3, y + 1.9, y + 2.3, z - 0.65, z + 0.65, col(c));
        slab(x - 1.6, x - 0.3, y + 2.3, y + 5.0, z + back - 0.15, z + back + 0.15, col(c));
        for (const dx of [-1.5, -0.4]) bar([x + dx, y, z], [x + dx, y + 1.9, z], 0.1, iron);
      }
      bar([x - 0.9, y, mid], [x - 0.9, y + 3.1, mid], 0.14, iron);
      slab(x - 1.6, x - 0.2, y + 3.1, y + 3.35, mid - 0.7, mid + 0.7, col("#f6efe2"));
      ball(x - 0.9, y + 3.75, mid, 0.34, col("#2f9aa8"));
    } else if (kind === "flowers") {
      // (A long box along the top of the rail, hanging green, full of bloom; two tubs behind.)
      slab(x - 0.1, x + 0.6, high - 0.2, high + 0.55, z1 + 0.3, z0 - 0.3, col("#3f6f9a"));
      const bloom = ["#e8425a", "#ffd23a", "#f47ab0", "#ffffff"];
      for (let i = 0, z = z0 - 0.7; z > z1 + 0.5; z -= 0.62, i++) ball(x + 0.3, high + 0.85 + (i % 2) * 0.28, z, 0.42, col(bloom[(i * 3) % 4]!));
      bush(x + 0.45, high - 1.5, mid + wide * 0.22, 1.8);
      pot(z0 - 0.8, 3.0, "#3f6f9a");
      pot(z1 + 0.9, 2.2, "#3f6f9a");
    } else if (kind === "rug") {
      const tones = ["#8a2f6a", "#f0b84a", "#8a2f6a", "#f6efe2", "#8a2f6a"];
      for (let i = 0; i < 5; i++) cloth(x + 0.22, high + 0.15, mid + wide * 0.34 - (i * wide * 0.68) / 4, wide * 0.17, 3.7, col(tones[i]!));
      pot(z1 + 0.7, 2.4, "#4a7a5a");
    } else {
      // (Somebody with their elbows on the rail, looking down into the street.)
      const shirt = col("#e8d23a"), skin = col("#8d5524");
      slab(x - 0.95, x + 0.05, y + 1.9, y + 4.4, mid - 0.9, mid + 0.9, shirt);
      slab(x - 1.0, x - 0.2, y, y + 1.9, mid - 0.7, mid + 0.7, col("#2b3a5a"));
      for (const s of [-1.05, 1.05]) bar([x - 0.45, y + 4.1, mid + s * 0.9], [x + 0.3, high + 0.2, mid + s * 0.45], 0.24, skin);
      ball(x + 0.1, y + 5.2, mid, 0.82, skin);
      ball(x - 0.1, y + 5.65, mid, 0.8, col("#1d1614"));
      pot(z0 - 0.7, 2.0);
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
    lit(z0, z1, 25.7, 32.0, (["warm", "rose", "warm", "set", "who"] as const)[i]!);
    if (i === 1 || i === 2) balcony(z0 + 1.6, z1 - 1.6, 25.2, i === 1 ? "leaner" : "rug");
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
      // (Two or three with a shape or a set behind the curtain; one or two dark.)
      const how = (["warm", "who", "dark", "rose", "set", "warm", "warm", "dark", "who", "rose", "warm", "warm"] as const)[f * 4 + i]!;
      if (how !== "dark") lit(z0, z1, y + 2.65, y + 7.75, how);
      const kind = f === 0 && i === 2 ? "flowers" : f === 1 && i === 0 ? "chairs" : f === 2 && i === 1 ? "wash" : null;
      if (kind) balcony(z0 + 1.7, z1 - 1.7, y + 2.0, kind);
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
