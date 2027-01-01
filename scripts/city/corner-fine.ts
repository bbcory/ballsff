/**
 * City · the corner from DRIP SHOP to FRESH CUTS taken to its final standard (CITY-GRAPHICS.md). Laid over the painted house: plaster with
 * bumps and chips round every window and sign, a stone plinth, rounded frames, sills and shutters that stand out, a stone arch at Number 14,
 * glass that mirrors sky and street, and dark where things meet. Two draws in all: the kit's one, and one see-through for glass and shadow.
 * The wall is at x = -24 and faces the street; a place on it is z (running toward the sea as it goes down) and y. Feet.
 */
import * as THREE from "three";
import { daylight } from "./town-day";
import { town } from "./town";
import { col, type Keep } from "@/components/park/courts/kit";
import { SIGN } from "./corner-paint";
import { type Piece, windowThings } from "./corner-windows";
import { recordThings, shoeThings } from "./corner-shoes";
import { COURT_WORDS, COURT_X, courtMural } from "./court-mural";
import { louFine } from "./lou-fine";
import { laneFronts } from "./lane-fronts";
import type { Hours } from "./corner-kit";
import { rounded, type Surf, Surfaces, surfacesReady } from "./surface";
import { roomsOff } from "./rooms";

const X = -24;
/** A piece of the wall: from z `a` to z `b` (a > b: left to right as you face it), from `y0` up to `y1`. */
type Rect = [a: number, b: number, y0: number, y1: number];

