/**
 * City · the first street corner — the ground. One painting of what it is made of (128 by 256 feet, the street down
 * its middle), one of its light (the day's shadows in the fourth channel, the night's pools of lamp light in the other
 * three), and the fine grain worked out on the graphics chip so it stays sharp under the player's feet. One draw.
 */
import { sheetOf } from "./hoops-ground";
import * as THREE from "three";
import { wetted, WET } from "./rain";
import { roll, type Keep, type Lamp } from "@/components/park/courts/kit";
import { Atlas, type V3 } from "./corner-kit";
import { ASPHALT, roadArt } from "./corner-road";
import { litter } from "./street-bits";

/** What the painting covers: x from -64 to 64, z from -226 to 30. */
export const AREA = { x0: -64, z0: -226, w: 128, d: 256 } as const;
type C2 = CanvasRenderingContext2D;

export interface Slab {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}
/** What throws a shadow on the ground: a box (from `y0` up to `h`), a pole, a round crown on top of something, a fence. */
export type Caster =
  | { box: Slab; h: number; y0?: number; a?: number }
  | { pole: [number, number]; h: number; r: number }
  | { crown: [number, number]; h: number; r: number }
  | { line: [number, number, number, number]; h: number; a: number };

/** Another piece of town: what its painting covers, and who paints it (corner-ground.ts lights and draws it all the same). */
export type Area = { readonly x0: number; readonly z0: number; readonly w: number; readonly d: number };
const feet = (c: C2, A: Area = AREA) => c.setTransform(1024 / A.w, 0, 0, 1024 / A.d, -A.x0 * (1024 / A.w), -A.z0 * (1024 / A.d));

function hull(pts: [number, number][]): [number, number][] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]) => {
    const out: [number, number][] = [];
    for (const q of list) {
      while (out.length >= 2 && cross(out[out.length - 2]!, out[out.length - 1]!, q) <= 0) out.pop();
      out.push(q);
    }
    out.pop();
    return out;
  };
  return [...half(p), ...half([...p].reverse())];
}

export interface GroundPlan {
  walks: Slab[];
  /** Colored ground inside the court's fence. */
  court: Slab;
  /** The tiled square the food stand is on. */
  plaza: Slab;
  /** Wood: the boardwalk. */
  boards: Slab;
  /** Sand, past the low shed. */
  sand: Slab;
  /** Where palms stand in the pavement. */
  pits: [number, number][];
  casters: Caster[];
  lamps: Lamp[];
  /** Light out of windows and doors, lying on the pavement: where, how far across and along, color. */
  spills: { at: [number, number]; rx: number; rz: number; c: THREE.Color }[];
  sun: THREE.Vector3;
}

