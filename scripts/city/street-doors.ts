/**
 * City · doors with something behind them on Hoops Street and Gym Street, by FRESH CUTS' measure: a surround that stands out of the wall,
 * step, a sign that says what goes on inside, a board sticking out over the pavement, a lamp, a warm window after dark and something left
 * outside. The pictures go into the streets' own sheet (no new draws); the shapes join the street's own. Feet; names are the town's own.
 */
import type * as THREE from "three";
import { col } from "@/components/park/courts/kit";
import type { Atlas, Faces, UV, V3 } from "./corner-kit";
import { HAND, rr, SIGN, text, type walls, worn } from "./corner-paint";
import { glassed } from "./window-glass";
import { c3, sub } from "./street-kit";

/** What a door is built with: any street's own kit. `G` draws from the sheet the pictures are in. */
export interface Kit {
  G: Faces;
  F: Faces;
  L: ReturnType<typeof walls>;
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color): void;
  slab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color): void;
  tube(x: number, z: number, y0: number, y1: number, r0: number, r1: number, c: THREE.Color): void;
  bar(a: V3, b: V3, r: number, c: THREE.Color): void;
  ball(x: number, y: number, z: number, r: number, c: THREE.Color, more?: { glow?: THREE.Color; dayGlow?: THREE.Color }, fine?: number): void;
  halos: { at: V3; size: number; kind: number; c: THREE.Color }[];
}
interface Shop {
  name: string;
  says: string;
  wall: string;
  wood: string;
  ink: string;
  /** What is seen in the window. */
  in: "shoes" | "jars" | "nets" | "film" | "wash" | "cups" | "bikes" | "radio";
  /** Serves over a lit counter, where the others have a door. */
  counter?: boolean;
  /** Why the shutter is down, in two short lines: no two shops give the same. */
  away?: [string, string];
}
const SHOPS = {
  soles: { name: "SOLE DOCTOR", says: "torn? bring it in", wall: "#c9785c", wood: "#1f6f74", ink: "#f6efe2", in: "shoes", away: ["GONE FOR", "LACES"] },
  joy: { name: "MAMA JOY'S", says: "ice · fruit · cold water", wall: "#e9b44a", wood: "#8a3b2f", ink: "#fff6e2", in: "jars", counter: true },
  nets: { name: "NETS & RIMS", says: "mended while you play", wall: "#8fb7ae", wood: "#27324f", ink: "#f6efe2", in: "nets", away: ["AT THE", "COURT"] },
  film: { name: "THE FILM ROOM", says: "tuesdays at eight", wall: "#a5533c", wood: "#2b2f36", ink: "#ffd9a0", in: "film", away: ["TUESDAY", "AT 8"] },
  wash: { name: "NIGHT WASH", says: "uniforms by morning", wall: "#d8d2c4", wood: "#2f7f6a", ink: "#f6efe2", in: "wash", away: ["SPIN", "CYCLE"] },
  cafe: { name: "SIXTH MAN", says: "coffee for who waits", wall: "#f1e2c2", wood: "#b23a48", ink: "#fff6e2", in: "cups", counter: true },
  wheels: { name: "SPOKES", says: "bikes lent, bring it back", wall: "#e58a6e", wood: "#3b5a7a", ink: "#f6efe2", in: "bikes", away: ["TEST", "RIDE"] },
  radio: { name: "RADIO 88", says: "the whole street's scores", wall: "#8a6a86", wood: "#3b2a22", ink: "#ffe7b0", in: "radio", away: ["ON", "AIR"] },
  cleats: { name: "CLEAT WORKS", says: "mud is extra", wall: "#8fae7a", wood: "#2d4a34", ink: "#f6efe2", in: "shoes", away: ["OFF TO", "PRACTICE"] },
} satisfies Record<string, Shop>;
export type ShopKey = keyof typeof SHOPS;
const KEYS = Object.keys(SHOPS) as ShopKey[];