export async function fineCorner(o: { H: Hours; u: { n: { value: number } }; keep: Keep; aniso: number; /** What each upper window is (0, 1: shutters, 2: a balcony door), a row a floor. */ bays: number[][]; rest?: () => Promise<void> | void }): Promise<THREE.Object3D[]> {
  await surfacesReady(o.rest);
  // (Where it goes between the parts. Not on a start on Hoops Street or the Field: there it is built in one piece, as on the live City.)
  const more = town.asLive ? undefined : o.rest;
  const S = new Surfaces(o.H);
  const white = new THREE.Color(1, 1, 1);
  const [coral, trim, teal, green, red, stoneT, navy] = ["#e58a6e", "#f6efe2", "#1f6f74", "#3a9c80", "#b23a48", "#efe9dc", "#27324f"].map((c) => col(c)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color];
  // (The kit's plaster is a little under white: lifted so that the house keeps its coral.)
  coral.multiply(new THREE.Color(1.2, 1.24, 1.42));
  const glass: Rect[] = [], shade: { r: Rect; x: number; up: boolean; k: number }[] = [];
  const glassAt: number[] = [];

  /** The wall between `r`'s edges, but not where the holes are. */
  const skin = (r: Rect, holes: Rect[], s: Surf, tint: THREE.Color, foot?: number) => {
    const zs = [...new Set([r[0], r[1], ...holes.flatMap((h) => [h[0], h[1]])])].filter((z) => z <= r[0] && z >= r[1]).sort((p, q) => q - p);
    const ys = [...new Set([r[2], r[3], ...holes.flatMap((h) => [h[2], h[3]])])].filter((y) => y >= r[2] && y <= r[3]).sort((p, q) => p - q);
    for (let i = 0; i + 1 < zs.length; i++)
      for (let j = 0; j + 1 < ys.length; j++) {
        const [zm, ym] = [(zs[i]! + zs[i + 1]!) / 2, (ys[j]! + ys[j + 1]!) / 2];
        if (holes.some((h) => zm < h[0] && zm > h[1] && ym > h[2] && ym < h[3])) continue;
        S.wall([X + 0.06, ys[j]!, zs[i]!], [X + 0.06, ys[j]!, zs[i + 1]!], ys[j + 1]! - ys[j]!, s, tint, { cell: 1.6, ...(foot === undefined ? {} : { foot }) });
      }
  };
  const M = new THREE.Matrix4();
  /** A rounded block: `out` feet off the wall, at (y, z), `tall` by `wide`, `deep` thick. */
  const block = (out: number, y: number, z: number, deep: number, tall: number, wide: number, s: Surf, tint: THREE.Color, r = 0.08, turn = 0, foot?: number) => {
    // (Above 25 feet, and on the thinnest pieces, nobody sees a cut edge: a plain box, a quarter of the triangles.)
    const g = y > 25 || r <= 0.04 ? new THREE.BoxGeometry(deep, tall, wide) : rounded(deep, tall, wide, r);
    M.makeRotationX(turn).setPosition(X + out, y, z);
    S.add(g, s, tint, M, { shift: [(z * 0.37) % 1, (y * 0.23) % 1], ...(foot === undefined ? {} : { foot }) });
    g.dispose();
  };
  /** A frame standing round a rectangle, `w` wide. */
  const frame = (r: Rect, w: number, out: number, s: Surf, tint: THREE.Color, bottom = true) => {
    const [a, b, y0, y1] = r;
    block(out / 2, y1 + w / 2, (a + b) / 2, out, w, a - b + w * 2, s, tint);
    if (bottom) block(out / 2, y0 - w / 2, (a + b) / 2, out, w, a - b + w * 2, s, tint);
    for (const z of [a + w / 2, b - w / 2]) block(out / 2, (y0 + y1) / 2, z, out, y1 - y0, w, s, tint);
  };
  /** A sill (or a head) that stands out, and the dark it lays on the wall under it. */
  const sill = (a: number, b: number, y: number, out: number, s: Surf, tint: THREE.Color) => {
    block(out / 2, y - 0.14, (a + b) / 2, out, 0.28, a - b, s, tint, 0.1);
    shade.push({ r: [a, b, y - 1.0, y - 0.28], x: 0.075, up: true, k: 0.5 });
  };

  // ── the two shop fronts: the pictures' own places, in feet ──────────────────────────────────────────────────────
  const fy = (py: number) => 0.5 + 12.5 * (1 - py / 260);
  const at = (from: number) => (px: number, py: number, w: number, h: number): Rect => [from - px / 20, from - (px + w) / 20, fy(py + h), fy(py)];
  const drip = at(-18), cuts = at(-42);

  // Number 14 and DRIP SHOP. (The tiles of the shop stay as painted; the coral house round the arch is real plaster.)
  // (The hole for the way in follows the arch, in narrow steps the stones hide: a square hole left the painted coral showing beside them.
  //  The bells keep their own small one.)
  const [mid, spring, span] = [-18 - 86 / 20, fy(111), 52 / 20];
  const arch: Rect[] = Array.from({ length: 24 }, (_, i) => {
    const [a, b] = [mid + span - (i * span) / 12, mid + span - ((i + 1) * span) / 12];
    return [a, b, 0.5, spring + Math.sqrt(Math.max(0, span * span - ((a + b) / 2 - mid) ** 2))] as Rect;
  });
  skin(drip(0, 0, 168, 260), [...arch, drip(148, 148, 16, 48)], "plaster", coral, 0.5);
  {
    // The arch in stone: thirteen cut stones over two jambs, a keystone that stands out more.
    const [cz, cy, R] = [-18 - 86 / 20, fy(111), 52 / 20];
    for (let i = 0; i < 13; i++) {
      const t = ((i + 0.5) / 13) * Math.PI;
      const key = i === 6;
      block(key ? 0.3 : 0.2, cy + Math.sin(t) * R, cz + Math.cos(t) * R, key ? 0.6 : 0.4, key ? 0.82 : 0.66, (Math.PI * R) / 13 - 0.05, "stone", stoneT, 0.1, -(t - Math.PI / 2));
    }
    for (const z of [cz - R, cz + R]) for (let y = 0.5; y < cy - 0.1; y += (cy - 0.5) / 7) block(0.2, y + (cy - 0.5) / 14, z, 0.4, (cy - 0.5) / 7 - 0.05, 0.66, "stone", stoneT, 0.1, 0, 0.5);
  }
  frame(drip(186, 82, 186, 152), 0.22, 0.28, "metal", navy);
  sill(-18 - 180 / 20, -18 - 378 / 20, fy(234) - 0.22, 0.62, "stone", stoneT);
  frame(drip(392, 74, 70, 178), 0.2, 0.3, "metal", col("#2aa7d8"), false);
  // Its name board: a rounded rim that stands out, and its shadow on the tiles.
  frame(drip(172, 9, 304, 48), 0.16, 0.36, "metal", navy);
  shade.push({ r: drip(170, 60, 308, 14), x: 0.01, up: true, k: 0.55 });
  // A stone plinth along the shop's foot.
  skin(drip(168, 236, 312, 24), [drip(387, 0, 80, 260)], "stone", white, 0.5);

  await more?.();
  // FRESH CUTS.
  const sign = cuts(14, 14, 454, 60), window = cuts(23, 79, 300, 154), door = cuts(341, 73, 114, 187);
  skin(cuts(0, 0, 480, 232), [sign, window, door], "plaster", coral);
  skin(cuts(0, 232, 480, 28), [door], "stone", white, 0.5);
  frame(cuts(28, 84, 290, 144), 0.24, 0.34, "metal", teal);
  sill(-42 - 20 / 20, -42 - 326 / 20, fy(228) - 0.24, 0.7, "stone", stoneT);
  frame(cuts(346, 78, 104, 174), 0.22, 0.34, "metal", teal, false);
  frame(cuts(18, 18, 446, 46), 0.18, 0.4, "metal", red);
  shade.push({ r: cuts(16, 66, 452, 22), x: 0.075, up: true, k: 0.55 });
  glass.push(drip(186, 82, 186, 152), drip(392, 74, 70, 178), cuts(28, 84, 290, 144));
  glassAt.push(-0.08, -0.08, -0.08);

  await more?.();
  // DRIP SHOP's wall in glazed tiles.
  skin(drip(168, 72, 312, 164), [drip(182, 78, 194, 160), drip(388, 69, 78, 191)], "tile", white);

  // Where an old wall really breaks: at the foot by the corner, beside the pipe, under one sill, up under the roof. Four, none alike.
  const broken = (z: number, y: number, rx: number, ry: number, seed: number) => {
    const ring = (grow: number) => {
      const shape = new THREE.Shape();
      for (let i = 0; i < 19; i++) {
        // (Ragged: bites in and tongues out, or it reads as a round vent.)
        const t = (i / 19) * Math.PI * 2, roll = Math.sin(seed * 91.7 + i * 47.3) * 4375.85, w = 0.34 + (roll - Math.floor(roll)) * 1.05;
        const [px, py] = [Math.cos(t) * rx * w * grow, Math.sin(t) * ry * w * grow];
        if (i) shape.lineTo(px, py);
        else shape.moveTo(px, py);
      }
      return new THREE.ShapeGeometry(shape).rotateY(Math.PI / 2);
    };
    // (The raw edge of the coat round it, then the brick under it.)
    for (const [g, x, surf, tint] of [[ring(1.14), 0.072, "plaster", col("#f2cdb4")], [ring(1), 0.084, "brick", white]] as const) {
      S.add(g, surf, tint, M.makeTranslation(X + x, y, z));
      g.dispose();
    }
    shade.push({ r: [z + rx * 0.7, z - rx * 0.7, y + ry * 0.35, y + ry], x: 0.095, up: true, k: 0.3 });
  };
  broken(-64.2, 20.4, 0.7, 1.5, 2);
  broken(-33.2, 24.2, 1.3, 0.7, 3);
  broken(-19.6, 39.5, 1.1, 1.3, 4);

  await more?.();
  // ── the sandstone block across Gull Lane: its ground floor in cut stone (the floors above are painted so: corner-paint.ts) ──
  const sand = col("#e9c49a").multiply(new THREE.Color(1.08, 1.09, 1.1));
  skin([-135, -190, 0.5, 11.55], [], "stone", sand, 0.5);
  S.wall([-64, 0.5, -99.94], [X, 0.5, -99.94], 11.05, "stone", sand, { cell: 3, foot: 0.5 });

  await more?.();
  // ── the wall behind the court: real brick up its whole face, the paint over it (court-mural.ts) ──
  S.wall([COURT_X, 0.5, -80], [COURT_X, 0.5, 0], 36.9, "brick", col("#fff2ee").multiplyScalar(1.35), { cell: 6, foot: 0.5 });

  const lou = louFine(S);
  const lane = laneFronts(S);

  await more?.();
  // ── the brick store beside it (THE SHOE WALL): the same brick as the kit's, every one seen ───────────────────────
  const shoe = (px: number, py: number, w: number, h: number): Rect => [22 - px / 26, 22 - (px + w) / 26, 0.5 + 12.5 * (1 - (py + h) / 338), 0.5 + 12.5 * (1 - py / 338)];
  const brickT = col("#fff2ee");
  skin([40, 22, 0.5, 13], [], "brick", brickT, 0.5);
  skin([22, -18, 0.5, 13], [shoe(0, 26, 1040, 66), shoe(34, 106, 392, 208), shoe(446, 104, 148, 234), shoe(614, 106, 392, 208)], "brick", brickT, 0.5);
  frame(shoe(0, 26, 1040, 66), 0.14, 0.34, "metal", col("#f0b84a"));
  frame(shoe(446, 104, 148, 234), 0.2, 0.3, "metal", col("#1f8f95"), false);
  // (The walls of boxes upstairs: a lip along each row of boxes.)
  for (const x of [8.4, -8.8]) for (const y of [14.3, 16.3, 18.35, 20.4]) block(-0.9, y, x, 0.45, 0.12, 15.6, "wood", col("#d9a877"), 0.04);
  for (const [a, b] of [[40, 380], [620, 380]] as const) {
    frame(shoe(a, 112, b, 196), 0.18, 0.3, "metal", navy);
    sill(22 - (a - 8) / 26, 22 - (a + b + 8) / 26, shoe(a, 112, b, 196)[2] - 0.18, 0.6, "stone", stoneT);
  }
  // The floors above: brick round the two walls of boxes, and round each window, with its sill and its lintel.
  const inset = (u0: number, u1: number): Rect => [16.8 - u0 * 34.8, 16.8 - u1 * 34.8, 13 + 10.5 * 0.12, 13 + 10.5 * 0.9];
  skin([16.8, -18, 13, 23.5], [inset(0.03, 0.485), inset(0.515, 0.97)], "brick", brickT);
  for (const [z0, y, wide] of [[40, 13, 11.6], [28.4, 13, 11.6], [40, 23.5, 11.6], [28.4, 23.5, 11.6], [16.8, 23.5, 11.6], [5.2, 23.5, 11.6], [-6.4, 23.5, 11.6]] as const) {
    const win: Rect = [z0 - (wide * 84) / 288, z0 - (wide * 204) / 288, y + 10.5 * (1 - 192 / 252), y + 10.5 * (1 - 52 / 252)];
    skin([z0, z0 - wide, y, y + 10.5], [win], "brick", brickT);
    frame(win, 0.18, 0.26, "metal", trim);
    block(0.24, win[3] + 0.45, (win[0] + win[1]) / 2, 0.48, 0.36, win[0] - win[1] + 1, "stone", stoneT, 0.1);
    sill(win[0] + 0.5, win[1] - 0.5, win[2] - 0.18, 0.6, "stone", stoneT);
    glass.push(win);
    glassAt.push(0.075);
  }

  await more?.();
  // Number 14's door: its four panels stand out, with a brass knob.
  const brass = col("#d9a441");
  for (const [px, py, pw, ph] of [[50, 134, 30, 50], [92, 134, 30, 50], [50, 194, 30, 54], [92, 194, 30, 54]] as const) {
    const r = drip(px, py, pw, ph);
    frame(r, 0.13, 0.22, "metal", teal);
    block(0.07, (r[2] + r[3]) / 2, (r[0] + r[1]) / 2, 0.14, r[3] - r[2] - 0.35, r[0] - r[1] - 0.35, "metal", col("#2b8c90"), 0.06);
  }
  block(0.3, fy(196), -18 - 120 / 20, 0.22, 0.24, 0.24, "metal", brass, 0.11);

  // Pilasters between the fronts, each on a stone foot under a stone head.
  for (const [z, w, tint] of [[-18.35, 0.7, stoneT], [-42.05, 0.75, teal], [-65.65, 0.7, teal]] as const) {
    block(0.19, 6.7, z, 0.38, 11.2, w, "metal", tint, 0.12, 0, 0.5);
    block(0.3, 1.0, z, 0.6, 1.0, w + 0.24, "stone", stoneT, 0.1, 0, 0.5);
    block(0.3, 12.55, z, 0.6, 0.5, w + 0.3, "stone", stoneT, 0.12);
    shade.push({ r: [z - w / 2, z - w / 2 - 0.55, 1.5, 12.3], x: 0.075, up: true, k: 0.18 });
  }
  // A cornice over DRIP SHOP's name.
  block(0.36, fy(8) + 0.12, -18 - 324 / 20, 0.72, 0.22, 312 / 20, "metal", col("#2aa7d8"), 0.1);

  // A moulded band between the shops and the flats.
  for (let z = -18; z > -65.9; z -= 3) block(0.32, 13.05, z - 1.5, 0.64, 0.5, 2.97, "stone", stoneT, 0.14);
  shade.push({ r: [-18, -66, 12.1, 12.8], x: 0.075, up: true, k: 0.45 });

  await more?.();
  // ── the flats above: twelve windows ─────────────────────────────────────────────────────────────────────────────
  o.bays.forEach((row, f) =>
    row.forEach((k, i) => {
      const [z0, y] = [-18 - i * 12, 13 + f * 10];
      const door = k === 2;
      const win: Rect = door ? [z0 - 3.9, z0 - 8.1, y + 0.5, y + 8] : [z0 - 3.8, z0 - 8.2, y + 2.6, y + 7.8];
      const hole: Rect = door ? [z0 - 3.7, z0 - 8.3, y, y + 8.2] : [z0 - 3.6, z0 - 8.4, y + 2.3, y + 8];
      skin([z0, z0 - 12, y, y + 10], [hole], "plaster", coral);
      frame(win, 0.2, 0.3, "metal", trim, !door);
      // A head over it, a bar across and one down the middle.
      block(0.3, win[3] + 0.5, (win[0] + win[1]) / 2, 0.6, 0.32, win[0] - win[1] + 1.2, "stone", stoneT, 0.12);
      shade.push({ r: [win[0] + 0.4, win[1] - 0.4, win[3] - 0.5, win[3]], x: 0.075, up: true, k: 0.4 });
      block(0.09, (win[2] + win[3]) / 2, (win[0] + win[1]) / 2, 0.14, win[3] - win[2], 0.14, "metal", trim, 0.05);
      block(0.09, win[3] - (win[3] - win[2]) * 0.3, (win[0] + win[1]) / 2, 0.14, 0.13, win[0] - win[1], "metal", trim, 0.05);
      glass.push(win);
      glassAt.push(0.075);
      if (door) return;
      sill(win[0] + 0.7, win[1] - 0.7, win[2], 0.78, "stone", stoneT);
      // (Long faint runs of rain under the sill, never two alike.)
      for (const [dz, len, k2] of [[0.5, 1.6 + ((f + i) % 3) * 0.5, 0.2], [3.4, 1.1 + ((f * 2 + i) % 4) * 0.45, 0.14]] as const) shade.push({ r: [win[0] - dz, win[0] - dz - 0.35, win[2] - 0.3 - len, win[2] - 0.3], x: 0.078, up: true, k: k2 });
      // Shutters: a board in a rim, its slats, two hinges; no two hang quite alike.
      for (const s of [1, -1] as const) {
        const hang = ((f * 7 + i * 3 + (s > 0 ? 1 : 0)) % 3) - 1;
        const z = s > 0 ? win[0] + 1.45 : win[1] - 1.45;
        const [mid, tall] = [(win[2] + win[3]) / 2 - hang * 0.04, win[3] - win[2]];
        block(0.14, mid, z, 0.14, tall, 2.1, "metal", green, 0.06, hang * 0.012);
        for (let n = 0; n < 9; n++) block(0.25, mid - tall / 2 + 0.5 + (n * (tall - 1)) / 8, z, 0.1, 0.24, 1.6, "metal", green, 0.04, hang * 0.012);
        for (const dy of [tall / 2 - 0.5, -tall / 2 + 0.5]) block(0.28, mid + dy, z - s * 0.85, 0.08, 0.14, 0.45, "metal", navy, 0.03);
        shade.push({ r: [z + 1.2, z - 1.2, mid - tall / 2 - 0.45, mid - tall / 2], x: 0.075, up: true, k: 0.35 });
      }
    }),
  );
  await more?.();
  // Dark where the house meets the pavement.
  shade.push({ r: [-18, -66, 0.5, 1.5], x: 0.085, up: false, k: 0.42 });
  // (The longest of all this: built in one piece it held the walking a third of a second where Coral Street comes up behind play.)
  await more?.();
  const solid = S.mesh(o.keep, o.u, o.aniso);
  await more?.();
  const over = sheets(o.keep, o.u, glass, glassAt, shade);
  await more?.();
  return [solid, over, letters(o.keep, o.u, o.aniso, drip, cuts, shoe, [...windowThings(X), ...shoeThings(X), ...recordThings(), ...courtMural(), ...lou, ...lane])];
}

