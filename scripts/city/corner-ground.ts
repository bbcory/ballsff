/**
 * City · the first street corner — the ground. One painting of what it is made of (128 by 256 feet, the street down
 * its middle), one of its light (the day's shadows in the fourth channel, the night's pools of lamp light in the other
 * three), and the fine grain worked out on the graphics chip so it stays sharp under the player's feet. One draw.
 */
import { shines } from "./lamp-light";
import { FINE } from "./pace";
import { sheetOf } from "./hoops-ground";
import * as THREE from "three";
import { standIns, SUN_HEAD, SUNU } from "./sun";
import { surfaceArrays, surfacesReady } from "./surface";
import { wetted, WET } from "./rain";
import { daylight } from "./town-day";
import { roll, type Keep, type Lamp } from "@/components/park/courts/kit";
import { Atlas, type V3 } from "./corner-kit";
import { ASPHALT, roadArt, behind, roadWear, walkWear, underfoot } from "./corner-road";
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
  | { line: [number, number, number, number]; h: number; a: number }
  /** A slanted sheet (an awning): only the real sun shadow takes it. */
  | { sheet: [V3, V3, V3, V3] };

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

/**
 * Where a painting spends its sharpness: between `x` and `y` (parts of the whole, before) it is laid over the part from
 * `z` to `w` of the sheet. Along x, and the same along z.
 */
export interface Fine {
  x: [number, number, number, number];
  z: [number, number, number, number];
}
const EVEN: Fine = { x: [1 / 3, 2 / 3, 1 / 3, 2 / 3], z: [1 / 3, 2 / 3, 1 / 3, 2 / 3] };
/**
 * A street's painting has 1024 dots each way for a couple of hundred feet, which left the road under his feet a blur. So
 * it is not laid evenly: the road (16 feet each side of the middle) and the part one can walk (up to 150 feet) get most
 * of the dots.
 */
const ROAD = { x0: -16, x1: 16, u0: 266 / 1024, u1: 682 / 1024, z0: -150, v0: 96 / 1024 };
export function fineFor(A: Area): Fine {
  const fx = (x: number) => (x - A.x0) / A.w;
  return { x: [fx(ROAD.x0), fx(ROAD.x1), ROAD.u0, ROAD.u1], z: [(ROAD.z0 - A.z0) / A.d, 1, ROAD.v0, 1] };
}
/** Painted large first (`draw`, in feet, on two sheets that are thrown away: color, and what stuff it is), then laid into the small one. */
export function unevenly(A: Area, draw: (c: C2, g: C2) => void): Atlas {
  const BIG = { w: 2048, h: 1536 };
  const a = new Atlas(1024, 1024);
  a.slot(1024, 1024, (into, kinds) => {
    const big = [0, 1].map(() => Object.assign(document.createElement("canvas"), { width: BIG.w, height: BIG.h }));
    const [c, g] = [big[0]!.getContext("2d")!, big[1]!.getContext("2d")!];
    for (const q of [c, g]) q.setTransform(BIG.w / A.w, 0, 0, BIG.h / A.d, -A.x0 * (BIG.w / A.w), -A.z0 * (BIG.h / A.d));
    draw(c, g);
    const fine = fineFor(A);
    // (Each piece: from, to, and where it starts on the small sheet.)
    const pieces = (f: number[]): [number, number, number, number][] => (f[1]! < 1 ? [[0, f[0]!, 0, f[2]!], [f[0]!, f[1]!, f[2]!, f[3]!], [f[1]!, 1, f[3]!, 1]] : [[0, f[0]!, 0, f[2]!], [f[0]!, 1, f[2]!, 1]]);
    for (const [sheet, to] of [[big[0]!, into], [big[1]!, kinds]] as const) {
      to.save();
      to.setTransform(1, 0, 0, 1, 0, 0);
      for (const [a0, a1, u0, u1] of pieces(fine.x))
        for (const [b0, b1, v0, v1] of pieces(fine.z)) to.drawImage(sheet, a0 * BIG.w, b0 * BIG.h, (a1 - a0) * BIG.w, (b1 - b0) * BIG.h, u0 * 1024, v0 * 1024, (u1 - u0) * 1024, (v1 - v0) * 1024);
      to.restore();
      sheet.width = sheet.height = 0;
    }
  });
  return a;
}