// ── the pictures ────────────────────────────────────────────────────────────────────────────────────────────────────
type C2 = CanvasRenderingContext2D;
const [PW, PH] = [200, 220];
function wares(c: C2, what: Shop["in"], x: number, y: number, w: number, h: number) {
  const tones = ["#e8735a", "#1f8f95", "#f4f4f0", "#f0b84a", "#27324f"];
  const dot = (px: number, py: number, r: number, ink: string) => ((c.fillStyle = ink), c.beginPath(), c.arc(px, py, r, 0, 7), c.fill());
  const bar = (px: number, py: number, bw: number, bh: number, ink: string) => ((c.fillStyle = ink), c.fillRect(px, py, bw, bh));
  if (what === "shoes")
    for (let r = 0; r < 3; r++) {
      bar(x, y + 24 + r * 30, w, 3, "#5a3a2a");
      for (let i = 0; i < 3; i++) (bar(x + 6 + i * 26, y + 16 + r * 30, 18, 8, tones[(i + r) % 5]!), bar(x + 6 + i * 26, y + 10 + r * 30, 9, 8, tones[(i + r) % 5]!));
    }
  else if (what === "jars")
    for (let r = 0; r < 2; r++) {
      bar(x, y + 40 + r * 40, w, 4, "#5a3a2a");
      for (let i = 0; i < 4; i++) (bar(x + 6 + i * 20, y + 18 + r * 40, 14, 22, "rgba(255,255,255,0.45)"), bar(x + 8 + i * 20, y + 26 + r * 40, 10, 13, tones[(i + r * 2) % 4]!));
    }
  else if (what === "nets")
    for (let i = 0; i < 3; i++) {
      const cx = x + 16 + i * 28;
      bar(cx - 11, y + 24, 22, 3, "#e8532a");
      c.strokeStyle = "#f4f4f0";
      c.lineWidth = 1;
      for (let k = -2; k <= 2; k++) (c.beginPath(), c.moveTo(cx + k * 5, y + 27), c.lineTo(cx + k * 2.5, y + 58), c.stroke());
      for (let k = 1; k < 4; k++) (c.beginPath(), c.moveTo(cx - 11 + k * 1.6, y + 27 + k * 8), c.lineTo(cx + 11 - k * 1.6, y + 27 + k * 8), c.stroke());
    }
  else if (what === "film") {
    bar(x + 8, y + 8, w - 16, 46, "#dfeef8");
    for (let i = 0; i < 5; i++) dot(x + 18 + i * 13, y + 24 + (i % 2) * 14, 3, i % 2 ? "#27324f" : "#e8735a");
    for (let i = 0; i < 4; i++) (dot(x + 14 + i * 19, y + 78, 8, "#2a1c16"), bar(x + 4 + i * 19, y + 84, 20, 30, "#3a2a24"));
  } else if (what === "wash") {
    for (let i = 0; i < 2; i++) (bar(x + 4 + i * 42, y + 56, 38, 52, "#f4f4f0"), dot(x + 23 + i * 42, y + 80, 14, "#8b98a0"), dot(x + 23 + i * 42, y + 80, 10, tones[i]!));
    for (let i = 0; i < 4; i++) bar(x + 6 + i * 20, y + 14, 14, 26, tones[i]!);
  } else if (what === "cups") {
    bar(x, y + 66, w, 6, "#5a3a2a");
    for (let i = 0; i < 4; i++) bar(x + 8 + i * 20, y + 54, 11, 12, "#f4f4f0");
    bar(x + 8, y + 16, w - 16, 26, "#2b2f36");
    for (let i = 0; i < 3; i++) bar(x + 16, y + 21 + i * 6, w - 40 - i * 8, 2, "#f6efe2");
  } else if (what === "bikes")
    for (let i = 0; i < 2; i++) {
      const [cx, cy] = [x + 24 + i * 38, y + 40 + i * 40];
      c.strokeStyle = "#2b2f36";
      c.lineWidth = 3;
      for (const dx of [-14, 14]) (c.beginPath(), c.arc(cx + dx, cy, 11, 0, 7), c.stroke());
      c.strokeStyle = tones[i]!;
      (c.beginPath(), c.moveTo(cx - 14, cy), c.lineTo(cx - 2, cy - 14), c.lineTo(cx + 14, cy), c.lineTo(cx, cy), c.closePath(), c.stroke());
    }
  else {
    bar(x + 10, y + 48, w - 20, 40, "#5a3a2a");
    dot(x + 28, y + 68, 12, "#d8c39a");
    dot(x + w - 28, y + 68, 7, "#2b2f36");
    text(c, "ON AIR", x + w / 2, y + 24, SIGN(18), "#c8423a", "center", w - 8);
  }
}
/** Somebody at home behind the glass, head and shoulders over the things on the ledge: in their own colors, or all one grey for the night's glow. */
function keeper(c: C2, x: number, top: number, foot: number, skin: string, hair: string, shirt: string, face: string) {
  const disc = (px: number, py: number, r: number, ink: string) => ((c.fillStyle = ink), c.beginPath(), c.arc(px, py, r, 0, 7), c.fill());
  c.fillStyle = shirt;
  rr(c, x - 20, top + 24, 40, foot - top - 24, 13);
  c.fill();
  c.fillStyle = skin;
  c.fillRect(x - 5, top + 16, 10, 12);
  disc(x, top + 9, 13, hair);
  disc(x, top + 12, 11, skin);
  for (const dx of [-4, 4]) disc(x + dx, top + 11, 1.4, face);
  c.strokeStyle = face;
  c.lineWidth = 1.4;
  c.beginPath();
  c.arc(x, top + 14, 4.5, 0.5, Math.PI - 0.5);
  c.stroke();
}
/** A lamp on its cord from the top of the window, its light round it. */
function hung(c: C2, x: number, y: number) {
  const light = c.createRadialGradient(x, y + 20, 2, x, y + 20, 40);
  light.addColorStop(0, "rgba(255,244,200,0.85)");
  light.addColorStop(1, "rgba(255,244,200,0)");
  c.fillStyle = light;
  c.fillRect(x - 40, y, 80, 62);
  c.fillStyle = "#2b2f36";
  c.fillRect(x - 1, y, 2, 12);
  c.beginPath();
  c.moveTo(x - 5, y + 11);
  c.lineTo(x + 5, y + 11);
  c.lineTo(x + 12, y + 21);
  c.lineTo(x - 12, y + 21);
  c.fill();
  c.fillStyle = "#fff6d0";
  c.fillRect(x - 6, y + 21, 12, 3);
}
/** One front, 10 feet by 11: plaster, the signboard, a door with its glass on the left, the window on the right. */
function front(c: C2, g: C2, s: Shop, seed: number) {
  c.fillStyle = s.wall;
  c.fillRect(0, 0, PW, PH);
  // The signboard.
  c.fillStyle = s.wood;
  c.fillRect(4, 4, PW - 8, 44);
  text(c, s.name, PW / 2, 22, SIGN(27), s.ink, "center", PW - 20);
  text(c, s.says, PW / 2, 40, HAND(14), s.ink, "center", PW - 20);
  g.fillStyle = "#3c3c3c";
  g.fillRect(4, 4, PW - 8, 44);
  text(g, s.name, PW / 2, 22, SIGN(27), "#fff", "center", PW - 20);
  // The door: shut, its roller shutter down and saying so (nothing is behind it, and it must not look as if something were); or, where
  // they serve over a counter, no door at all: the hatch with what they sell, its light off and a card saying when (nothing is sold yet,
  // and a lit one asked to be bought from).
  c.fillStyle = s.wood;
  c.fillRect(12, 60, 64, PH - 60);
  if ((s as Shop).counter) {
    const lit = c.createLinearGradient(0, 66, 0, 150);
    lit.addColorStop(0, "#ffe6ad");
    lit.addColorStop(1, "#e09a55");
    c.fillStyle = lit;
    c.fillRect(16, 66, 56, 84);
    const disc = (px: number, py: number, r: number, ink: string) => ((c.fillStyle = ink), c.beginPath(), c.arc(px, py, r, 0, 7), c.fill());
    /** A slatted crate, its front toward the street. */
    const crate = (x: number, y: number, w: number, h: number) => {
      c.fillStyle = "#8a5a30";
      c.fillRect(x, y, w, h);
      c.fillStyle = "#c98a55";
      for (let k = 2; k < h - 2; k += 5) c.fillRect(x + 1, y + k, w - 2, 3);
    };
    if (s.in === "jars") {
      // Small round fruit heaped in crates, a kind to each, two rows on the counter's shelves and one below it.
      for (const [y, inks] of [[92, ["#e8803a", "#8fb23c"]], [122, ["#c8423a", "#f0c23a"]], [176, ["#f0c23a", "#e8803a"]]] as const)
        inks.forEach((ink, k) => {
          const x = 18 + k * 27;
          for (let n = 0; n < 9; n++) {
            const [px, py] = n < 5 ? [x + 3 + n * 4.7, y] : [x + 5.5 + (n - 5) * 4.7, y - 4.5];
            disc(px, py, 3.1, ink);
            disc(px - 1, py - 1, 1, "rgba(255,255,255,0.65)");
          }
          crate(x, y + 2, 25, 13);
        });
    } else {
      // Cups in rows, and the machine behind the counter.
      for (const y of [88, 108]) {
        c.fillStyle = "#7a4a2c";
        c.fillRect(16, y + 8, 56, 2);
        for (let n = 0; n < 5; n++) (c.fillStyle = n % 2 ? "#f4f4f0" : s.wood), c.fillRect(19 + n * 11, y, 7, 8);
      }
      c.fillStyle = "#9aa4ad";
      rr(c, 24, 122, 40, 28, 4);
      c.fill();
      for (const x of [34, 54]) disc(x, 132, 4, "#2b2f36");
      for (let k = 0; k < 2; k++) crate(19 + k * 28, 172, 24, PH - 176);
    }
    // (Lights off: nothing on the glow sheet, the goods in the dark, and the card.)
    c.fillStyle = "rgba(20,22,30,0.62)";
    c.fillRect(16, 66, 56, 84);
    c.fillStyle = "#f6efe2";
    rr(c, 18, 96, 52, 40, 4);
    c.fill();
    text(c, "BACK", 44, 111, SIGN(17), "#1b2233", "center", 46);
    text(c, "AT 5", 44, 129, SIGN(17), "#1b2233", "center", 46);
  } else {
    for (let y = 66; y < PH - 4; y += 9) {
      c.fillStyle = "#aab2b8";
      c.fillRect(16, y, 56, 7);
      c.fillStyle = "#6d767d";
      c.fillRect(16, y + 7, 56, 2);
    }
    c.fillStyle = "#2b2f36";
    c.fillRect(38, PH - 14, 12, 5);
    c.fillStyle = "#f6efe2";
    rr(c, 18, 104, 52, 40, 4);
    c.fill();
    const [why, more] = (s as Shop).away ?? ["BACK", "SOON"];
    text(c, why, 44, 119, SIGN(17), "#1b2233", "center", 46);
    text(c, more, 44, 137, SIGN(17), "#1b2233", "center", 46);
  }
  // The window: a warm room, what is kept in it, the bars of the glass.
  const [wx, wy, ww, wh] = [90, 66, 98, 118];
  c.fillStyle = "#f6efe2";
  c.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);
  const warm = c.createLinearGradient(0, wy, 0, wy + wh);
  warm.addColorStop(0, "#f7d9a0");
  warm.addColorStop(1, "#c98a55");
  c.fillStyle = warm;
  c.fillRect(wx, wy, ww, wh);
  c.save();
  c.beginPath();
  c.rect(wx, wy, ww, wh);
  c.clip();
  wares(c, s.in, wx + 4, wy + 2, ww - 8, wh);
  hung(c, wx + 26, wy);
  keeper(c, wx + 57, wy + 38, wy + wh, ["#8a5a3c", "#c98a63", "#6a3f2a", "#e6b58c"][seed % 4]!, ["#1c1512", "#4a3020", "#9a9a9a"][seed % 3]!, s.wood, "#2a1c16");
  glassed(c, wx, wy, ww, wh, "#8a5a3c");
  // On the ledge, three large things: a plant in its pot, a ball, a box.
  const floor = wy + wh - 13;
  const disc = (px: number, py: number, r: number, ink: string) => ((c.fillStyle = ink), c.beginPath(), c.arc(px, py, r, 0, 7), c.fill());
  c.fillStyle = "#b5633f";
  c.fillRect(wx + 8, floor - 16, 18, 16);
  disc(wx + 17, floor - 23, 11, "#4f9444");
  disc(wx + 48, floor - 11, 12, "#e8803a");
  c.fillStyle = "#f4f4f0";
  c.fillRect(wx + 67, floor - 20, 22, 20);
  c.fillStyle = s.wood;
  c.fillRect(wx + 67, floor - 13, 22, 4);
  c.restore();
  g.fillStyle = "#c0c0c0";
  g.fillRect(wx, wy, ww, wh);
  // (After dark: they stand against the lit room, and the lamp is the brightest thing in it.)
  keeper(g, wx + 57, wy + 38, wy + wh, "#6e6e6e", "#505050", "#606060", "#505050");
  g.fillStyle = "#ffffff";
  g.fillRect(wx + 18, wy + 19, 16, 7);
  c.fillStyle = "#f6efe2";
  c.fillRect(wx + ww / 2 - 2, wy, 4, wh);
  c.fillRect(wx, wy + 30, ww, 3);
  // Under the window.
  c.fillStyle = s.wood;
  c.fillRect(wx - 6, wy + wh + 6, ww + 12, PH - wy - wh - 6);
  c.strokeStyle = "rgba(255,255,255,0.3)";
  c.lineWidth = 2;
  c.strokeRect(wx + 2, wy + wh + 12, ww - 4, PH - wy - wh - 20);
  worn(c, PW, PH, seed, 0.7);
}
export function doorPictures(a: Atlas) {
  return Object.fromEntries(KEYS.map((key, i) => [key, a.slot(PW, PH, (c, g) => front(c, g, SHOPS[key], 200 + i))])) as Record<ShopKey, UV>;
}