/**
 * The glass and the shadows, one see-through draw. Glass gives back what lies the other way: the sky over it, the street's far side with
 * its roofs below, more the flatter one looks at it. A shadow is darkest at its top (`up`: under a ledge) or at its foot (on the pavement).
 */
function sheets(keep: Keep, u: { n: { value: number } }, glass: Rect[], at: number[], shade: { r: Rect; x: number; up: boolean; k: number }[]): THREE.Mesh {
  const pos: number[] = [], kind: number[] = [], uv: number[] = [];
  const quad = (r: Rect, x: number, t: number) => {
    const [a, b, y0, y1] = r;
    const p = [[a, y0, 0, 0], [b, y0, 1, 0], [b, y1, 1, 1], [a, y0, 0, 0], [b, y1, 1, 1], [a, y1, 0, 1]] as const;
    for (const [z, y, s, v] of p) (pos.push(X + x, y, z), uv.push(s, v), kind.push(t));
  };
  shade.forEach((s) => quad(s.r, s.x, s.up ? s.k : -s.k));
  glass.forEach((r, i) => quad(r, at[i]!, 2));
  const g = keep(new THREE.BufferGeometry());
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 1));
  const m = keep(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { n: u.n, tint: daylight.tint },
      vertexShader: `attribute float aKind; varying float vK; varying vec2 vUv; varying vec3 vW;
      void main() { vK = aKind; vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float n; uniform vec3 tint; varying float vK; varying vec2 vUv; varying vec3 vW;
      void main() {
        if (vK < 1.5) {
          float v = vK > 0.0 ? vUv.y : 1.0 - vUv.y;
          float soft = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
          gl_FragColor = vec4(0.02, 0.012, 0.03, abs(vK) * v * v * soft);
          return;
        }
        vec3 V = normalize(vW - cameraPosition);
        vec3 R = reflect(V, vec3(1.0, 0.0, 0.0));
        // Where the mirrored look ends up, far across the street: the sky, or the roofs standing against it, or the road.
        float along = vW.z + R.z / max(R.x, 0.15) * 46.0;
        float high = vW.y + R.y / max(R.x, 0.15) * 46.0;
        float house = 15.0 + 9.0 * step(0.5, fract(along / 31.0)) + 6.0 * step(0.6, fract(along / 17.0 + 0.3));
        vec3 sky = mix(tint * mix(vec3(0.62, 0.78, 0.9), vec3(0.12, 0.3, 0.62), clamp(high / 90.0, 0.0, 1.0)), mix(vec3(0.05, 0.07, 0.16), vec3(0.008, 0.012, 0.04), clamp(high / 90.0, 0.0, 1.0)), n);
        float lit = step(0.72, fract(along / 4.3)) * step(0.55, fract(high / 5.1));
        vec3 wall = mix(tint * vec3(0.2, 0.12, 0.1), vec3(0.012, 0.012, 0.022) + lit * vec3(0.5, 0.34, 0.12), n);
        vec3 c = mix(wall, sky, smoothstep(-0.6, 0.6, high - house));
        c = mix(mix(vec3(0.1, 0.09, 0.1), vec3(0.01), n), c, smoothstep(0.5, 3.0, high));
        // A band of light lying across the pane, as on any clean glass.
        float band = smoothstep(0.08, 0.0, abs(fract((vW.z + vW.y * 0.8) / 7.0) - 0.5) - 0.03);
        float flat_ = pow(1.0 - clamp(abs(V.x), 0.0, 1.0), 2.0);
        float a = 0.13 + 0.5 * flat_;
        ${roomsOff ? "" : `// (With rooms behind it the glass by day is dark, not pale, with one hard streak of sky: what lay over the windows hid the rooms.)
        c = mix(c, mix(vec3(0.02, 0.05, 0.14), c, 0.2), 1.0 - n);
        a = mix(0.1 + 0.25 * flat_, a, n);
        band = mix(step(abs(fract((vW.z + vW.y * 0.9) / 9.0) - 0.5), 0.05) * 0.6, band, n);`}
        gl_FragColor = vec4(c + band * mix(0.3, 0.04, n), a + band * mix(0.1, 0.03, n));
      }`,
    }),
  );
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}