/** What the ground is made of. The second sheet says which stuff it is: 1 road, 0.66 pavement, 0.33 smooth paint, 0 wood. */
function painting(p: GroundPlan): Atlas {
  const a = new Atlas(1024, 1024);
  a.slot(1024, 1024, (c, g) => {
    const r = roll(7);
    c.save();
    g.save();
    feet(c);
    feet(g);
    const kind = (v: number, s: Slab) => {
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(s.x0, s.z0, s.x1 - s.x0, s.z1 - s.z0);
    };
    const all: Slab = { x0: AREA.x0, x1: AREA.x0 + AREA.w, z0: AREA.z0, z1: AREA.z0 + AREA.d };
    // The road: old asphalt, a lighter strip where feet and wheels go, patches where it was dug up.
    c.fillStyle = ASPHALT;
    c.fillRect(all.x0, all.z0, AREA.w, AREA.d);
    kind(255, all);
    c.fillStyle = "rgba(255,245,230,0.05)";
    c.fillRect(-7, all.z0, 14, AREA.d);
    for (let i = 0; i < 9; i++) {
      c.fillStyle = `rgba(${r() < 0.5 ? "20,20,24" : "90,88,86"},${0.18 + r() * 0.14})`;
      c.fillRect(-11 + r() * 16, -200 + r() * 220, 3 + r() * 6, 4 + r() * 14);
    }
    // The side street, with the tram's rails set in a strip of concrete.
    c.fillStyle = "#77736c";
    c.fillRect(all.x0, -87.2, AREA.w, 8.4);
    for (const z of [-85.35, -80.65]) {
      c.fillStyle = "#2a2c30";
      c.fillRect(all.x0, z - 0.3, AREA.w, 0.6);
      c.fillStyle = "#c9cdd2";
      c.fillRect(all.x0, z - 0.1, AREA.w, 0.2);
    }
    // A faded line down the middle, and a word.
    c.fillStyle = "rgba(240,232,210,0.85)";
    for (let z = 24; z > -60; z -= 14) c.fillRect(-0.25, z - 7, 0.5, 7);
    for (let z = -106; z > -190; z -= 14) c.fillRect(-0.25, z - 7, 0.5, 7);
    // The crossings: wide bars, worn where everybody walks.
    c.fillStyle = "rgba(244,238,220,0.86)";
    for (let x = -10.5; x < 11; x += 3.6) c.fillRect(x, -73, 1.9, 8);
    for (let x = -10.5; x < 11; x += 3.6) c.fillRect(x, -101, 1.9, 8);
    for (let z = -91; z < -75; z += 3.6) {
      c.fillRect(-23, z, 9, 1.9);
      c.fillRect(14, z, 9, 1.9);
    }
    c.fillStyle = "rgba(59,53,51,0.35)";
    for (let i = 0; i < 60; i++) c.fillRect(-12 + r() * 24, -74 + r() * 10, 0.8 + r() * 2, 0.5 + r() * 2);
    roadArt(c, roll(11));
    // Covers and drains.
    for (const [x, z] of [
      [4, 4],
      [-5, -38],
      [6, -84],
      [-3, -128],
    ] as const) {
      c.fillStyle = "#2f3136";
      c.beginPath();
      c.ellipse(x, z, 1.2, 1.2, 0, 0, 7);
      c.fill();
      c.strokeStyle = "#6a6c72";
      c.lineWidth = 0.18;
      c.beginPath();
      c.ellipse(x, z, 0.85, 0.85, 0, 0, 7);
      c.moveTo(x - 0.8, z);
      c.lineTo(x + 0.8, z);
      c.moveTo(x, z - 0.8);
      c.lineTo(x, z + 0.8);
      c.stroke();
    }
    for (const z of [-2, -44, -120])
      for (const x of [-11.6, 10.2]) {
        c.fillStyle = "#1e2024";
        c.fillRect(x, z, 1.4, 2.6);
        c.fillStyle = "#55585e";
        for (let k = 0; k < 5; k++) c.fillRect(x + 0.1, z + 0.25 + k * 0.5, 1.2, 0.14);
      }
    // ── what years of use leave on a road ──
    // Where it was dug up and laid again: darker tar with a sealed edge; and the black lines where cracks were poured shut.
    for (const [x, z, w, d] of [[-9.5, -22, 6, 11], [3, -52, 7.5, 6], [-2, 18, 5, 9], [5, -112, 6, 12], [-11, -150, 8, 10]] as const) {
      c.fillStyle = "rgba(38,38,42,0.55)";
      c.fillRect(x, z, w, d);
      c.strokeStyle = "rgba(20,20,22,0.6)";
      c.lineWidth = 0.22;
      c.strokeRect(x, z, w, d);
    }
    c.strokeStyle = "rgba(18,18,20,0.7)";
    c.lineWidth = 0.2;
    for (let k = 0; k < 7; k++) {
      let [x, z] = [-10 + r() * 20, -180 + r() * 200];
      c.beginPath();
      c.moveTo(x, z);
      for (let i = 0; i < 7; i++) c.lineTo((x += r() * 3 - 1.5), (z += 2 + r() * 4));
      c.stroke();
    }
    // A trench somebody cut across for a pipe and filled a shade lighter; the paint's chipped where the kerb is bumped.
    c.fillStyle = "rgba(112,108,102,0.5)";
    c.fillRect(-12, -13.2, 24, 1.6);
    c.fillStyle = "rgba(30,30,33,0.5)";
    c.fillRect(-12, -13.3, 24, 0.22);
    c.fillRect(-12, -11.7, 24, 0.22);
    // Where the wheels run: two darker bands each way, and the curve of whoever turned into Gull Lane too fast.
    for (const x of [-8.6, -3.4, 3.4, 8.6]) {
      const band = c.createLinearGradient(x - 1.1, 0, x + 1.1, 0);
      band.addColorStop(0, "rgba(22,22,25,0)");
      band.addColorStop(0.5, "rgba(22,22,25,0.2)");
      band.addColorStop(1, "rgba(22,22,25,0)");
      c.fillStyle = band;
      c.fillRect(x - 1.1, all.z0, 2.2, AREA.d);
    }
    c.strokeStyle = "rgba(14,14,16,0.42)";
    c.lineWidth = 0.55;
    for (const k of [0, 5.2]) {
      c.beginPath();
      c.moveTo(4 + k * 0.4, -40);
      c.bezierCurveTo(4 + k * 0.4, -62, 10 + k, -78 - k * 0.5, 34, -79 - k);
      c.stroke();
    }
    // Places to stand a car along the left kerb: worn white corners, an oil spot in each.
    c.strokeStyle = "rgba(240,234,216,0.62)";
    c.lineWidth = 0.4;
    for (let z = -16; z >= -58; z -= 14) {
      c.beginPath();
      c.moveTo(-12, z);
      c.lineTo(-5.2, z);
      c.lineTo(-5.2, z - 2.4);
      c.moveTo(-5.2, z + 2.4);
      c.lineTo(-5.2, z);
      c.stroke();
      if (z > -58) {
        c.fillStyle = "rgba(16,16,20,0.4)";
        c.beginPath();
        c.ellipse(-8.4 + r(), z - 6 - r() * 3, 1.1, 1.9, r(), 0, 7);
        c.fill();
      }
    }
    // A stop line before the rails, and the rails' bed: setts, darker than the road, a groove beside each rail.
    c.fillStyle = "rgba(240,234,216,0.7)";
    c.fillRect(-11.6, -64.4, 11.2, 0.9);
    c.fillStyle = "#5f5b55";
    c.fillRect(all.x0, -87.2, AREA.w, 8.4);
    c.fillStyle = "rgba(30,28,26,0.4)";
    for (let x = all.x0; x < all.x0 + AREA.w; x += 1.25) c.fillRect(x, -87.2, 0.14, 8.4);
    for (let z = -87.2; z < -78.8; z += 1.4) c.fillRect(all.x0, z, AREA.w, 0.24);
    for (const z of [-85.35, -80.65]) {
      c.fillStyle = "#1c1d20";
      c.fillRect(all.x0, z - 0.45, AREA.w, 0.9);
      c.fillStyle = "#d4d8dc";
      c.fillRect(all.x0, z - 0.14, AREA.w, 0.28);
    }
    // The gutters: a damp dark strip along each kerb, what the wind left in it.
    for (const x of [-12, 10.9]) {
      c.fillStyle = "rgba(20,22,26,0.4)";
      c.fillRect(x, all.z0, 1.1, AREA.d);
      for (let i = 0; i < 70; i++) {
        c.fillStyle = ["rgba(196,150,60,0.8)", "rgba(120,140,70,0.8)", "rgba(230,226,214,0.7)", "rgba(150,90,50,0.8)"][Math.floor(r() * 4)]!;
        c.fillRect(x + r() * 0.9, -190 + r() * 230, 0.3 + r() * 0.4, 0.3 + r() * 0.7);
      }
    }
    // Puddles from the morning's hosing: the sky lies in them.
    for (const [x, z, rx, rz] of [[-10.6, -9, 1.5, 5], [7, -76.2, 4, 1.7], [-6, 26, 2.4, 3.6]] as const) {
      c.fillStyle = "rgba(24,30,40,0.6)";
      c.beginPath();
      c.ellipse(x, z, rx * 1.12, rz * 1.12, 0.2, 0, 7);
      c.fill();
      c.fillStyle = "rgba(128,170,200,0.5)";
      c.beginPath();
      c.ellipse(x + 0.1, z, rx * 0.86, rz * 0.86, 0.2, 0, 7);
      c.ellipse(x - rx * 0.5, z + rz * 0.7, rx * 0.5, rz * 0.4, 0.5, 0, 7);
      c.fill();
      g.fillStyle = "rgb(85,85,85)";
      g.beginPath();
      g.ellipse(x + 0.1, z, rx * 0.86, rz * 0.86, 0.2, 0, 7);
      g.fill();
    }
    // Sand, past the shed.
    c.fillStyle = "#d9c7a0";
    c.fillRect(p.sand.x0, p.sand.z0, p.sand.x1 - p.sand.x0, p.sand.z1 - p.sand.z0);
    kind(85, p.sand);
    // The pavements: warm concrete with a pale kerb stone along the road.
    for (const s of p.walks) {
      c.fillStyle = "#b9ad9c";
      c.fillRect(s.x0, s.z0, s.x1 - s.x0, s.z1 - s.z0);
      kind(170, s);
      c.strokeStyle = "#d6cfc2";
      c.lineWidth = 0.9;
      c.strokeRect(s.x0 + 0.45, s.z0 + 0.45, s.x1 - s.x0 - 0.9, s.z1 - s.z0 - 0.9);
    }
    litter(c, roll(19), p.walks);
    // Where the pavement dips to the crossings: pads of yellow studs. The kerb painted red by the hydrant, yellow where the tram stops.
    for (const [x, z, w, d] of [[-14.4, -72.6, 2.4, 6.8], [12, -72.6, 2.4, 6.8], [-14.4, -100.6, 2.4, 6.8], [12, -100.6, 2.4, 6.8], [-22.6, -75.4, 8.4, 1.4], [14.2, -75.4, 8.4, 1.4]] as const) {
      c.fillStyle = "#d9a83a";
      c.fillRect(x, z, w, d);
      c.fillStyle = "rgba(120,84,20,0.5)";
      for (let i = 0.3; i < w; i += 0.6) for (let j = 0.3; j < d; j += 0.9) c.fillRect(x + i - 0.12, z + j - 0.2, 0.24, 0.4);
    }
    c.fillStyle = "#c8423a";
    c.fillRect(-12.9, 6, 0.9, 16);
    c.fillStyle = "#e0b23a";
    c.fillRect(-60, -74.9, 36, 0.9);
    // Old gum, a stain under the stand's tap, the line the mop bucket leaves outside the barber's.
    for (let i = 0; i < 90; i++) {
      c.fillStyle = `rgba(40,36,34,${0.14 + r() * 0.18})`;
      const left = r() < 0.6;
      c.fillRect(left ? -23.5 + r() * 11 : 12.5 + r() * 12, -180 + r() * 215, 0.3 + r() * 0.3, 0.4 + r() * 0.5);
    }
    c.fillStyle = "rgba(60,52,44,0.22)";
    c.beginPath();
    c.ellipse(-21, -60, 2.6, 4.4, 0.3, 0, 7);
    c.ellipse(14.6, 1, 1.6, 3.4, 0, 0, 7);
    c.fill();
    // The square by the stand: clay tiles laid on the slant.
    c.fillStyle = "#c98566";
    c.fillRect(p.plaza.x0, p.plaza.z0, p.plaza.x1 - p.plaza.x0, p.plaza.z1 - p.plaza.z0);
    c.save();
    c.beginPath();
    c.rect(p.plaza.x0, p.plaza.z0, p.plaza.x1 - p.plaza.x0, p.plaza.z1 - p.plaza.z0);
    c.clip();
    c.strokeStyle = "rgba(90,50,36,0.5)";
    c.lineWidth = 0.14;
    for (let k = -80; k < 80; k += 2) {
      c.beginPath();
      c.moveTo(p.plaza.x0 + k, p.plaza.z0);
      c.lineTo(p.plaza.x0 + k + 60, p.plaza.z0 + 60);
      c.moveTo(p.plaza.x0 + k + 60, p.plaza.z0);
      c.lineTo(p.plaza.x0 + k, p.plaza.z0 + 60);
      c.stroke();
    }
    c.restore();
    kind(85, p.plaza);
    // Earth round the palms.
    for (const [x, z] of p.pits) {
      c.fillStyle = "#5a4636";
      c.fillRect(x - 1.6, z - 1.6, 3.2, 3.2);
      c.strokeStyle = "#8a8378";
      c.lineWidth = 0.3;
      c.strokeRect(x - 1.6, z - 1.6, 3.2, 3.2);
    }
    // A chalk game some kid drew, and a few leaves.
    c.strokeStyle = "rgba(255,255,255,0.75)";
    c.lineWidth = 0.14;
    for (let k = 0; k < 5; k++) c.strokeRect(-19, 10 + k * 1.7, 1.7, 1.7);
    c.strokeRect(-20.7, 13.4, 1.7, 1.7);
    c.strokeRect(-17.3, 13.4, 1.7, 1.7);
    c.strokeStyle = "rgba(255,210,58,0.8)";
    c.beginPath();
    c.arc(-16, 20, 1.2, 0, 7);
    c.stroke();
    // And one on the road itself, in front: squares to hop through, a sun, a line to shoot from.
    c.strokeStyle = "rgba(255,255,255,0.8)";
    c.lineWidth = 0.16;
    for (let k = 0; k < 5; k++) c.strokeRect(3.6, 2.5 + k * 1.8, 1.8, 1.8);
    c.strokeRect(1.8, 6.1, 1.8, 1.8);
    c.strokeRect(5.4, 6.1, 1.8, 1.8);
    c.strokeStyle = "rgba(255,214,70,0.85)";
    c.beginPath();
    c.arc(8.2, 4.2, 1.3, 0, 7);
    c.stroke();
    for (let k = 0; k < 8; k++) {
      c.beginPath();
      c.moveTo(8.2 + Math.cos(k * 0.785) * 1.7, 4.2 + Math.sin(k * 0.785) * 1.7);
      c.lineTo(8.2 + Math.cos(k * 0.785) * 2.3, 4.2 + Math.sin(k * 0.785) * 2.3);
      c.stroke();
    }
    c.strokeStyle = "rgba(120,220,230,0.8)";
    c.beginPath();
    c.arc(-3, -2, 5, 0.3, 2.84);
    c.stroke();
    // The court: sea-green with a clay lane and white lines, worn pale where the game is played.
    const k = p.court;
    c.fillStyle = "#2e8f8a";
    c.fillRect(k.x0, k.z0, k.x1 - k.x0, k.z1 - k.z0);
    kind(85, k);
    const mx = (k.x0 + k.x1) / 2;
    c.fillStyle = "#e07a4a";
    c.fillRect(mx - 6, k.z0 + 2, 12, 17);
    c.fillRect(mx - 6, k.z1 - 19, 12, 17);
    c.strokeStyle = "#f4f0e4";
    c.lineWidth = 0.32;
    c.strokeRect(k.x0 + 2, k.z0 + 2, k.x1 - k.x0 - 4, k.z1 - k.z0 - 4);
    c.strokeRect(mx - 6, k.z0 + 2, 12, 17);
    c.strokeRect(mx - 6, k.z1 - 19, 12, 17);
    c.beginPath();
    c.moveTo(k.x0 + 2, (k.z0 + k.z1) / 2);
    c.lineTo(k.x1 - 2, (k.z0 + k.z1) / 2);
    c.stroke();
    c.beginPath();
    c.ellipse(mx, (k.z0 + k.z1) / 2, 6, 6, 0, 0, 7);
    c.stroke();
    for (const [z, a0, a1] of [
      [k.z0 + 6, 0, Math.PI],
      [k.z1 - 6, Math.PI, Math.PI * 2],
    ] as const) {
      c.beginPath();
      c.ellipse(mx, z, 21, 21, 0, a0, a1);
      c.stroke();
      c.beginPath();
      c.ellipse(mx, z + (a0 ? -13 : 13), 6, 6, 0, 0, 7);
      c.stroke();
    }
    c.fillStyle = "rgba(255,255,255,0.07)";
    for (let i = 0; i < 40; i++) {
      c.beginPath();
      c.ellipse(mx + (r() - 0.5) * 30, k.z0 + 6 + r() * (k.z1 - k.z0 - 12), 2 + r() * 5, 2 + r() * 5, 0, 0, 7);
      c.fill();
    }
    // The boardwalk.
    c.fillStyle = "#a9805a";
    c.fillRect(p.boards.x0, p.boards.z0, p.boards.x1 - p.boards.x0, p.boards.z1 - p.boards.z0);
    kind(0, p.boards);
    // Oil, gum, rust: the small dark things.
    for (let i = 0; i < 260; i++) {
      c.fillStyle = `rgba(20,18,16,${0.05 + r() * 0.12})`;
      c.beginPath();
      c.ellipse(all.x0 + r() * AREA.w, all.z0 + r() * AREA.d, 0.2 + r() * 0.9, 0.2 + r() * 1.3, r() * 3, 0, 7);
      c.fill();
    }
    c.restore();
    g.restore();
  });
  return a;
}