// ── in the street ───────────────────────────────────────────────────────────────────────────────────────────────────
/** A front on a wall that runs along the street at `x`, its middle at `z`; `out` 1: the wall is on the left, it looks toward +x. */
export interface Door {
  shop: ShopKey;
  x: number;
  z: number;
  out: 1 | -1;
  /** Cloth over it. */
  cloth?: "coral" | "teal";
  /** What stands by it. */
  by: "plants" | "bench" | "board" | "crate";
  /** Where along z the first-floor windows near it are (the street's painted bays): each gets a balcony and cloth over it. */
  up?: number[];
}
export function doors(k: Kit, pics: Record<ShopKey, UV>, list: Door[], night: boolean) {
  const { G, F, L, box, slab, tube, ball, bar, halos } = k;
  for (const d of list) {
    const s = SHOPS[d.shop];
    const at = (deep: number) => d.x + d.out * deep;
    const P = (along: number, y: number, deep: number): V3 => [at(deep), y, d.z - d.out * along];
    const wide = 10;
    // The painted front, a little off the wall (Hoops' mural lies 0.22 off it, and at less it hid half of two shops); after dark its windows are the warmest thing on the pavement.
    G.wall(P(-wide / 2, 0.5, 0.3), P(wide / 2, 0.5, 0.3), 11, pics[d.shop], { cell: 3, glow: c3(2.6, 2.0, 1.25) });
    // Its surround: two piers and a head that really stand out, a sill, a step.
    const trim = col("#efe6d6");
    const rail = (a0: number, a1: number, y0: number, y1: number, o: number, c = trim) => {
      const [p, q] = [P(a0, 0, 0), P(a1, 0, o)];
      slab(Math.min(p[0], q[0]), Math.max(p[0], q[0]), y0, y1, Math.min(p[2], q[2]), Math.max(p[2], q[2]), c);
    };
    rail(-wide / 2 - 0.6, -wide / 2, 0.5, 11.6, 0.8);
    rail(wide / 2, wide / 2 + 0.6, 0.5, 11.6, 0.8);
    rail(-wide / 2 - 0.9, wide / 2 + 0.9, 11.5, 12.3, 1.1);
    rail(-0.9, wide / 2 - 0.3, 2.0, 2.45, 0.75, col(s.wood));
    rail(-wide / 2 + 0.3, -1.1, 0.5, 0.85, 1.6, col("#d9cdb8"));
    // Depth, so it is a shop and not a stage board: the window and the doorway each sit inside a frame that stands out of the wall,
    // brackets carry the head, and a shutter's box or a serving counter juts out.
    const dark = col("#2b2f36");
    for (const [a0, a1] of [[-1.05, -0.75], [1.9, 2.02], [4.55, 4.85]] as const) rail(a0, a1, 2.45, 8.45, a1 - a0 < 0.2 ? 0.35 : 0.65);
    rail(-1.2, 5.0, 8.45, 8.8, 0.9);
    rail(-4.75, -4.45, 0.5, 8.6, 0.65);
    rail(-1.35, -1.05, 0.5, 8.6, 0.65);
    if ((s as Shop).counter) {
      rail(-4.9, -0.9, 3.5, 3.85, 1.7, col("#b5794a"));
      rail(-4.75, -1.05, 8.6, 8.9, 0.9, col(s.wood));
    } else rail(-4.8, -1.0, 8.45, 9.15, 0.95, dark);
    for (let i = 0; i < 6; i++) rail(-wide / 2 + 0.25 + i * 1.82, -wide / 2 + 0.55 + i * 1.82, 11.05, 11.5, 0.75);
    // Upstairs: under each window a balcony one could stand on (floor, two brackets, an iron rail, what is kept on it), cloth over it.
    for (const [n, wz] of (d.up ?? []).entries()) {
      const a = (d.z - wz) * d.out;
      const part = (a0: number, a1: number, y0: number, y1: number, o0: number, o1: number, c: THREE.Color) => {
        const [p, q] = [P(a0, 0, o0), P(a1, 0, o1)];
        slab(Math.min(p[0], q[0]), Math.max(p[0], q[0]), y0, y1, Math.min(p[2], q[2]), Math.max(p[2], q[2]), c);
      };
      part(a - 3.2, a + 3.2, 15.55, 15.95, 0, 1.7, trim);
      for (const x of [-2.6, 2.4]) part(a + x, a + x + 0.3, 14.7, 15.55, 0, 1.0, col(s.wood));
      part(a - 3.2, a + 3.2, 17.5, 17.7, 1.5, 1.65, dark);
      for (let i = 0; i <= 8; i++) part(a - 3.2 + i * 0.787, a - 3.1 + i * 0.787, 15.95, 17.5, 1.52, 1.62, dark);
      for (const x of [-3.2, 3.05]) part(a + x, a + x + 0.15, 17.5, 17.7, 0, 1.5, dark);
      for (const [x, tone] of [[-2.2, "#5aa25a"], [2.1, n % 2 ? "#e8735a" : "#3f8a4a"]] as const) {
        part(a + x - 0.45, a + x + 0.45, 15.95, 16.7, 0.4, 1.3, col("#b5633f"));
        const [bx, , bz] = P(a + x, 0, 0.85);
        ball(bx, 17.15, bz, 0.6, col(tone), {}, 0);
      }
      const uv = n % 2 ? L.awnTeal : L.awnCoral;
      F.quad(P(a - 3.3, 21.9, 1.9), P(a + 3.3, 21.9, 1.9), P(a + 3.3, 23.1, 0), P(a - 3.3, 23.1, 0), uv, { cell: 5, k: 1.15 });
      F.wall(P(a - 3.3, 21.35, 1.9), P(a + 3.3, 21.35, 1.9), 0.55, sub(uv, 0, 1, 0.55, 1), { cell: 5, sway: [0.03, 0.03] });
    }
    // The board that sticks out, so it is read along the street.
    const zb = d.z + wide / 2 + 1;
    bar([at(0), 11, zb], [at(2.6), 11, zb], 0.07, col("#2b2f36"));
    box(Math.min(at(0.7), at(2.7)), Math.max(at(0.7), at(2.7)), 8.6, 10.8, zb - 0.14, zb + 0.14, col(s.wood));
    for (const face of [1, -1] as const) {
      const [a, b] = face * d.out > 0 ? [at(2.6), at(0.8)] : [at(0.8), at(2.6)];
      const [x0, x1] = face > 0 ? [Math.min(a, b), Math.max(a, b)] : [Math.max(a, b), Math.min(a, b)];
      G.wall([x0, 8.75, zb + face * 0.16], [x1, 8.75, zb + face * 0.16], 1.9, sub(pics[d.shop], 0, 1, 0.77, 1), { cell: 9, glow: c3(2.2, 1.9, 1.4) });
    }
    // A lamp over the door.
    const [lx, lz] = [at(1), d.z + d.out * 2.6];
    ball(lx, 12.9, lz, 0.38, col("#f4e9cc"), { glow: c3(8, 5.4, 2.6), dayGlow: c3(0.9, 0.88, 0.8) }, 0);
    bar([at(0), 13.4, lz], [lx, 13, lz], 0.06, col("#2b2f36"));
    if (night) {
      halos.push({ at: [at(1.3), 12.8, lz], size: 5, kind: 0, c: c3(0.9, 0.58, 0.24) });
      // (What the window lays on the pavement.)
      halos.push({ at: [at(1.8), 1.4, d.z - d.out * 2.4], size: 8, kind: 0, c: c3(0.42, 0.27, 0.11) });
    }
    if (d.cloth) {
      const uv = d.cloth === "coral" ? L.awnCoral : L.awnTeal;
      const [a0, a1] = [-wide / 2 - 0.4, wide / 2 + 0.4];
      F.quad(P(a0, 10.4, 3.6), P(a1, 10.4, 3.6), P(a1, 12.2, 0), P(a0, 12.2, 0), uv, { cell: 5, k: 1.15 });
      F.wall(P(a0, 9.6, 3.6), P(a1, 9.6, 3.6), 0.8, sub(uv, 0, 1, 0.55, 1), { cell: 5, sway: [0.03, 0.03] });
    }
    // What stands by it.
    const by = (along: number, deep: number) => [at(deep), d.z - d.out * along] as const;
    if (d.by === "plants")
      for (const [along, r] of [[-5.9, 1], [5.9, 0.75]] as const) {
        const [x, z] = by(along, 1.2);
        tube(x, z, 0.5, 0.5 + 1.4 * r, 0.45 * r, 0.62 * r, col("#b5633f"));
        for (let i = 0; i < 5; i++) ball(x + ((i % 3) - 1) * 0.35 * r, 0.5 + (1.8 + (i % 2) * 0.55) * r, z + ((i % 2) - 0.5) * 0.7 * r, 0.55 * r, col(i % 2 ? "#3f8a4a" : "#5aa25a"), {}, 0);
      }
    else if (d.by === "bench") {
      const [x, z] = by(2.8, 1.3);
      slab(x - 0.6, x + 0.6, 1.9, 2.2, z - 2, z + 2, col("#b5794a"));
      for (const dz of [-1.7, 1.7]) slab(x - 0.5, x + 0.5, 0.5, 1.9, z + dz - 0.12, z + dz + 0.12, col("#2b2f36"));
    } else if (d.by === "board") {
      const [x, z] = by(-6.4, 1.4);
      bar([x - 0.5, 0.5, z], [x, 3.6, z], 0.08, col("#b5794a"));
      bar([x + 0.5, 0.5, z], [x, 3.6, z], 0.08, col("#b5794a"));
      F.wall([x + d.out * 0.45, 1.2, z + d.out * 0.9], [x + d.out * 0.45, 1.2, z - d.out * 0.9], 2.2, sub(L.planks, 0, 1, 0, 1), { cell: 9, tint: c3(0.22, 0.26, 0.28) });
    } else {
      const [x, z] = by(5.9, 1.2);
      for (const [dy, dz, tone] of [[0, 0, "#e8735a"], [1, 0.25, "#1f8f95"], [0, 1.4, "#f0b84a"]] as const) box(x - 0.6, x + 0.6, 0.5 + dy, 1.45 + dy, z + dz - 0.6, z + dz + 0.6, col(tone));
    }
    // A downpipe at one side: the wall is never one bare sheet.
    tube(at(0.35), d.z - wide / 2 - 1.5, 0.5, 13.4, 0.16, 0.16, col("#7d8890"));
  }
}