/**
 * The signs' names, standing off their boards: the same words in the same places as painted (corner-shops.ts), cut out and laid a finger's
 * breadth forward, with their sides behind them and their shadow under them. One draw.
 */
function letters(keep: Keep, u: { n: { value: number } }, aniso: number, drip: (px: number, py: number, w: number, h: number) => Rect, cuts: (px: number, py: number, w: number, h: number) => Rect, shoe: (px: number, py: number, w: number, h: number) => Rect, things: Piece[]): THREE.Mesh {
  const K = 4; // canvas dots to one dot of the painting
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [1088, 944];
  const c = canvas.getContext("2d")!;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "#fff";
  const pos: number[] = [], uv: number[] = [], day: number[] = [], night: number[] = [];
  let row = 0;
  const word = (s: string, size: number, cx: number, cy: number, w: number, h: number, at: typeof drip, face: string, glow: number, k = K) => {
    c.font = SIGN(size * k);
    c.fillText(s, (w * k) / 2, row + (h * k) / 2);
    const [u0, u1, v0, v1] = [0, (w * k) / canvas.width, 1 - (row + h * k) / canvas.height, 1 - row / canvas.height];
    row += h * k;
    const r = at(cx - w / 2, cy - h / 2, w, h);
    const lit = col(face);
    // (Back to front: the shadow, two slices of the letters' sides, the face.)
    for (const [out, dz, dy, dk, a] of [[0.012, -0.09, -0.11, 0, 0.34], [0.07, 0, 0, 0.42, 1], [0.11, 0, 0, 0.5, 1], [0.15, 0, 0, 1, 1]] as const) {
      const [z0, z1, y0, y1] = [r[0] + dz, r[1] + dz, r[2] + dy, r[3] + dy];
      for (const [z, y, s0, t0] of [[z0, y0, u0, v0], [z1, y0, u1, v0], [z1, y1, u1, v1], [z0, y0, u0, v0], [z1, y1, u1, v1], [z0, y1, u0, v1]] as const) {
        pos.push(X + out, y, z);
        uv.push(s0, t0);
        day.push(lit.r * dk, lit.g * dk, lit.b * dk, a);
        night.push(lit.r * dk * glow, lit.g * dk * glow, lit.b * dk * glow, a);
      }
    }
  };
  word("DRIP SHOP", 40, 340, 34, 260, 48, drip, "#eaf8ff", 1.9);
  word("FRESH CUTS", 42, 480 * 0.44, 42, 270, 48, cuts, "#c8423a", 0.9);
  word("BARBER", 26, 480 * 0.83, 42, 100, 16 + 16, cuts, "#27324f", 0.8);
  word("THE SHOE WALL", 60, 520, 60, 440, 64, shoe, "#f6efe2", 1.5, 2);
  // BAY BALL: flat paint on the court's wall, edged in navy, the joints showing through.
  for (const [s, z, y, face] of COURT_WORDS) {
    const [wide, tall, k] = [24, 10, 12];
    c.font = SIGN(10.6 * k);
    c.fillText(s, (wide * k) / 2, row + (tall * k) / 2);
    const [u1, v0, v1] = [(wide * k) / canvas.width, 1 - (row + tall * k) / canvas.height, 1 - row / canvas.height];
    row += tall * k;
    const layers = [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.45, -0.5], [0, 0]] as const;
    layers.forEach(([dz, dy], i) => {
      const top = i === layers.length - 1;
      const tint = col(top ? face : "#1c2230");
      const [z0, z1, y0, y1] = [z - wide / 2 + dz, z + wide / 2 + dz, y - tall / 2 + dy, y + tall / 2 + dy];
      for (const [pz, py, s0, t0] of [[z0, y0, 0, v0], [z1, y0, u1, v0], [z1, y1, u1, v1], [z0, y0, 0, v0], [z1, y1, u1, v1], [z0, y1, 0, v1]] as const) {
        pos.push(COURT_X - (top ? 0.07 : 0.05), py, pz);
        uv.push(s0, t0);
        day.push(tint.r * 0.92, tint.g * 0.92, tint.b * 0.92, 0.74);
        night.push(tint.r, tint.g * 0.88, tint.b * 0.74, 0.74);
      }
    });
  }
  // What stands in the two windows rides in the same draw: its picture is a white patch of this one, its light laid on here (from above).
  c.fillRect(0, 912, 32, 32);
  const [white, up] = [[16 / canvas.width, 1 - 928 / canvas.height] as const, new THREE.Vector3()];
  for (const t of things) {
    const g = t.g.index ? t.g.toNonIndexed() : t.g;
    g.computeVertexNormals();
    const p = g.getAttribute("position"), no = g.getAttribute("normal"), tint = col(t.color);
    for (let i = 0; i < p.count; i++) {
      up.fromBufferAttribute(no, i);
      const k = t.k ?? (0.56 + 0.5 * Math.max(0, up.y) + 0.3 * Math.max(0, up.x) - 0.12 * Math.max(0, -up.y)) * (0.82 + 0.18 * Math.min(1, Math.max(0, (p.getY(i) - 1.7) / 7)));
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      uv.push(...white);
      day.push(tint.r * k * 1.05, tint.g * k * 1.05, tint.b * k * 1.05, t.a ?? 1);
      const lit = t.lit ?? 1;
      night.push(tint.r * k * lit * (t.lamp ? 4 : 1.15), tint.g * k * lit * (t.lamp ? 3.4 : 0.98), tint.b * k * lit * (t.lamp ? 2.4 : 0.8), t.a ?? 1);
    }
    g.dispose();
    t.g.dispose();
  }
  const map = keep(new THREE.CanvasTexture(canvas));
  map.anisotropy = aniso;
  const g = keep(new THREE.BufferGeometry());
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("aDay", new THREE.Float32BufferAttribute(day, 4));
  g.setAttribute("aNight", new THREE.Float32BufferAttribute(night, 4));
  const m = keep(
    new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      uniforms: { n: u.n, tint: daylight.tint, map: { value: map } },
      vertexShader: `attribute vec4 aDay; attribute vec4 aNight; uniform float n; uniform vec3 tint; varying vec4 vC; varying vec2 vUv;
      void main() { vC = mix(vec4(aDay.rgb * tint, aDay.a), aNight, n); vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform sampler2D map; varying vec4 vC; varying vec2 vUv;
      void main() { float a = texture2D(map, vUv).a; if (a < 0.35) discard; gl_FragColor = vec4(vC.rgb, vC.a * a); }`,
    }),
  );
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}