/** The ground's light: lamp pools in color, and how deep in shadow each spot is by day in the fourth channel. */
function lighting(p: Pick<GroundPlan, "lamps" | "spills" | "casters" | "sun">, A: Area = AREA): Atlas {
  const a = new Atlas(1024, 1024);
  a.slot(1024, 1024, (c, g) => {
    c.save();
    g.save();
    feet(c, A);
    feet(g, A);
    c.fillStyle = "#000";
    c.fillRect(A.x0, A.z0, A.w, A.d);
    c.globalCompositeOperation = "lighter";
    const pool = (x: number, z: number, rx: number, rz: number, col: THREE.Color, k: number) => {
      c.save();
      c.translate(x, z);
      c.scale(rx, rz);
      const gr = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      const f = (v: number) => Math.round(Math.min(1, Math.pow(Math.max(0, v), 1 / 2.2)) * 255);
      const rgb = (m: number) => `rgb(${f(col.r * k * m)},${f(col.g * k * m)},${f(col.b * k * m)})`;
      gr.addColorStop(0, rgb(1));
      gr.addColorStop(0.35, rgb(0.55));
      gr.addColorStop(0.7, rgb(0.16));
      gr.addColorStop(1, "rgb(0,0,0)");
      c.fillStyle = gr;
      c.beginPath();
      c.arc(0, 0, 1, 0, 7);
      c.fill();
      c.restore();
    };
    // (Stored a third as bright as it is: the drawing gives it back, so a lamp can be brighter than white.)
    for (const l of p.lamps) {
      const h = Math.max(1, l.at[1]);
      const reach = Math.max(l.r, h) * 1.05;
      pool(l.at[0], l.at[2], reach, reach, l.c, 0.34 / (1 + (h * h) / (l.r * l.r)));
    }
    for (const s of p.spills) pool(s.at[0], s.at[1], s.rx, s.rz, s.c, 0.34);
    // Shadows: every caster laid along the ground away from the sun.
    const [dx, dz] = [-p.sun.x / p.sun.y, -p.sun.z / p.sun.y];
    g.fillStyle = "#000";
    g.fillRect(A.x0, A.z0, A.w, A.d);
    g.filter = "blur(2.5px)";
    const fill = (pts: [number, number][], alpha: number) => {
      const h2 = hull(pts);
      if (h2.length < 3) return;
      g.fillStyle = `rgba(255,255,255,${alpha})`;
      g.beginPath();
      h2.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
      g.fill();
    };
    for (const k of p.casters) {
      if ("box" in k) {
        const b = k.box;
        const pts: [number, number][] = [];
        for (const h of [k.y0 ?? 0, k.h]) for (const [x, z] of [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]] as const) pts.push([x + dx * h, z + dz * h]);
        fill(pts, k.a ?? 0.9);
      } else if ("pole" in k) {
        const [x, z] = k.pole;
        fill([[x - k.r, z], [x + k.r, z], [x + dx * k.h + k.r, z + dz * k.h], [x + dx * k.h - k.r, z + dz * k.h], [x, z - k.r], [x, z + k.r]], 0.8);
      } else if ("crown" in k) {
        const [x, z] = [k.crown[0] + dx * k.h, k.crown[1] + dz * k.h];
        // A palm's head: a star of leaves, not a ball.
        g.fillStyle = "rgba(255,255,255,0.72)";
        for (let i = 0; i < 9; i++) {
          const an = (i / 9) * Math.PI * 2 + 0.3;
          g.beginPath();
          g.ellipse(x + Math.cos(an) * k.r * 0.55, z + Math.sin(an) * k.r * 1.1, k.r * 0.6, k.r * 0.16 * 3, an + Math.PI / 2 + Math.atan2(dz, dx), 0, 7);
          g.fill();
        }
      } else {
        const [x0, z0, x1, z1] = k.line;
        fill([[x0, z0], [x1, z1], [x1 + dx * k.h, z1 + dz * k.h], [x0 + dx * k.h, z0 + dz * k.h]], k.a);
      }
    }
    g.filter = "none";
    c.restore();
    g.restore();
  });
  return a;
}