export const HOOPS_DOORS: Door[] = [
  { shop: "joy", x: -24, z: 31, out: 1, cloth: "teal", by: "crate", up: [34.67] },
  { shop: "soles", x: -24, z: 18.6, out: 1, by: "bench", up: [13.33] },
  { shop: "wheels", x: 30, z: 0.5, out: -1, by: "board", up: [-2] },
  { shop: "cafe", x: 30, z: 14.5, out: -1, cloth: "coral", by: "bench", up: [10, 22] },
  { shop: "radio", x: 30, z: 30, out: -1, by: "plants", up: [34] },
];
export const GYM_DOORS: Door[] = [
  { shop: "nets", x: -24, z: 24, out: 1, by: "crate" },
  { shop: "film", x: -24, z: -12.8, out: 1, cloth: "teal", by: "board" },
  { shop: "cafe", x: -24, z: -97, out: 1, by: "bench" },
  { shop: "wash", x: -24, z: -118, out: 1, cloth: "teal", by: "plants" },
  { shop: "soles", x: 26, z: 14, out: -1, cloth: "coral", by: "plants" },
  { shop: "joy", x: 26, z: 30, out: -1, by: "crate" },
  { shop: "radio", x: 28, z: -121, out: -1, by: "bench" },
];
/** Field Street: these stand where a house had a bare door (football-scene.ts leaves that one out). */
export const FIELD_DOORS: Door[] = [
  // (Not in the middle of its house: the fence across the pavement's end stands there.)
  { shop: "cafe", x: -24, z: 34, out: 1, cloth: "coral", by: "bench" },
  { shop: "cleats", x: -24, z: 10, out: 1, by: "board" },
  { shop: "wash", x: -24, z: -148, out: 1, cloth: "teal", by: "plants" },
  { shop: "radio", x: -24, z: -189, out: 1, by: "crate" },
  { shop: "joy", x: -24, z: -238, out: 1, cloth: "teal", by: "crate" },
];