/** What the ground is made of. The second sheet says which stuff it is: 1 road, 0.66 pavement, 0.33 smooth paint, 0 wood. */
function painting(p: GroundPlan): Atlas {
  return unevenly(AREA, (c, g) => {
    const r = roll(7);
    c.save();
    g.save();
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
      c.fillStyle = `rgba(${r() < 0.5 ? "20,20,24" : "32,30,32"},${0.18 + r() * 0.14})`;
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
    behind(c, 17);
    underfoot(c, roll(53), 12, -150, 30);
    // A crossing just behind where one arrives, worn where the wheels go: bars as wide as a man.
    c.fillStyle = "rgba(243,230,204,0.85)";
    for (let x = -11; x < 11; x += 3) c.fillRect(x, 21, 1.7, 7.5);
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
    c.fillStyle = "rgba(10,10,13,0.75)";
    c.fillRect(-12, -13.2, 24, 1.6);
    c.fillStyle = "rgba(30,30,33,0.5)";
    c.fillRect(-12, -13.3, 24, 0.22);
    c.fillRect(-12, -11.7, 24, 0.22);
    // Where the wheels run, what lies along the kerbs; and the curve of whoever turned into Gull Lane too fast.
    roadWear(c, roll(37), 12, all.z0, all.z0 + AREA.d);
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
    // Sand, past the shed.
    c.fillStyle = "#d9c7a0";
    c.fillRect(p.sand.x0, p.sand.z0, p.sand.x1 - p.sand.x0, p.sand.z1 - p.sand.z0);
    kind(85, p.sand);
    {
      // A beach that has been used: wet and dark where the water reaches, the tide's line of weed, raked ripples, trails of
      // feet, a few towels and a court pegged out. Big enough to be read from the street.
      const { x0, x1, z0, z1 } = p.sand, w = x1 - x0, d = z1 - z0, r2 = roll(53);
      c.fillStyle = "rgba(120,92,58,0.55)";
      c.fillRect(x0, z0, w, 9);
      c.fillRect(x1 - 6, z0, 6, d);
      c.strokeStyle = "rgba(84,66,40,0.75)";
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(x0, z0 + 11);
      for (let x = x0 + 3; x <= x1; x += 3) c.lineTo(x, z0 + 11 + r2() * 3 - 1.5);
      c.stroke();
      c.strokeStyle = "rgba(150,122,82,0.4)";
      c.lineWidth = 0.55;
      for (let z = z0 + 17; z < z1; z += 4.5) {
        c.beginPath();
        c.moveTo(x0, z);
        for (let x = x0 + 4; x <= x1; x += 4) c.quadraticCurveTo(x - 2, z + r2() * 2.4 - 1.2, x, z);
        c.stroke();
      }
      c.fillStyle = "rgba(96,74,46,0.6)";
      for (let k = 0; k < 7; k++) {
        let [x, z] = [x0 + r2() * w, z0 + 14 + r2() * (d - 20)];
        const [dx, dz] = [r2() * 2.4 - 1.2, r2() * 2.4 - 1.2];
        for (let i = 0; i < 14; i++) {
          c.fillRect(x + (i % 2) * 0.7, z, 0.45, 0.75);
          x += dx;
          z += dz;
        }
      }
      c.strokeStyle = "#f4f0e4";
      c.lineWidth = 0.35;
      c.strokeRect(x0 + 6, z0 + 24, 18, 32);
      c.beginPath();
      c.moveTo(x0 + 6, z0 + 40);
      c.lineTo(x0 + 24, z0 + 40);
      c.stroke();
      ["#c4604a", "#1f6f6b", "#d9a23c", "#3d6fb0", "#c4604a"].forEach((fill, i) => {
        const [x, z] = [x0 + 2 + ((i * 7.3) % (w - 8)), z0 + 16 + ((i * 29) % (d - 26))];
        c.fillStyle = fill;
        c.fillRect(x, z, 3, 6);
        c.fillStyle = "#f3e6cc";
        c.fillRect(x, z + 1.4, 3, 0.8);
        c.fillRect(x, z + 3.8, 3, 0.8);
      });
    }
    // The pavements: warm concrete with a pale kerb stone along the road.
    for (const s of p.walks) {
      c.fillStyle = "#d6bd98";
      c.fillRect(s.x0, s.z0, s.x1 - s.x0, s.z1 - s.z0);
      kind(170, s);
      c.strokeStyle = "#ecdfc6";
      c.lineWidth = 0.9;
      c.strokeRect(s.x0 + 0.45, s.z0 + 0.45, s.x1 - s.x0 - 0.9, s.z1 - s.z0 - 0.9);
    }
    for (const s of p.walks) walkWear(c, s);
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
    c.fillStyle = "#3c7a7b";
    c.fillRect(k.x0, k.z0, k.x1 - k.x0, k.z1 - k.z0);
    kind(85, k);
    const mx = (k.x0 + k.x1) / 2;
    c.fillStyle = "#bd7559";
    c.fillRect(mx - 6, k.z0 + 2, 12, 17);
    c.fillRect(mx - 6, k.z1 - 19, 12, 17);
    c.strokeStyle = "#dcd7ca";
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
}

/** The ground's light: lamp pools in color, and how deep in shadow each spot is by day in the fourth channel. */
/** The same two sheets at half the width and height (the light is all soft pools and soft shadow). */
function halfOf(a: Atlas): Atlas {
  const small = new Atlas(a.w / 2, a.h / 2);
  for (const [from, to] of [[a.cv, small.cv], [a.gv, small.gv]] as const) to.getContext("2d")!.drawImage(from, 0, 0, to.width, to.height);
  a.cv.width = a.gv.width = 1;
  return small;
}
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
      if ("sheet" in k) continue;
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
        // A palm's head: a star of not a ball.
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
  /** The clock, for the ripple on standing water. */
  t?: { value: number };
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

/** Water left lying after the morning's hosing: middle, and half as far across and along (feet). */
// (Three to a street: the others lie nowhere.)
const PUDDLES: readonly (readonly [number, number, number, number])[] = [[-9.9, -30, 1.7, 4.2], [8.4, -55, 3.0, 1.9], [-7.6, -61, 2.0, 1.3], [0, 9000, 1, 1], [0, 9000, 1, 1], [0, 9000, 1, 1]];
/** Iron in the road: covers (middle and how far out) and gully grates (middle, half across and along). */
const COVERS: readonly (readonly [number, number, number])[] = [[4, -38.5, 1.35], [-5, -47, 1.15], [3.2, -63, 1.35], [6.5, -10, 1.2], [-3, -20, 0.9], [6, -84, 1.2]];
const GRATES: readonly (readonly [number, number, number, number])[] = [[-11.25, -40, 0.7, 1.35], [10.9, -51, 0.7, 1.35], [-11.25, -63, 0.7, 1.35], [10.9, -2, 0.7, 1.35], [-11.25, -2, 0.7, 1.35], [10.9, -27, 0.7, 1.35]];

/**
 * A pavement's edge as it is laid: stones a yard long with a rounded nose that catches the light, a gap between two,
 * here and there a piece knocked out. `put` takes a quad with how brightly each of its two sides is lit.
 */
export function kerbStones(s: Slab, put: (a: V3, b: V3, c: V3, d: V3, k0: number, k1: number) => void, r: () => number, only?: (ax: number, az: number, bx: number, bz: number) => boolean): void {
  // Along each of the four edges: from, to, which way is out.
  const edges = [
    [s.x0, s.z1, s.x1, s.z1, 0, 1, 0.84],
    [s.x1, s.z0, s.x0, s.z0, 0, -1, 0.62],
    [s.x1, s.z1, s.x1, s.z0, 1, 0, 0.92],
    [s.x0, s.z0, s.x0, s.z1, -1, 0, 0.62],
  ] as const;
  for (const [ax, az, bx, bz, ox, oz, face] of edges) {
    if (only && !only(ax, az, bx, bz)) continue;
    const long = Math.hypot(bx - ax, bz - az);
    if (long < 0.5) continue;
    const [ux, uz] = [(bx - ax) / long, (bz - az) / long];
    const n = Math.max(1, Math.round(long / 3.2));
    for (let i = 0; i < n; i++) {
      const [t0, t1] = [(i * long) / n + 0.04, ((i + 1) * long) / n - 0.04];
      const tone = 0.93 + r() * 0.14;
      /** The stone's section: how far out from the edge, how high, how lit. A bite takes the nose off. */
      const cut = (bite: number): [number, number, number][] => [
        [-0.62, 0.525, 1.0],
        [-0.2 - bite, 0.525, 1.04],
        [-0.07 - bite * 0.8, 0.495 - bite * 0.3, 1.2],
        [0.035 - bite * 0.4, 0.41 - bite * 0.5, 1.02],
        [0.07, 0.29 - bite * 0.3, face],
        [0.07, 0, face * 0.72],
      ];
      const chip = r() < 0.28 ? 0.12 + r() * 0.22 : 0;
      const at = chip ? t0 + (t1 - t0) * (0.2 + r() * 0.6) : 0;
      const marks: [number, number][] = chip ? [[t0, 0], [Math.max(t0, at - 0.35), 0], [at, chip], [Math.min(t1, at + 0.3), 0], [t1, 0]] : [[t0, 0], [t1, 0]];
      const v = (t: number, q: [number, number, number]): V3 => [ax + ux * t + ox * q[0], q[1], az + uz * t + oz * q[0]];
      for (let m = 1; m < marks.length; m++) {
        const [a, b] = [cut(marks[m - 1]![1]), cut(marks[m]![1])];
        for (let j = 1; j < a.length; j++) put(v(marks[m - 1]![0], a[j - 1]!), v(marks[m]![0], b[j - 1]!), v(marks[m]![0], b[j]!), v(marks[m - 1]![0], a[j]!), a[j - 1]![2] * tone, a[j]![2] * tone);
      }
      // (The stone's two ends, seen in the gap.)
      for (const t of [t0, t1]) {
        const c = cut(0);
        for (let j = 1; j < c.length - 1; j++) put(v(t, c[0]!), v(t, c[j]!), v(t, c[j + 1]!), v(t, c[0]!), 0.55, 0.55);
      }
    }
  }
}

/** How much of the ground's painted sun shadow is drawn, on every street: 0 where real shadows are cast instead. */
export const PAINTED_SHADOWS = { value: 1 };
export type Wet = { pud: typeof PUDDLES; covers: typeof COVERS; grates: typeof GRATES };
const NONE: Wet = { pud: PUDDLES, covers: COVERS, grates: GRATES };
/** Water and iron for a straight street whose road is `edge` feet either side of its middle: along the gutters and between the wheel tracks. */
export function wetFor(edge: number): Wet {
  const g = edge - 2.4, grate = edge - 0.75;
  return {
    pud: [[-g, -18, 1.5, 3.8], [g - 1, -54, 2.6, 1.8], [-g + 1, -112, 1.8, 3], [0, 9000, 1, 1], [0, 9000, 1, 1], [0, 9000, 1, 1]],
    covers: [[3.6, -28, 1.35], [-4.5, -40, 1.15], [3, -72, 1.35], [4, -5, 1.2], [-3, -112, 1], [5, -135, 1.2]],
    grates: [[-grate, -26, 0.65, 1.35], [grate, -38, 0.65, 1.35], [-grate, -58, 0.65, 1.35], [grate, -4, 0.65, 1.35], [-grate, -100, 0.65, 1.35], [grate, -78, 0.65, 1.35]],
  };
}
/** THE ground's material, on every street: what was painted, the light on it, and close to, what years and weather do to it. */
/**
 * The road's own crisp things (Cory: "make the city look better"; the lower half of the picture was a blur): brick setts in the gutters and a
 * line that leads the eye, a different one each street. Drawn in the shader, so they're as sharp at his feet as the screen is, and cost no
 * picture, no draw and no program. `edge`: half the road; z0 to z1: how far along the street.
 */
export interface Way {
  edge: number;
  lead: "rails" | "lane" | "chalk" | "yards";
  z0: number;
  z1: number;
}
// (Which ground each street has: Coral's cobbles, the Hoops court, the Gym's slabs, the Field's numbers.)
const LEADS = { rails: 0, lane: 1, chalk: 2, yards: 3 } as const;
export const wayOf = (w: Way) => ({ way: { value: new THREE.Vector4(w.edge, LEADS[w.lead], w.z0, w.z1) } });

export function groundMaterial(keep: Keep, kit: ReturnType<typeof surfaceArrays>, paint: THREE.DataTexture, light: THREE.DataTexture, A: Area, sun: THREE.Vector3, l: GroundLight, wet: Wet | null, near: GroundPlan["lamps"], fine: Fine = EVEN, way: Way = { edge: 12, lead: "rails", z0: -200, z1: 80 }): THREE.ShaderMaterial {
  return keep(
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        kitC: { value: kit.colour },
        kitR: { value: kit.relief },
        n: l.n,
        uPainted: PAINTED_SHADOWS,
        ...SUNU,
        ...WET,
        uTint: daylight.tint,
        uHigh: daylight.high,
        uT: l.t ?? { value: 0 },
        paint: { value: paint },
        fineX: { value: new THREE.Vector4(...fine.x) },
        fineZ: { value: new THREE.Vector4(...fine.z) },
        light: { value: light },
        sun: { value: sun },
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
        hi: { value: wet ? 1 : 0 },
        pud: { value: (wet ?? NONE).pud.map((v) => new THREE.Vector4(...v)) },
        covers: { value: (wet ?? NONE).covers.map((v) => new THREE.Vector3(...v)) },
        grates: { value: (wet ?? NONE).grates.map((v) => new THREE.Vector4(...v)) },
        lampAt: { value: Array.from({ length: 6 }, (_, i) => new THREE.Vector3(...(near[i]?.at ?? [0, -50, 0]))) },
        glitter: FINE.glitter,
        ...wayOf(way),
      },
      vertexShader: `attribute float aSide; attribute float aKerb; varying vec3 vW; varying float vSide; varying float vKerb;
      void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; vSide = aSide; vKerb = aKerb; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: wetted(`uniform vec4 fineX; uniform vec4 fineZ;
      float finer(float u, vec4 f) { return u < f.x ? u * f.z / f.x : u < f.y ? f.z + (u - f.x) * (f.w - f.z) / (f.y - f.x) : f.w + (u - f.y) * (1.0 - f.w) / max(1.0 - f.y, 0.0001); }
      uniform sampler2D paint; uniform sampler2D light; uniform float n; uniform vec3 sun; uniform vec3 sunC; uniform vec3 dayAmb; uniform vec3 nightAmb; uniform vec3 moon; uniform vec3 moonC;
      uniform vec3 hazeDay; uniform vec3 hazeNight; uniform float thick; uniform float clear; uniform vec4 area;
      ${SUN_HEAD}
      uniform float uPainted; uniform float uT; uniform float uHigh; uniform vec3 uTint; precision highp sampler2DArray; uniform sampler2DArray kitC; uniform sampler2DArray kitR;
      uniform float hi; uniform vec4 pud[${PUDDLES.length}]; uniform vec3 covers[${COVERS.length}]; uniform vec4 grates[${GRATES.length}]; uniform vec3 lampAt[6]; uniform float glitter; uniform vec4 way;
      varying vec3 vW; varying float vSide; varying float vKerb;
      float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float bar1(vec2 p, vec2 c, vec2 h) { vec2 q = abs(p - c) - h; return max(q.x, q.y); }
      // (Fine noise goes to its mean where a grain of it is under a couple of dots: it would shimmer as he walks.)
      float vn(vec2 p);
      float vf(vec2 p) { float w = max(fwidth(p.x), fwidth(p.y)); return mix(vn(p), 0.5, smoothstep(0.3, 0.8, w)); }
      // (u to the right, v toward the top of the figure; 3.4 feet wide, 6.4 tall.)
      float figure1(vec2 p, int n) {
        float a = bar1(p, vec2(0.0, 2.75), vec2(1.7, 0.45)), g = bar1(p, vec2(0.0, 0.0), vec2(1.7, 0.45)), d = bar1(p, vec2(0.0, -2.75), vec2(1.7, 0.45));
        float f = bar1(p, vec2(-1.25, 1.6), vec2(0.45, 1.6)), b = bar1(p, vec2(1.25, 1.6), vec2(0.45, 1.6)), e = bar1(p, vec2(-1.25, -1.6), vec2(0.45, 1.6)), c = bar1(p, vec2(1.25, -1.6), vec2(0.45, 1.6));
        if (n == 0) return min(min(min(a, b), min(c, d)), min(e, f));
        if (n == 1) return min(bar1(p, vec2(0.2, 0.0), vec2(0.5, 3.2)), min(bar1(p, vec2(-0.6, 2.6), vec2(0.6, 0.45)), d));
        if (n == 2) return min(min(min(a, b), min(g, e)), d);
        if (n == 3) return min(min(min(a, b), min(g, c)), d);
        if (n == 4) return min(min(f, g), min(b, c));
        return min(min(min(a, f), min(g, c)), d);
      }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main() {
        vec2 uv = (vW.xz - area.xy) / area.zw;
        vec4 pt = texture2D(paint, vec2(finer(uv.x, fineX), finer(uv.y, fineZ)));
        vec4 lt = texture2D(light, uv);
        float d = distance(cameraPosition, vW);
        float fine = 1.0 - smoothstep(22.0, 120.0, d);
        float road = smoothstep(0.8, 0.98, pt.a);
        float wood = 1.0 - smoothstep(0.02, 0.2, pt.a);
        float stone = smoothstep(0.5, 0.64, pt.a) * (1.0 - road);
        vec3 c = pt.rgb;
        // The grain of it: stones in the tar, sand in the concrete.
        // (The finest grain is gone by thirty feet, and sooner where a dot is smaller than the screen can hold: nothing glitters as he walks.)
        float near = 1.0 - smoothstep(16.0, 30.0, d);
        float g1 = vn(vW.xz * 7.0), g2 = mix(0.5, vn(vW.xz * 29.0), near * (1.0 - smoothstep(0.35, 1.0, length(fwidth(vW.xz * 29.0)))));
        c *= 1.0 + ((g1 - 0.5) * 0.2 * (1.0 - hi * road * 0.6) + (g2 - 0.5) * 0.34 * (1.0 - hi * road)) * fine * (road + stone * 0.45);
        c += step(0.93, g2) * 0.035 * road * near * (1.0 - hi);
        // Coral Street's tar: the kit's asphalt laid over the paint, its tone against its own average, gone even further off.
        vec3 tar = vec3(vW.x / 8.0, -vW.z / 8.0, 3.0);
        float onRoad = hi * road * (1.0 - smoothstep(30.0, 70.0, d));
        float grit = texture(kitC, tar).g / max(textureLod(kitC, tar, 9.0).g, 0.001);
        vec2 bend = texture(kitR, tar).xy * 2.0 - 1.0;
        c *= mix(1.0, clamp(grit, 0.55, 1.6), onRoad * 0.55);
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
        float iron = 0.0, lip = 0.0, water = 0.0, soak = 0.0;
        if (hi > 0.5) {
          float flat0 = 1.0 - step(0.25, vW.y);
          float top = road * flat0;
          float lum = max(pt.r, max(pt.g, pt.b));
          float g3 = vn(vW.xz * 2.6), g4 = vn(vW.xz * 0.7 + 11.0);
          // Paint worn as paint is: thin where wheels run, flaked off in patches, the tar coming through its pits.
          float paintOn = top * smoothstep(0.42, 0.6, lum);
          float flake = smoothstep(0.66, 0.82, vn(vW.xz * 1.7) * 0.42 + vn(vW.xz * 6.3) * 0.36 + g4 * 0.34);
          float wheel = 1.0 - smoothstep(0.4, 1.5, min(abs(abs(vW.x) - 3.4), abs(abs(vW.x) - 8.6)));
          float wear = clamp(flake * 0.75 + wheel * (0.22 + g3 * 0.5) + smoothstep(1.08, 1.35, grit) * 0.26, 0.0, 0.85);
          // (And all of it a little dull: paint on tar, not a lit sign.)
          c *= 1.0 - paintOn * 0.1;
          c = mix(c, vec3(0.235, 0.21, 0.2) * (0.9 + 0.3 * g2), paintOn * wear);
          // Squares of newer, blacker tar with a shine to their edge.
          vec2 pq = vW.xz / vec2(5.5, 8.5); vec2 pf = abs(fract(pq) - 0.5);
          float patchOn = step(0.86, h2(floor(pq) + 31.0)) * step(max(pf.x, pf.y * 1.08), 0.34 + (g3 - 0.5) * 0.03);
          c = mix(c, c * 0.72, patchOn * top * (1.0 - smoothstep(0.42, 0.55, lum)));
          // Pavement: every slab a shade of its own, a joint with a dark gap and a lit lip, a few cracked across, stains.
          float walk = stone * (1.0 - vKerb);
          vec2 sq = vW.xz / 3.0; vec2 sf = fract(sq); vec2 id = floor(sq);
          float sharp = 1.0 - smoothstep(0.015, 0.12, jw);
          c *= 1.0 + walk * (h2(id + 17.0) - 0.5) * 0.28;
          c = mix(c, c * vec3(1.07, 1.0, 0.9), walk * step(0.6, h2(id + 5.0)));
          c = mix(c, c * vec3(0.93, 0.97, 1.05), walk * step(h2(id + 29.0), 0.3));
          c *= 1.0 - walk * sharp * (1.0 - smoothstep(0.012, 0.03, min(sf.x, sf.y))) * 0.34;
          c += walk * sharp * (smoothstep(0.03, 0.045, min(sf.x, sf.y)) - smoothstep(0.06, 0.08, min(sf.x, sf.y))) * 0.075;
          float split = abs(sf.y - mix(h2(id + 1.0), h2(id + 2.0), sf.x) + (vn(vW.xz * 4.0) - 0.5) * 0.14);
          c *= 1.0 - walk * sharp * step(0.84, h2(id + 7.0)) * (1.0 - smoothstep(0.004, 0.018, split)) * 0.5;
          c *= 1.0 - walk * smoothstep(0.6, 0.82, vn(vW.xz * 0.5 + 40.0)) * 0.14 - walk * step(0.9, vn(vW.xz * 2.2 + 3.0)) * 0.2;
          c += walk * near * (step(0.92, g2) * 0.03 - step(g2, 0.1) * 0.05);
          // Kerb stones: pale granite, speckled, darkened toward the gutter; painted ones keep their red and yellow.
          float painted = step(0.3, max(pt.r, max(pt.g, pt.b)) - min(pt.r, min(pt.g, pt.b)));
          vec3 granite = mix(vec3(0.72, 0.69, 0.64), pt.rgb, painted * 0.85) * (0.9 + 0.2 * vn(vW.xz * 3.1)) + (step(0.84, vn(vW.xz * 23.0 + vW.y * 37.0)) - step(vn(vW.xz * 19.0 - vW.y * 31.0), 0.18)) * 0.055 * near;
          c = mix(c, granite * (0.74 + 0.26 * smoothstep(0.05, 0.4, vW.y)), vKerb);
          // Iron covers and gully grates, rubbed bright on their high places.
          for (int i = 0; i < ${COVERS.length}; i++) {
            vec2 o = vW.xz - covers[i].xy; float rr = covers[i].z * 0.74; float dd = length(o) / rr;
            if (dd < 1.22 && flat0 > 0.5) {
              float rim = smoothstep(0.86, 0.9, dd) - smoothstep(0.98, 1.02, dd);
              float ring = smoothstep(0.6, 0.64, dd) - smoothstep(0.68, 0.72, dd);
              vec2 kn = fract(o * 3.4) - 0.5;
              float knob = (1.0 - smoothstep(0.22, 0.32, max(abs(kn.x), abs(kn.y)))) * step(dd, 0.56);
              vec3 metal = vec3(0.085, 0.074, 0.066) * (0.85 + 0.35 * g1) + (rim + ring) * 0.055 + knob * (0.035 + 0.015 * sign(-kn.x - kn.y));
              metal = mix(metal, vec3(0.16, 0.09, 0.055), smoothstep(0.55, 0.8, vn(o * 2.5 + float(i) * 9.0)) * 0.6);
              float seat = step(1.02, dd);
              c = mix(metal, vec3(0.24, 0.225, 0.21) * (0.9 + 0.2 * g2), seat);
              c *= 1.0 - (smoothstep(0.98, 1.0, dd) - smoothstep(1.02, 1.05, dd)) * 0.55;
              iron = 1.0 - seat; lip = rim + knob;
            }
          }
          for (int i = 0; i < ${GRATES.length}; i++) {
            vec2 o = vW.xz - grates[i].xy; vec2 m = abs(o) / grates[i].zw;
            if (max(m.x, m.y) < 1.0 && flat0 > 0.5) {
              // Bars with a round top: lit on the side toward the sun, dark on the other, black down between them; a frame round.
              float at = fract(o.y * 2.6);
              float inside = step(m.x, 0.8) * step(m.y, 0.86);
              float across = clamp((at - 0.06) / 0.46, 0.0, 1.0);
              float iron1 = step(0.06, at) * step(at, 0.52);
              vec3 top1 = vec3(0.27, 0.25, 0.23) * (0.45 + 1.15 * sin(across * 3.14159) * (1.0 - across * 0.55)) * (0.85 + 0.3 * g1);
              vec3 down = vec3(0.012) + vec3(0.07, 0.06, 0.05) * smoothstep(0.8, 1.0, at);
              vec3 open1 = mix(down, top1, iron1) * (0.55 + 0.45 * smoothstep(0.8, 0.6, m.x));
              float edge = max(m.x, m.y);
              vec3 frame1 = vec3(0.24, 0.22, 0.2) + (smoothstep(0.93, 0.97, edge) - smoothstep(0.97, 1.0, edge)) * 0.14;
              c = mix(frame1, open1, inside);
              iron = mix(1.0, iron1, inside); lip = inside * iron1 * (1.0 - smoothstep(0.1, 0.35, abs(across - 0.3)));
            }
          }
          // Where water lies (none seen from further than forty feet: far off it reads as a pale spot): a soaked dark edge round it.
          for (int i = 0; i < ${PUDDLES.length}; i++) {
            float dd = length((vW.xz - pud[i].xy) / pud[i].zw) + (vn(vW.xz * 0.9) - 0.5) * 0.4 + (vn(vW.xz * 3.1) - 0.5) * 0.07;
            // (Only after dark: by day a puddle seen from above is a gray hole in the road or a white spot on it, and it's sunny.)
            float nigh = (1.0 - smoothstep(28.0, 40.0, d)) * smoothstep(0.35, 0.9, n);
            water = max(water, (1.0 - smoothstep(0.86, 1.02, dd)) * flat0 * nigh);
            soak = max(soak, smoothstep(0.82, 0.96, dd) * (1.0 - smoothstep(1.04, 1.14, dd)) * flat0 * nigh);
          }
          c *= 1.0 - soak * 0.5;
        }
        // The road's own ground, sharp at his feet. Big shapes first, then joints and stains, the finest grain only near (farther it would flicker).
        float onWay = max(road, smoothstep(0.15, 0.25, pt.a) * (1.0 - step(0.45, pt.a))) * step(abs(vW.x), way.x) * (1.0 - step(0.25, vW.y)) * step(way.z, vW.z) * step(vW.z, way.w);
        float steel = 0.0;
        {
          vec2 gp = mat2(0.8, -0.6, 0.6, 0.8) * vW.xz * 4.0;
          vec2 gi = floor(gp), gf = fract(gp) - 0.5 - (vec2(h2(gi + 3.0), h2(gi + 9.0)) - 0.5) * 0.5;
          float gh = h2(gi), gw = length(fwidth(gp));
          float grain = (1.0 - smoothstep(0.3 - gw * 0.5, 0.3 + gw * 0.5, length(gf))) * road * (1.0 - smoothstep(0.2, 0.45, gw)) * (1.0 - smoothstep(10.0, 20.0, d));
          c *= 1.0 + grain * (step(0.85, gh) * 0.3 - step(gh, 0.12) * 0.25);
          if (way.y < 0.5) {
            // Coral Street: warm grey sandstone setts kerb to kerb, the old tram line down the middle, sand off the beach at the kerbs.
            // What is painted (the name, the court, the crossings) lies on the stones at full strength, chipped in the joints.
            float ax = abs(vW.x);
            float on1 = onWay * (1.0 - vKerb) * step(ax, way.x) * (1.0 - iron);
            vec2 uvr = vec2(vW.x / 0.46, vW.z / 0.34);
            uvr.y += (vn(vec2(vW.x * 0.45, vW.z * 0.12)) - 0.5) * 0.7;
            float row = floor(uvr.y);
            uvr.x += 0.5 * mod(row, 2.0) + (vn(vec2(row * 3.7, 1.0)) - 0.5) * 0.6;
            vec2 cw = fwidth(vW.xz) / vec2(0.46, 0.34), ci = floor(uvr), cf = fract(uvr) - 0.5;
            float ch = h2(ci + 5.0);
            // (Rounded corners; gone to their mean tone where a stone is a few dots, so nothing flickers.)
            float far1 = smoothstep(0.16, 0.45, max(cw.x, cw.y));
            float edge = length(max(abs(cf) - vec2(0.25, 0.21), 0.0)) + (vf(vW.xz * 7.0) - 0.5) * 0.08 * (1.0 - far1);
            float gap = mix(smoothstep(0.18, 0.18 + max(cw.x, cw.y) * 1.5, edge), 0.14, far1);
            float round1 = mix(dot(cf, vec2(sign(sun.x), sign(sun.z))) * 0.4 - dot(cf, cf) * 0.45 + 0.08, 0.0, far1);
            vec3 stone1 = mix(vec3(0.405, 0.38, 0.34), vec3(0.45, 0.405, 0.345), step(0.6, ch));
            stone1 = mix(stone1, vec3(0.29, 0.28, 0.275), step(ch, 0.18));
            stone1 *= mix(0.86 + 0.28 * h2(ci + 11.0), 1.0, far1) * (1.0 + round1 * 0.45);
            // (Where wheels and feet have gone for years the stones are rubbed paler and smoother.)
            float rubbed = smoothstep(0.45, 0.7, vn(vec2(vW.x * 0.5, vW.z * 0.09) + 13.0));
            stone1 = mix(stone1, vec3(0.47, 0.44, 0.39), rubbed * 0.4);
            vec3 laid = mix(stone1, vec3(0.2, 0.175, 0.15), gap) * (0.94 + 0.12 * g1);
            // One or two honest patches of tar where it was dug up.
            vec2 wob = vec2(vn(vW.xz * 1.3), vn(vW.xz * 1.3 + 8.0)) * 0.7 - 0.35;
            vec2 t1 = abs(vW.xz + wob - vec2(-7.2, -27.0)) - vec2(2.1, 3.4), t2 = abs(vW.xz + wob - vec2(6.6, -56.0)) - vec2(1.7, 2.5);
            float tar1 = 1.0 - smoothstep(-0.05, 0.05, min(max(t1.x, t1.y), max(t2.x, t2.y)));
            laid = mix(laid, vec3(0.2, 0.185, 0.18) * (0.9 + 0.2 * g2) * (1.0 + grain * (gh - 0.5) * 0.5), tar1);
            // Oil and old spills.
            laid *= 1.0 - smoothstep(0.66, 0.78, vn(vW.xz * vec2(0.42, 0.27) + 21.0)) * 0.2;
            float most = max(pt.r, max(pt.g, pt.b)), least = min(pt.r, min(pt.g, pt.b));
            float painted1 = max(smoothstep(0.36, 0.46, most), smoothstep(0.09, 0.14, most - least));
            float chip = 1.0 - smoothstep(0.7, 0.82, vn(vW.xz * 2.1 + 31.0) * 0.6 + vf(vW.xz * 8.0) * 0.4) * 0.75;
            laid *= 0.6;
            laid = mix(laid, pt.rgb * (0.62 + 0.08 * g1), painted1 * (1.0 - gap * 0.55) * chip);
            c = mix(c, laid, on1);
            // The rails: dull iron, bright along the top.
            float aw = fwidth(vW.x);
            float dr = abs(ax - 2.35);
            float iron1 = on1 * (1.0 - smoothstep(0.2 - aw, 0.2 + aw, dr));
            c = mix(c, vec3(0.17, 0.12, 0.1) * (0.85 + 0.3 * g1), iron1);
            steel = iron1 * (1.0 - smoothstep(0.055 - aw, 0.055 + aw, abs(ax - 2.43)));
            c = mix(c, vec3(0.42, 0.39, 0.36), steel);
            c *= 1.0 - iron1 * (1.0 - smoothstep(0.05 - aw, 0.05 + aw, abs(ax - 2.28))) * 0.75;
            // Sand: drifts of it from the kerb, deeper in places, with a thin scatter past their edge.
            float drift = vn(vec2(vW.z * 0.13, sign(vW.x) * 5.0)) * 5.6 + (vn(vW.xz * 0.9) - 0.5) * 2.2 + (vn(vW.xz * 3.7) - 0.5) * 0.7 - 0.5;
            float in1 = way.x - ax;
            float sand = on1 * (1.0 - smoothstep(drift - 0.7, drift + 0.7, in1));
            float thin = on1 * (1.0 - smoothstep(drift, drift + 2.6, in1)) * smoothstep(0.55, 0.85, vn(vW.xz * 2.3 + 4.0));
            vec3 grit1 = vec3(0.47, 0.39, 0.27) * (0.9 + 0.2 * vn(vW.xz * 1.3)) * (1.0 + grain * (gh - 0.5) * 0.5);
            c = mix(c, grit1, clamp(sand * 0.88 + thin * 0.35, 0.0, 0.9));
          } else if (way.y < 1.5) {
            // Hoops: a court painted the length of the street, crisp, on coarse dark tar, worn through and scuffed by shoes.
            float on1 = onWay * (1.0 - vKerb) * (1.0 - iron);
            vec3 tar = vec3(0.235, 0.22, 0.235) * (0.86 + 0.28 * vn(vW.xz * 0.33)) * (1.0 + grain * (gh - 0.5) * 0.45);
            // (Courts 46 feet long end to end, the first beginning at z 4.5 where the painted one was.)
            float run = vW.z - 4.5, which = floor(run / 46.0);
            vec2 q = vec2(vW.x, run - which * 46.0);
            float half1 = q.y < 23.0 ? q.y : 46.0 - q.y;
            float aa = max(fwidth(vW.x), fwidth(vW.z)) * 0.8 + 0.001;
            float inside = 1.0 - smoothstep(-aa, aa, abs(q.x) - 11.8);
            float key = bar1(vec2(q.x, half1), vec2(0.0, 6.3), vec2(4.6, 6.3));
            float jump = max(length(vec2(q.x, half1 - 12.6)) - 4.6, 12.6 - half1);
            float ring = length(vec2(q.x, q.y - 23.0)) - 4.4;
            float arc = max(length(vec2(q.x, half1 - 4.5)) - 9.9, 4.5 - half1);
            float line1 = min(min(abs(abs(q.x) - 11.0), abs(q.y - 23.0)), min(min(abs(key), abs(jump)), min(abs(ring), abs(arc))));
            line1 = min(line1, max(abs(abs(q.x) - 9.9), half1 - 4.5));
            line1 = min(line1, min(half1, 46.0 - half1));
            vec3 court = mod(which, 2.0) < 0.5 ? vec3(0.09, 0.44, 0.47) : vec3(0.17, 0.3, 0.52);
            court = mix(court, vec3(0.86, 0.36, 0.22), 1.0 - smoothstep(-aa, aa, min(min(key, jump), ring)));
            court = mix(court, vec3(0.93, 0.9, 0.82), 1.0 - smoothstep(0.28 - aa, 0.28 + aa, line1));
            // (Flaked and worn: big scrapes where play is, small chips everywhere.)
            float flake = smoothstep(0.62, 0.72, vn(vW.xz * 0.55 + 9.0) * 0.55 + vn(vW.xz * 2.6) * 0.3 + vf(vW.xz * 9.0) * 0.15);
            vec3 laid = mix(tar, court * (0.9 + 0.2 * vn(vW.xz * 0.8)) * (1.0 + grain * (gh - 0.5) * 0.3), inside * (1.0 - flake * 0.75));
            // Sneaker marks: short bent black scuffs.
            vec2 ci = floor(vW.xz / 2.6), cf = (vW.xz / 2.6 - ci - 0.5) * 2.6;
            float an = h2(ci + 2.0) * 6.28;
            vec2 rf = vec2(cos(an) * cf.x + sin(an) * cf.y, cos(an) * cf.y - sin(an) * cf.x);
            float mark = max(abs(rf.y - rf.x * rf.x * 0.5) - 0.07, abs(rf.x) - 0.55);
            laid *= 1.0 - (1.0 - smoothstep(-aa, aa + 0.02, mark)) * step(0.62, h2(ci + 7.0)) * 0.45 * (1.0 - smoothstep(0.1, 0.3, aa));
            // The crossings and the street's name stay on top.
            float most = max(pt.r, max(pt.g, pt.b));
            float white1 = smoothstep(0.62, 0.72, min(pt.r, pt.g)) * (1.0 - inside);
            laid *= 0.66;
            laid = mix(laid, pt.rgb * 0.62, white1 * (1.0 - flake * 0.7));
            c = mix(c, laid, on1);
          } else if (way.y < 2.5) {
            // Gym: big worn concrete slabs with grass in the joints, chalk drawings on them.
            float on1 = onWay * (1.0 - vKerb) * (1.0 - iron);
            vec2 uvr = vec2(vW.x / 6.5 + 0.5, vW.z / 7.5);
            uvr.y += 0.5 * mod(floor(uvr.x), 2.0);
            vec2 ci = floor(uvr), cf = (uvr - ci - 0.5) * vec2(6.5, 7.5);
            float aa = max(fwidth(vW.x), fwidth(vW.z)) * 0.8 + 0.001;
            float ch = h2(ci + 4.0);
            vec3 slab = mix(vec3(0.43, 0.42, 0.39), vec3(0.5, 0.47, 0.41), h2(ci)) * (0.9 + 0.2 * vn(vW.xz * 0.45)) * (0.96 + 0.08 * g1) * (1.0 + grain * (gh - 0.5) * 0.35);
            slab *= 1.0 - smoothstep(0.62, 0.8, vn(vW.xz * 0.7 + 17.0)) * 0.18;
            // (A crack across some slabs.)
            float crack = abs(cf.y - (ch - 0.5) * 4.0 - cf.x * (h2(ci + 8.0) - 0.5) - (vn(cf * 1.4 + ci) - 0.5) * 1.3);
            slab *= 1.0 - (1.0 - smoothstep(0.02, 0.05 + aa, crack)) * step(0.66, ch) * 0.45;
            float seam = min(6.5 * 0.5 - abs(cf.x), 7.5 * 0.5 - abs(cf.y)) + (vf(vW.xz * 4.0) - 0.5) * 0.07;
            float joint = 1.0 - smoothstep(0.09 - aa, 0.09 + aa, seam);
            float tuft = smoothstep(0.5, 0.68, vn(vW.xz * 0.6 + 2.0)) * (1.0 - smoothstep(0.1, 0.3 + aa, seam - (vf(vW.xz * 6.0) - 0.4) * 0.45));
            vec3 laid = mix(slab, vec3(0.19, 0.17, 0.15), joint);
            laid = mix(laid, mix(vec3(0.22, 0.4, 0.14), vec3(0.46, 0.6, 0.22), vf(vW.xz * 11.0)), tuft);
            // Chalk: on two slabs in five a drawing: hopscotch, a sun, rings.
            float draw = 9.0;
            float pick = h2(ci + 31.0);
            vec2 w1 = cf + vec2(vn(vW.xz * 3.0), vn(vW.xz * 3.0 + 5.0)) * 0.14 - 0.07;
            if (pick < 0.16) {
              vec2 hs = vec2(w1.x, mod(w1.y + 2.7, 1.35) - 0.675);
              float two = step(1.0, mod(floor((w1.y + 2.7) / 1.35), 2.0));
              float box1 = bar1(vec2(abs(hs.x) - 0.67 * two, hs.y), vec2(0.0), vec2(0.67));
              draw = max(abs(box1), abs(w1.y) - 2.75) - 0.08;
            } else if (pick < 0.28) {
              float r1 = length(w1), ang = atan(w1.y, w1.x);
              float rays = max(abs(fract(ang * 1.5915) - 0.5) * r1 * 0.63, max(1.35 - r1, r1 - 2.2));
              draw = min(abs(r1 - 1.0), rays) - 0.08;
            } else if (pick < 0.4) {
              float r1 = length(w1);
              draw = min(min(abs(r1 - 0.5), abs(r1 - 1.3)), abs(r1 - 2.1)) - 0.08;
            }
            vec3 chalk = pick < 0.16 ? vec3(0.95, 0.93, 0.88) : pick < 0.28 ? vec3(0.98, 0.8, 0.28) : h2(ci + 12.0) < 0.5 ? vec3(0.95, 0.5, 0.6) : vec3(0.42, 0.72, 0.95);
            laid = mix(laid, chalk, (1.0 - smoothstep(-aa, aa, draw)) * (0.55 + 0.45 * vf(vW.xz * 13.0)));
            float most = max(pt.r, max(pt.g, pt.b)), least = min(pt.r, min(pt.g, pt.b));
            float painted1 = max(smoothstep(0.42, 0.55, most), smoothstep(0.16, 0.24, most - least));
            float chip = 1.0 - smoothstep(0.55, 0.75, vn(vW.xz * 1.6 + 31.0) * 0.6 + vf(vW.xz * 7.0) * 0.4) * 0.85;
            laid *= 0.56;
            laid = mix(laid, pt.rgb * 0.62, painted1 * (1.0 - joint * 0.7) * chip);
            c = mix(c, laid, on1);
          } else {
            // Field: dark tar with patches, and yard lines and stencil numbers as on a field.
            float on1 = onWay * (1.0 - vKerb) * (1.0 - iron);
            vec3 tar = vec3(0.17, 0.165, 0.175) * (0.85 + 0.3 * vn(vW.xz * 0.21)) * (1.0 + grain * (gh - 0.5) * 0.55);
            vec2 cell = vec2(vW.x / 9.0, vW.z / 13.0), ci = floor(cell);
            vec2 at1 = vec2(h2(ci + 1.0), h2(ci + 2.0)) * 0.3 + 0.35, hs = vec2(h2(ci + 3.0), h2(ci + 4.0)) * 0.2 + 0.12;
            vec2 pq = abs(cell - ci - at1) - hs;
            float patch1 = max(pq.x * 9.0, pq.y * 13.0) + (vn(vW.xz * 2.0) - 0.5) * 0.25;
            float aa = max(fwidth(vW.x), fwidth(vW.z)) * 0.8 + 0.001;
            tar = mix(tar, tar * (h2(ci + 6.0) < 0.5 ? 0.68 : 1.38), (1.0 - smoothstep(-aa, aa, patch1)) * step(0.45, h2(ci + 9.0)));
            tar *= 1.0 - (1.0 - smoothstep(0.03, 0.09 + aa, abs(patch1))) * step(0.45, h2(ci + 9.0)) * 0.4;
            // Numbers at these places along the road: ten to fifty, and the forty behind where one arrives.
            float near1 = 99.0, zc = 0.0; int ten = 0;
            if (abs(vW.z + 34.0) < 9.0) { zc = -34.0; ten = 1; }
            else if (abs(vW.z + 70.0) < 9.0) { zc = -70.0; ten = 2; }
            else if (abs(vW.z + 100.0) < 9.0) { zc = -100.0; ten = 3; }
            else if (abs(vW.z + 146.0) < 9.0) { zc = -146.0; ten = 4; }
            else if (abs(vW.z + 184.0) < 9.0) { zc = -184.0; ten = 5; }
            else if (abs(vW.z - 39.8) < 8.0) { zc = 39.8; ten = 4; }
            float white1 = 0.0;
            if (ten > 0) {
              vec2 q = vec2(vW.x, zc - vW.z);
              near1 = min(figure1(q - vec2(-2.5, 0.0), ten), figure1(q - vec2(2.5, 0.0), 0));
              // (A stencil's gap across each figure.)
              near1 = max(near1, 0.11 - abs(q.y - 1.3));
              white1 = 1.0 - smoothstep(-aa, aa, near1);
              white1 = max(white1, 1.0 - smoothstep(0.3 - aa, 0.3 + aa, abs(abs(q.y) - 6.0)));
            }
            // Hash marks every yard and a half between.
            float hz = abs(mod(vW.z, 3.6) - 1.8);
            float hash1 = max(hz - 0.14, abs(abs(vW.x) - 8.0) - 0.9);
            white1 = max(white1, 1.0 - smoothstep(-aa, aa, hash1));
            float chip = smoothstep(0.6, 0.76, vn(vW.xz * 1.1 + 31.0) * 0.5 + vf(vW.xz * 4.0) * 0.3 + vf(vW.xz * 13.0) * 0.2);
            vec3 laid = mix(tar, vec3(0.9, 0.87, 0.78), white1 * (1.0 - chip * 0.7));
            // (What else is painted here, the name, the ball, the chalked plays: on top, away from the numbers.)
            float most = max(pt.r, max(pt.g, pt.b)), least = min(pt.r, min(pt.g, pt.b));
            float painted1 = max(smoothstep(0.42, 0.55, most), smoothstep(0.14, 0.22, most - least)) * (ten > 0 ? 0.0 : 1.0);
            laid *= 0.62;
            laid = mix(laid, pt.rgb * 0.62, painted1 * (1.0 - chip * 0.6));
            c = mix(c, laid, on1);
          }
        }
        road = max(road, onWay * (1.0 - vKerb));
        // By day: the sun, less the shadows on it, and the glare of a low sun on the road. By night: the pools of the lamps.
        // (The painted shadows of the ground, all of them through this one place: real sun shadows switch them off with PAINTED.)
        // (Near him the real sun shadow stands in the painted one's place: never both.)
        float real = sunShade(vW, vW + vec3(0.0, 0.08, 0.0)), sh = lt.a * uPainted * (1.0 - sunIn(vW)) + real;
        vec3 V = normalize(cameraPosition - vW);
        float glare = pow(max(dot(reflect(-V, vec3(0.0, 1.0, 0.0)), sun), 0.0), 9.0) * mix(0.95, 0.6, clamp(uTint.r - uTint.b, 0.0, 0.7) / 0.7);
        // (By day the road a step up, so that he and his shadow stand on something.)
        vec3 day = c * (1.0 + 0.75 * road) * (dayAmb + sunC * sun.y * (1.0 - sh * 0.96)) + sunC * glare * (0.16 * road + 0.07 * (1.0 - road)) * (1.0 - sh) * (0.55 + g2 * 0.9);
        // The two tracks the wheels have polished: they throw the low sun back.
        // (Nobody may see a band: they wander, their edge is as wide as they are, and they come and go along the road.)
        float wander = (vn(vec2(vW.z * 0.045, vW.x > 0.0 ? 3.0 : 9.0)) - 0.5) * 2.6;
        float track = road * (1.0 - smoothstep(0.0, 2.6, abs(abs(vW.x) - 3.4 + wander))) * smoothstep(0.3, 0.75, vn(vec2(vW.x * 0.35, vW.z * 0.11) + 7.0));
        day += sunC * pow(max(dot(reflect(-V, vec3(0.0, 1.0, 0.0)), sun), 0.0), 4.0) * track * 0.07 * (1.0 - sh);
        float damp = road * smoothstep(0.5, 0.7, vn(vW.xz * 0.11 + 4.0));
        day = day * (1.0 - damp * 0.16) + sunC * glare * damp * 0.22 * (1.0 - sh);
        // (Never so bright that the road loses its grain.)
        day /= 1.0 + 0.3 * max(max(day.r, max(day.g, day.b)) - 0.45, 0.0) * road;
        // (Gold where the sun lies on the tar, a clear blue one can see into where it doesn't; what is painted on it stays as it is. High sun: whiter.)
        // (On the roadway it is what was laid there that counts, not the paint sheet under it.)
        vec3 laidOn = mix(pt.rgb, c, onWay);
        float most = max(laidOn.r, max(laidOn.g, laidOn.b)), hue = smoothstep(0.35, 0.6, (most - min(laidOn.r, min(laidOn.g, laidOn.b))) / max(most, 0.001)), tarOn = road * (1.0 - smoothstep(0.22, 0.5, most)) * (1.0 - hue) * (1.0 - 0.85 * onWay);
        day *= mix(mix(vec3(1.0), mix(mix(vec3(0.98, 1.17, 1.6), vec3(1.36, 1.2, 0.94), clamp((uTint.r - uTint.b) * 2.5, 0.0, 1.0)), vec3(1.24, 1.34, 1.68), uHigh), tarOn), mix(mix(vec3(1.6, 1.5, 1.32), vec3(3.4, 2.4, 1.55), hue), vec3(2.3, 2.5, 2.65), tarOn), clamp(sh, 0.0, 1.0));
        day += sunC * steel * (0.06 + 0.5 * pow(max(dot(reflect(-V, vec3(0.0, 1.0, 0.0)), sun), 0.0), 5.0)) * (1.0 - sh);
        vec3 pools = lt.rgb * lt.rgb; pools *= (0.12 + 2.6 * max(pools.r, max(pools.g, pools.b))) * vec3(2.6, 1.75, 0.92);
        float sheenN = pow(max(dot(reflect(-V, vec3(0.0, 1.0, 0.0)), moon), 0.0), 20.0);
        // The road was hosed at dusk: where it is still wet the lamps and the shop windows lie in it, drawn out toward you.
        vec2 away = normalize(vW.xz - cameraPosition.xz) / area.zw;
        vec3 l1 = texture2D(light, uv + away * 5.0).rgb, l2 = texture2D(light, uv + away * 11.0).rgb, l3 = texture2D(light, uv + away * 19.0).rgb;
        vec3 smear = l1 * l1 * 0.9 + l2 * l2 * 0.7 + l3 * l3 * 0.5;
        // (Only near a lamp, and warm: laid over the whole road it made the night olive.)
        smear *= (0.08 + 0.92 * smoothstep(0.35, 1.3, max(smear.r, max(smear.g, smear.b)))) * vec3(1.15, 0.86, 0.62);
        float wet = road * (0.25 + 0.75 * smoothstep(0.42, 0.66, vn(vW.xz * 0.11 + 4.0))) * (0.7 + 0.5 * g1);
        float graze = pow(1.0 - V.y, 3.0);
        // (The navy of a night is set for near-black tar; the roadway laid here is paler and went royal blue, so it takes less of the blue.)
        vec3 night = c * (mix(nightAmb, nightAmb * vec3(1.7, 1.0, 0.45), onWay) * (1.0 - 0.75 * clamp(max(pools.r, max(pools.g, pools.b)), 0.0, 1.0)) + pools + moonC * moon.y) * (1.0 - wet * 0.3) + pools * 0.035 * (0.4 + g2) + moonC * sheenN * 0.2 * road + smear * wet * 0.5 * graze;
        // (What is painted on the road keeps some of its color after dark, more under a lamp.)
        night *= 1.0 + road * smoothstep(0.09, 0.15, max(pt.r, max(pt.g, pt.b))) * (0.45 + 0.35 * clamp(pools.r, 0.0, 1.0));
        if (hi > 0.5) {
          float low = pow(1.0 - clamp(V.y, 0.0, 1.0), 4.0);
          // The road's shine at a low angle: each stone turns a little its own way, and some throw the sun back.
          vec3 bump = normalize(vec3(bend.x, 1.0, -bend.y));
          day *= 1.0 + dot(bump.xz, normalize(sun.xz)) * 0.6 * onRoad * (1.0 - sh) * (1.0 - water);
          float spark = glitter > 0.5 ? pow(max(dot(reflect(-V, bump), sun), 0.0), 90.0) * near : 0.0;
          day += (sunC * spark * 0.03 * road + vec3(0.5, 0.66, 0.85) * uTint * low * 0.13 * road) * (1.0 - sh * 0.8);
          day += sunC * iron * (0.04 + lip * 0.3) * (0.35 + 2.0 * pow(max(dot(reflect(-V, bump), sun), 0.0), 8.0)) * (1.0 - sh);
          night += pools * iron * lip * 0.25;
          if (water > 0.001) {
            // Water gives back what is over it: the sky, the house fronts either side, the lamps.
            // (A small slow ripple crosses it.)
            vec3 N = normalize(vec3((vn(vW.xz * 6.0 + vec2(uT * 0.5, uT * 0.3)) - 0.5) * 0.018, 1.0, (vn(vW.xz * 6.0 + vec2(8.0 - uT * 0.4, uT * 0.45)) - 0.5) * 0.018));
            vec3 R = reflect(-V, N); float up = clamp(R.y, 0.0, 1.0);
            // A clear sky with a white cloud or two lying in it.
            vec3 skyD = mix(vec3(0.74, 0.87, 0.98), vec3(0.34, 0.6, 0.92), smoothstep(0.05, 0.7, up));
            vec2 high = R.xz / (up + 0.35) * 1.5 + vW.xz * 0.05;
            float cloud = smoothstep(0.42, 0.66, vn(high) * 0.7 + vn(high * 2.7 + 4.0) * 0.3);
            skyD = mix(skyD, vec3(0.98, 0.97, 0.95), cloud * 0.85);
            skyD *= uTint;
            vec3 skyN = mix(vec3(0.2, 0.17, 0.3), vec3(0.03, 0.04, 0.1), smoothstep(0.02, 0.6, up));
            float t = ((R.x > 0.0 ? 24.0 : -24.0) - vW.x) / (abs(R.x) < 0.001 ? 0.001 : R.x);
            float hy = R.y * t, hz = vW.z + R.z * t;
            float soft = 0.6 + d * 0.03;
            float roof = 26.0 + 8.0 * h2(vec2(floor(hz / 14.0), 2.0));
            float house = (1.0 - smoothstep(roof - soft * 2.0, roof + soft * 2.0, hy)) * smoothstep(-96.0, -84.0, hz);
            vec2 wn = fract(vec2(hz / 3.6, hy / 7.0)) - 0.5;
            float pane = (1.0 - smoothstep(0.12, 0.38, abs(wn.x))) * (1.0 - smoothstep(0.14, 0.42, abs(wn.y)));
            vec3 front = mix(vec3(0.62, 0.3, 0.22), vec3(0.86, 0.76, 0.56), h2(vec2(floor(hz / 14.0), R.x > 0.0 ? 1.0 : 0.0)));
            vec3 seenD = mix(skyD, mix(front, vec3(0.3, 0.42, 0.58), pane), house * 0.45);
            vec3 seenN = mix(skyN, mix(front * 0.09, vec3(1.1, 0.78, 0.4), pane * step(0.45, h2(floor(vec2(hz / 3.6, hy / 7.0))))), house);
            for (int i = 0; i < 6; i++) {
              float a = max(dot(R, normalize(lampAt[i] - vW)), 0.0);
              seenN += vec3(1.6, 1.15, 0.62) * (pow(a, 900.0) * 1.4 + pow(a, 90.0) * 0.14);
              seenD += vec3(0.5) * pow(a, 2500.0);
            }
            // (Seen from low down it is mostly the sky that lies in it.)
            seenD = mix(seenD, mix(skyD, vec3(0.66, 0.8, 0.94) * uTint, 0.5), low * 0.6);
            seenN = mix(seenN, max(seenN, skyN), low * 0.6);
            // (Dark wet road looking down into it; the sky lies in it only seen at a flat angle.)
            float mirror = 0.1 + 0.75 * low;
            day = mix(day, mix(day * 0.42, seenD * 0.74, mirror), water);
            night = mix(night, mix(night * 0.4, seenN, mirror + 0.1), water);
          }
        }
        night += (vec3(0.05, 0.08, 0.14) + pools * 0.4) * steel;
        // (Real shade is cool, and a firm dark spot holds each of his feet to the ground.)
        day *= mix(vec3(1.0), SUN_SHADE, real);
        day *= mix(vec3(1.0), CLOUDED, cloudOver(vW) * (1.0 - real));
        day = mix(day, sunEdge(day, clamp(sh, 0.0, 1.0)), 0.4);
        float under = underFeet(vW);
        day *= 1.0 - 0.5 * under;
        night *= 1.0 - 0.4 * under;
        vec3 col = mix(day, night, n) * vSide;
        float far = max(length(vW.xz) - clear, 0.0);
        col = mix(col, mix(hazeDay, hazeNight, n), 1.0 - exp(-far * thick));
        gl_FragColor = vec4(col, 1.0);
      }`),
    }),
  );
}

/** The ground itself: the road as one sheet, every pavement half a foot up with its kerb. */
export async function ground(p: GroundPlan, l: GroundLight, keep: Keep, aniso: number, rest: () => Promise<void> | void = () => undefined, of?: { area: Area; paint: Atlas; /** The whole sheet, out to where nobody goes. */ all: Slab; wet?: Wet; way?: Way; kerbs?: (ax: number, az: number, bx: number, bz: number) => boolean }): Promise<THREE.Mesh> {
  const A = of?.area ?? AREA;
  const pos: number[] = [];
  const side: number[] = [];
  const kerb: number[] = [];
  const quad = (a: V3, b: V3, c: V3, d: V3, k: number) => {
    for (const v of [a, b, c, a, c, d]) {
      pos.push(...v);
      side.push(k);
      kerb.push(0);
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
  // (Coral Street first: its kerbs are laid stone by stone.)
  if (!of || of.kerbs)
    for (const s of p.walks)
      kerbStones(s, (a, b, c, d, k0, k1) => {
        for (const [v, k] of [[a, k0], [b, k0], [c, k1], [a, k0], [c, k1], [d, k1]] as const) (pos.push(...v), side.push(k), kerb.push(1));
      }, roll(23), of?.kerbs);
  const g = keep(new THREE.BufferGeometry());
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 1));
  g.setAttribute("aKerb", new THREE.Float32BufferAttribute(kerb, 1));
  const near = [...p.lamps].filter((q) => q.at[1] > 7).sort((a, b) => Math.hypot(a.at[0], a.at[2] + 45) - Math.hypot(b.at[0], b.at[2] + 45));
  // (Painted and sent to the graphics chip a piece at a time, as the other streets' is.)
  const a = of?.paint ?? painting(p);
  await rest();
  const paint = await sheetOf(a, keep, aniso, rest);
  await rest();
  const b = halfOf(lighting(p, A));
  await rest();
  const light = await sheetOf(b, keep, 1, rest);
  // (Light and the stuff it lies on are numbers, not colors.)
  light.colorSpace = THREE.NoColorSpace;
  light.wrapS = light.wrapT = paint.wrapS = paint.wrapT = THREE.ClampToEdgeWrapping;
  // The road's own tar and stones are the kit's (surface.ts): a colour and a bump, mipmapped, so nothing glitters.
  await surfacesReady(rest);
  const kit = surfaceArrays(aniso);
  const m = groundMaterial(keep, kit, paint, light, A, p.sun, l, of ? (of.wet ?? null) : { pud: PUDDLES, covers: COVERS, grates: GRATES }, near, of ? EVEN : fineFor(AREA), of?.way);
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -2;
  mesh.userData["sunStill"] = standIns(p.casters, keep);
  mesh.userData["shines"] = shines(p);
  mesh.userData["sunWay"] = p.sun.clone().normalize();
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