export interface GroundLight {
  n: { value: number };
  sunC: THREE.Color;
  dayAmb: THREE.Color;
  nightAmb: THREE.Color;
  moon: THREE.Vector3;
  moonC: THREE.Color;
  hazeDay: THREE.Color;
  hazeNight: THREE.Color;
  thick: number;
  clear: number;
}

/** The ground itself: the road as one sheet, every pavement half a foot up with its kerb. */
export async function ground(p: GroundPlan, l: GroundLight, keep: Keep, aniso: number, rest: () => Promise<void> | void = () => undefined, of?: { area: Area; paint: Atlas; /** The whole sheet, out to where nobody goes. */ all: Slab }): Promise<THREE.Mesh> {
  const A = of?.area ?? AREA;
  const pos: number[] = [];
  const side: number[] = [];
  const quad = (a: V3, b: V3, c: V3, d: V3, k: number) => {
    for (const v of [a, b, c, a, c, d]) {
      pos.push(...v);
      side.push(k);
    }
  };
  const flat = (s: Slab, y: number) => quad([s.x0, y, s.z1], [s.x1, y, s.z1], [s.x1, y, s.z0], [s.x0, y, s.z0], 1);
  flat(of?.all ?? { x0: -700, x1: 700, z0: -214, z1: 80 }, 0);
  for (const s of of ? p.walks : [...p.walks, p.boards]) {
    flat(s, 0.5);
    quad([s.x0, 0, s.z1], [s.x1, 0, s.z1], [s.x1, 0.5, s.z1], [s.x0, 0.5, s.z1], 0.82);
    quad([s.x0, 0, s.z0], [s.x1, 0, s.z0], [s.x1, 0.5, s.z0], [s.x0, 0.5, s.z0], 0.6);
    quad([s.x1, 0, s.z0], [s.x1, 0, s.z1], [s.x1, 0.5, s.z1], [s.x1, 0.5, s.z0], 0.9);
    quad([s.x0, 0, s.z0], [s.x0, 0, s.z1], [s.x0, 0.5, s.z1], [s.x0, 0.5, s.z0], 0.6);
  }
  const g = keep(new THREE.BufferGeometry());
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 1));
  // (Painted and sent to the graphics chip a piece at a time, as the other streets' is.)
  const a = of?.paint ?? painting(p);
  await rest();
  const paint = await sheetOf(a, keep, aniso, rest);
  await rest();
  const b = lighting(p, A);
  await rest();
  const light = await sheetOf(b, keep, 1, rest);
  // (Light and the stuff it lies on are numbers, not colors.)
  light.colorSpace = THREE.NoColorSpace;
  light.wrapS = light.wrapT = paint.wrapS = paint.wrapT = THREE.ClampToEdgeWrapping;
  const m = keep(
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        n: l.n,
        ...WET,
        paint: { value: paint },
        light: { value: light },
        sun: { value: p.sun },
        sunC: { value: l.sunC },
        dayAmb: { value: l.dayAmb },
        nightAmb: { value: l.nightAmb },
        moon: { value: l.moon },
        moonC: { value: l.moonC },
        hazeDay: { value: l.hazeDay },
        hazeNight: { value: l.hazeNight },
        thick: { value: l.thick },
        clear: { value: l.clear },
        area: { value: new THREE.Vector4(A.x0, A.z0, A.w, A.d) },
      },
      vertexShader: `attribute float aSide; varying vec3 vW; varying float vSide;
      void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; vSide = aSide; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: wetted(`uniform sampler2D paint; uniform sampler2D light; uniform float n; uniform vec3 sun; uniform vec3 sunC; uniform vec3 dayAmb; uniform vec3 nightAmb; uniform vec3 moon; uniform vec3 moonC;
      uniform vec3 hazeDay; uniform vec3 hazeNight; uniform float thick; uniform float clear; uniform vec4 area;
      varying vec3 vW; varying float vSide;
      float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main() {
        vec2 uv = (vW.xz - area.xy) / area.zw;
        vec4 pt = texture2D(paint, uv);
        vec4 lt = texture2D(light, uv);
        float d = distance(cameraPosition, vW);
        float fine = 1.0 - smoothstep(22.0, 120.0, d);
        float road = smoothstep(0.8, 0.98, pt.a);
        float wood = 1.0 - smoothstep(0.02, 0.2, pt.a);
        float stone = smoothstep(0.5, 0.64, pt.a) * (1.0 - road);
        vec3 c = pt.rgb;
        // The grain of it: stones in the tar, sand in the concrete.
        float g1 = vn(vW.xz * 7.0), g2 = vn(vW.xz * 29.0);
        c *= 1.0 + ((g1 - 0.5) * 0.2 + (g2 - 0.5) * 0.34) * fine * (road + stone * 0.45);
        c += step(0.88, g2) * 0.07 * road * fine;
        // Cracks in the road, and where it has sunk a little.
        float cr = abs(vn(vW.xz * 0.36 + 3.7) + (vn(vW.xz * 2.3) - 0.5) * 0.16 + (vn(vW.xz * 9.0) - 0.5) * 0.05 - 0.5);
        float crack = (1.0 - smoothstep(0.0, 0.004 + fwidth(cr) * 1.1, cr)) * smoothstep(0.42, 0.7, vn(vW.xz * 0.06 + 9.0));
        c *= 1.0 - crack * 0.42 * road * fine;
        c *= 1.0 - (vn(vW.xz * 0.09) - 0.5) * 0.16 * road;
        // Paving: three-foot slabs, each a hair lighter or darker, a dark joint between.
        vec2 q = vW.xz / 3.0;
        vec2 f = abs(fract(q) - 0.5);
        float jw = fwidth(q.x) + fwidth(q.y);
        float joint = smoothstep(0.485 - jw, 0.5 - jw * 0.25, max(f.x, f.y)) * (1.0 - smoothstep(0.02, 0.3, jw));
        c *= mix(1.0, (0.92 + h2(floor(q)) * 0.16) * (1.0 - joint * 0.42), stone);
        // Boards: six inches wide, laid across.
        float b = vW.z / 0.5;
        float gap = smoothstep(0.42, 0.5, abs(fract(b) - 0.5)) * (1.0 - smoothstep(0.05, 0.5, fwidth(b)));
        c *= mix(1.0, (0.86 + h2(vec2(floor(b), 3.0)) * 0.28) * (1.0 - gap * 0.55) * (0.94 + 0.12 * vn(vec2(vW.x * 0.6, floor(b) * 7.0))), wood);
        // By day: the sun, less the shadows on it, and the glare of a low sun on the road. By night: the pools of the lamps.
        float sh = lt.a;
        vec3 V = normalize(cameraPosition - vW);
        float glare = pow(max(dot(reflect(-V, vec3(0.0, 1.0, 0.0)), sun), 0.0), 9.0);
        vec3 day = c * (dayAmb + sunC * sun.y * (1.0 - sh * 0.93)) + sunC * glare * (0.16 * road + 0.07 * (1.0 - road)) * (1.0 - sh) * (0.55 + g2 * 0.9);
        float damp = road * smoothstep(0.5, 0.7, vn(vW.xz * 0.11 + 4.0));
        day = day * (1.0 - damp * 0.16) + sunC * glare * damp * 0.22 * (1.0 - sh);
        vec3 pools = lt.rgb * lt.rgb * 1.9;
        float sheenN = pow(max(dot(reflect(-V, vec3(0.0, 1.0, 0.0)), moon), 0.0), 20.0);
        // The road was hosed at dusk: where it is still wet the lamps and the shop windows lie in it, drawn out toward you.
        vec2 away = normalize(vW.xz - cameraPosition.xz) / area.zw;
        vec3 l1 = texture2D(light, uv + away * 5.0).rgb, l2 = texture2D(light, uv + away * 11.0).rgb, l3 = texture2D(light, uv + away * 19.0).rgb;
        vec3 smear = l1 * l1 * 0.9 + l2 * l2 * 0.7 + l3 * l3 * 0.5;
        float wet = road * (0.25 + 0.75 * smoothstep(0.42, 0.66, vn(vW.xz * 0.11 + 4.0))) * (0.7 + 0.5 * g1);
        float graze = pow(1.0 - V.y, 3.0);
        vec3 night = c * (nightAmb + pools + moonC * moon.y) * (1.0 - wet * 0.3) + pools * 0.035 * (0.4 + g2) + moonC * sheenN * 0.2 * road + smear * wet * (0.05 + 0.5 * graze);
        // (What is painted on the road keeps some of its color after dark, more under a lamp.)
        night *= 1.0 + road * smoothstep(0.09, 0.15, max(pt.r, max(pt.g, pt.b))) * (0.45 + 0.35 * clamp(pools.r, 0.0, 1.0));
        vec3 col = mix(day, night, n) * vSide;
        float far = max(length(vW.xz) - clear, 0.0);
        col = mix(col, mix(hazeDay, hazeNight, n), 1.0 - exp(-far * thick));
        gl_FragColor = vec4(col, 1.0);
      }`),
    }),
  );
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -2;
  return mesh;
}

/** The sea at the end of the street: one sheet out to the sky, the sun or the moon lying on it in a broken path. */
/** How much the water rises toward the far shore, and how high it stands at a place out there. */
export const SEA_TILT = 0.045;
export const seaY = (z: number) => -3 + Math.max(0, -214 - z) * Math.tan(SEA_TILT);
export function sea(o: { n: { value: number }; t: { value: number }; sun: THREE.Vector3; sunC: THREE.Color; moon: THREE.Vector3; moonC: THREE.Color; dayNear: THREE.Color; dayFar: THREE.Color; nightNear: THREE.Color; nightFar: THREE.Color }, keep: Keep): THREE.Mesh {
  const g = keep(new THREE.PlaneGeometry(9000, 5200, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -2600));
  const m = keep(
    new THREE.ShaderMaterial({
      uniforms: { n: o.n, t: o.t, sun: { value: o.sun }, sunC: { value: o.sunC }, moon: { value: o.moon }, moonC: { value: o.moonC }, dayNear: { value: o.dayNear }, dayFar: { value: o.dayFar }, nightNear: { value: o.nightNear }, nightFar: { value: o.nightFar } },
      vertexShader: `varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: `uniform float n; uniform float t; uniform vec3 sun; uniform vec3 sunC; uniform vec3 moon; uniform vec3 moonC; uniform vec3 dayNear; uniform vec3 dayFar; uniform vec3 nightNear; uniform vec3 nightFar;
      varying vec3 vW;
      float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        float d = distance(cameraPosition, vW);
        // Small waves: the slope of the water, calmer the further out.
        vec2 q = vW.xz * 0.11;
        float calm = 1.0 / (1.0 + d * 0.0016);
        vec2 s = vec2(vn(q + vec2(t * 0.35, 0.0)) - vn(q * 1.9 - vec2(0.0, t * 0.5)), vn(q * 1.3 + vec2(7.0, t * 0.4)) - vn(q * 2.3 + vec2(t * 0.3, 3.0))) * 0.2 * calm;
        vec3 N = normalize(vec3(s.x, 1.0, s.y));
        vec3 R = reflect(-V, N);
        vec3 orb = normalize(mix(sun, moon, n));
        vec3 orbC = mix(sunC, moonC * 1.5, n);
        float a = max(dot(R, orb), 0.0);
        float path = pow(a, 260.0) * 5.0 + pow(a, 34.0) * 0.5;
        float far = 1.0 - exp(-d * 0.0011);
        vec3 c = mix(mix(dayNear, nightNear, n), mix(dayFar, nightFar, n), far);
        c *= 0.86 + 0.28 * vn(q * 0.6 + t * 0.08);
        c += orbC * path * (0.5 + 0.9 * vn(vW.xz * 0.5 + t)) * mix(1.0, 0.45, far);
        // Glitter all over it, most by day.
        c += orbC * pow(vn(vW.xz * 1.3 + vec2(t * 0.7, -t * 0.4)), 7.0) * mix(0.5, 0.12, n) * mix(1.0, 0.5, far);
        gl_FragColor = vec4(c, 1.0);
      }`,
    }),
  );
  const mesh = new THREE.Mesh(g, m);
  // (It rises a little toward the far shore, as a bay does to the eye: more of the water shows from the street.)
  mesh.position.set(0, -3, -214);
  mesh.rotation.x = SEA_TILT;
  mesh.frustumCulled = false;
  mesh.renderOrder = -3;
  return mesh;
}
