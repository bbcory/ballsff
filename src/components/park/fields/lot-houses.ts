/**
 * Park · fields — the houses down both sides of the Lot, above the shops: brick and plaster in four kinds, windows with frames, sills and
 * glass that has the sky in it, balconies, a fire escape, water tanks on the roofs, signs that light up. They were bare blocks with a few
 * lit squares on them. Everything goes into the Lot's own two shapes (what stands, what glows), so it costs no draw of its own but the
 * signs' one. In feet, as the Lot is; how tall a house is stays the Lot's to say (its shadow on the field is worked out from it).
 */
import * as THREE from "three";
import { glassOnly } from "@/components/rebuild/glass";
import { type Baker, canvas, col, type Keep, type Mass, mixed, at, type Paint, roll, Sheet, word } from "../courts/kit";

/** Wall, trim and shutters or rails: by day, and what the walls are at night. */
const KINDS = [
  { wall: "#c4694c", trim: "#f3e2c4", more: "#3d5a66", dark: "#4a2c34" },
  { wall: "#4fa3a0", trim: "#fbf0dc", more: "#e27d60", dark: "#1f3c4c" },
  { wall: "#efc678", trim: "#fff6e4", more: "#2f7f8c", dark: "#4b3a3c" },
  { wall: "#e08a78", trim: "#fdebd6", more: "#5b4a86", dark: "#452a44" },
] as const;
/** Signs that stand out from the wall, and flat ones on it. Every name is made up. */
const BLADES = [["HOTEL", "#ff4fa8"], ["BOWL", "#3ff0e0"], ["RADIO", "#ffb52e"], ["DINER", "#5dff7a"]] as const;
const FLATS = [["ROLLER RINK", "#ffb52e"], ["MILO'S RECORDS", "#ff4fa8"]] as const;
const FLOOR = 11, FIRST = 17;

function paintSigns(lite: boolean): HTMLCanvasElement {
  const k = lite ? 0.5 : 1, [cv, c] = canvas(512 * k, 512 * k);
  c.scale(k, k);
  const neon = (text: string, x: number, y: number, h: number, ink: string, max: number) => {
    c.save();
    c.shadowColor = ink;
    c.shadowBlur = h * 0.5;
    word(c, text, x, y, h, ink, { max });
    c.shadowBlur = 0;
    c.globalAlpha = 0.55;
    word(c, text, x, y, h * 0.95, "#ffffff", { max: max * 0.99 });
    c.restore();
  };
  const plate = (x: number, y: number, w: number, h: number, ink: string) => {
    c.fillStyle = "#191636";
    c.fillRect(x, y, w, h);
    c.strokeStyle = ink;
    c.lineWidth = 5;
    c.strokeRect(x + 7, y + 7, w - 14, h - 14);
  };
  BLADES.forEach(([text, ink], i) => {
    plate(i * 128, 0, 128, 384, ink);
    const step = 340 / text.length;
    [...text].forEach((l, j) => neon(l, i * 128 + 64, 22 + step * (j + 0.5), step * 0.86, ink, 84));
  });
  FLATS.forEach(([text, ink], i) => {
    plate(i * 256, 384, 256, 128, ink);
    neon(text, i * 256 + 128, 448, 54, ink, 220);
  });
  return cv;
}
const part = (x: number, y: number, w: number, h: number): [number, number, number, number] => [(x + 1) / 512, 1 - (y + h - 1) / 512, (x + w - 1) / 512, 1 - (y + 1) / 512];

export interface House {
  /** Which one down its row, and where the middle of its front stands on the ground. */
  i: number;
  x: number;
  z: number;
  /** Which way its front looks: 0 toward -x (the row on the right), half round toward +x, a quarter back toward -z. */
  turn: number;
  tall: number;
}

/** Nobody comes near a house, so a piece this thin (frames, bars, rails) is its front alone: its edges are never seen from the field. */
const THIN = 0.5;
/** A piece of a front is a box without its back, one color a side: five looks for the light and not one for each of its 36 corners. */
const FACES = [
  [-1, 0, 0, [-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]],
  [0, 1, 0, [-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]],
  [0, -1, 0, [-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
  [0, 0, 1, [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]],
  [0, 0, -1, [1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]],
] as const;
const FRONT = [FACES[0]];
/** (And a low one that sticks out, a sill or a cornice block, has no ends: its front, its top and its underside.) */
const LOW = 1.6, LEDGE = [FACES[0], FACES[1], FACES[2]];
function piece(thick: number, high: number, wide: number): THREE.BufferGeometry {
  const faces = thick <= THIN ? FRONT : high <= LOW ? LEDGE : FACES, pos = new Float32Array(faces.length * 18), nor = new Float32Array(faces.length * 18);
  let o = 0;
  for (const [nx, ny, nz, ...c] of faces)
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const v = c[i]!;
      pos.set([(v[0] * thick) / 2, (v[1] * high) / 2, (v[2] * wide) / 2], o);
      nor.set([nx, ny, nz], o);
      o += 3;
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return g;
}
/** The light of a side's first corner for all six of that side's. */
const sides = (light: Paint): Paint => {
  let n = 0;
  const c = new THREE.Color();
  return (p, way, out) => {
    if (n++ % 6 === 0) light(p, way, c);
    out.copy(c);
  };
};

/**
 * Builds them. `day`: in the sun. Comes back with the signs' picture (one draw).
 */
export function houses(list: readonly House[], o: { hard: Mass; lamp: Mass; bk: Pick<Baker, "lit" | "at">; day: boolean; lite: boolean; keep: Keep }): THREE.Mesh {
  const { hard, lamp, bk, day, lite, keep } = o, rnd = roll(41), signs = new Sheet();
  // (By day the glass has the sky in it, brighter the higher it is; a few have a light on inside.)
  const sky0 = col("#4d7ea6"), sky1 = col("#a9dcf2"), shut = col("#23405c"), warm = col("#ffd08a");
  for (const h of list) {
    const { i, tall } = h, other = h.turn === 0, k = KINDS[(((i + (other ? 1 : 0)) % 4) + 4) % 4]!, kind = KINDS.indexOf(k);
    /** Everything below is said as if the front looked toward -x and stood at 0: x how far in (below 0: out), z along it. */
    const stand = at(h.x, 0, h.z, 0, h.turn), to = (x: number, y: number, z: number, rx = 0) => stand.clone().multiply(at(x, y, z, rx)), spot = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(stand);
    // (By day the shaded row is lit up by the bright ground before it; the one the low sun is on is held back, or its cream burns out to yellow.)
    const paint = (c: THREE.Color) => bk.lit(c, day ? (other ? 0.72 : 1.22) : 1);
    const wall = col(day ? k.wall : k.dark), trim = day ? col(k.trim) : mixed(col(k.dark), col("#8f8aa8"), 0.45), more = day ? col(k.more) : mixed(col(k.more), col(k.dark), 0.55);
    /** A box on the front: how far out it begins, how thick it is, how high its middle, where along the front. */
    const put = (c: THREE.Color, wide: number, high: number, thick: number, out: number, y: number, along: number, into = hard, rx = 0) =>
      void into.add(piece(thick, high, wide), into === lamp ? c : sides(paint(c)), to(-out - thick / 2, y, along, rx));
    hard.add(new THREE.BoxGeometry(64, tall, 58, 1, 3, 1), paint(wall), to(32, tall / 2, 0));
    // Its corners, the band over the shops, a line at every floor, the cornice with its blocks, the roof's edge.
    for (const e of [-1, 1]) put(trim, 2.6, tall - 16, 0.7, 0, 16 + (tall - 16) / 2, e * 27.4);
    put(trim, 58.6, 1.6, 1.3, 0, 16.2, 0);
    put(trim, 60, 1.5, 2.6, 0, tall - 0.6, 0);
    put(more, 59, 1.7, 1.5, 0, tall - 2.2, 0);
    if (!lite) for (let a = -26; a <= 26; a += 4) put(trim, 1.1, 1.5, 2.1, 0, tall - 2.3, a);
    put(wall, 58, 3, 1.2, -1.2, tall + 1.4, 0);
    const floors = Math.floor((tall - 18) / FLOOR);
    for (let f = 0; f < floors; f++) {
      const y0 = FIRST + f * FLOOR;
      if (f) put(trim, 52, 0.45, 0.4, 0, y0 + 0.4, 0);
      for (let w = 0; w < 5; w++) {
        const a = (w - 2) * 10.2, stairs = kind === 0 && w === 3, door = !stairs && ((kind === 1 && (w === 1 || w === 3)) || (kind === 3 && w === 2) || (kind === 2 && w % 2 === 0 && f % 2 === 1));
        const [gw, gh] = door ? [5.8, 7.8] : kind === 2 ? [6.6, 5.6] : [5, 6], y = y0 + (door ? 5 : 5.9);
        put(trim, gw + 1.5, gh + 1.3, 0.45, 0, y, a);
        // The glass, darker at the top where the frame's shadow is.
        const on = rnd() < (day ? 0.16 : 0.42), c = on ? warm.clone().multiplyScalar(day ? 0.95 : 0.62 + rnd() * 0.3) : day ? mixed(sky0, sky1, Math.min(1, (y - 15) / 70 + rnd() * 0.35)) : shut.clone().multiplyScalar(0.5 + rnd() * 0.3);
        const [p, q] = [spot(-0.52, y - gh / 2, a - gw / 2), spot(-0.52, y - gh / 2, a + gw / 2)], up = (v: THREE.Vector3, by: number) => v.clone().setY(v.y + by);
        const into = on && !day ? lamp : hard;
        into.quad(p, q, up(q, gh * 0.78), up(p, gh * 0.78), c);
        into.quad(up(p, gh * 0.78), up(q, gh * 0.78), up(q, gh), up(p, gh), c.clone().multiplyScalar(0.55));
        put(trim, 0.35, gh, 0.2, 0.52, y, a);
        if (!door && !lite) put(trim, gw, 0.3, 0.2, 0.52, y + 0.6, a);
        if (door) {
          // A balcony: its floor, the rail with bars, sometimes washing or a plant.
          const yb = y - gh / 2 - 0.3;
          put(trim, 9.4, 0.6, 4, 0, yb, a);
          put(more, 9.4, 0.4, 0.35, 3.6, yb + 3.4, a);
          for (const e of [-1, 1]) put(more, 0.3, 0.35, 3.8, 0, yb + 3.4, a + e * 4.55);
          for (let b = lite ? 2 : 0; b <= 8; b += lite ? 4 : 1) put(more, 0.24, 3.2, 0.24, 3.65, yb + 1.8, a - 4.5 + (b * 9) / 8);
          if (rnd() < 0.45) put(col(["#f4f1e6", "#d9534a", "#f0b23c", "#3f7fd0"][Math.floor(rnd() * 4)]!).multiplyScalar(day ? 1 : 0.5), 2.6 + rnd() * 2, 2.4, 0.2, 3.95, yb + 2.3, a - 2 + rnd() * 3);
          else if (rnd() < 0.6) (put(col("#a4552f").multiplyScalar(day ? 1 : 0.5), 1.4, 1.1, 1.2, 2, yb + 0.9, a + 3.3), put(col("#4f8f3d").multiplyScalar(day ? 1 : 0.45), 2, 2, 1.8, 1.7, yb + 2.2, a + 3.3));
        } else {
          put(trim, gw + 2.2, 0.6, 1.2, 0, y - gh / 2 - 0.7, a);
          if (kind === 3) for (const e of [-1, 1]) put(more, 1.7, gh + 0.6, 0.35, 0.3, y, a + e * (gw / 2 + 1.7));
          else if (kind === 2) put(more, gw + 1.6, 0.4, 3, 0.2, y + gh / 2 + 0.5, a);
          else put(trim, gw + 2.4, 0.9, 0.8, 0, y + gh / 2 + 1, a);
          // (Somebody's cooler hangs out of a window here and there.)
          if (!lite && !stairs && rnd() < 0.16) put(col("#b9c0c6").multiplyScalar(day ? 1 : 0.4), 3, 2.1, 2.2, 0.5, y - gh / 2 + 1.1, a);
        }
        if (stairs) {
          // The fire escape: a landing at every floor and a flight down to the one below, by turns.
          const yb = y0 + 1.4, way = f % 2 ? 1 : -1;
          put(more, 13.5, 0.35, 3.8, 0.2, yb, a);
          put(more, 13.5, 0.3, 0.3, 3.7, yb + 3.2, a);
          for (let b = 0; b <= (lite ? 2 : 6); b++) put(more, 0.24, 3.2, 0.24, 3.75, yb + 1.6, a - 6.5 + (b * 13) / (lite ? 2 : 6));
          if (f) for (const e of [1.4, 3.2]) put(more, 15.4, 0.4, 0.3, e, yb - FLOOR / 2, a, hard, way * 0.8);
        }
      }
    }
    // On the roof: a hut for the stairs, a tank on legs on two kinds, a mast on another.
    hard.add(new THREE.BoxGeometry(12, 8, 14), paint(mixed(wall, trim, 0.3)), to(22, tall + 4, -14));
    if (kind % 2 === 0) {
      const [tx, tz] = [13, 13];
      hard.add(new THREE.CylinderGeometry(5.2, 5.4, 10, lite ? 8 : 12), paint(col(day ? "#a5714b" : "#3f2f38")), to(tx, tall + 12.5, tz));
      hard.add(new THREE.ConeGeometry(6, 4, lite ? 8 : 12), paint(col(day ? "#6c5a56" : "#2a2434")), to(tx, tall + 19.5, tz));
      for (const [dx, dz] of [[-3, -3], [3, -3], [3, 3], [-3, 3]] as const) hard.add(new THREE.BoxGeometry(0.7, 8, 0.7), paint(more), to(tx + dx, tall + 4, tz + dz));
    } else if (!lite) {
      hard.add(new THREE.BoxGeometry(0.5, 20, 0.5), paint(more), to(10, tall + 11, 16));
      for (const y of [6, 13]) hard.add(new THREE.BoxGeometry(0.35, 0.35, 8 - y * 0.3), paint(more), to(10, tall + y + 4, 16));
    }
    // Every other house has a sign that stands out from it, one in four a flat one over its shop.
    const ink = col("#ffffff").multiplyScalar(day ? 1 : 1.1);
    const flat = (l: THREE.Vector3): [number, number, number] => [l.x, l.y, l.z];
    if (i % 2 === 0) {
      const b = (((i / 2 + (other ? 2 : 0)) % 4) + 4) % 4, uv = part(b * 128, 0, 128, 384);
      // (Two pictures back to back, each the right way round from its own side.)
      for (const e of [-0.25, 0.25]) signs.put(flat(spot(e > 0 ? -8 : -1, 20, 24.6 + e)), flat(spot(e > 0 ? -1 : -8, 20, 24.6 + e)), 21, uv, ink);
      for (const y of [22, 39]) put(more, 0.4, 0.4, 1.4, 0, y, 24.6);
    } else if (i % 4 === 1) {
      put(more, 25, 8.4, 0.4, 2.3, 21.6, -6);
      signs.put(flat(spot(-2.8, 17.8, -18)), flat(spot(-2.8, 17.8, 6)), 7.6, part((other ? 1 : 0) * 256, 384, 256, 128), ink);
    }
  }
  const tex = keep(glassOnly(new THREE.CanvasTexture(paintSigns(lite))));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = lite ? 2 : 4;
  const m = keep(new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, fog: false, side: THREE.DoubleSide }));
  m.color.setScalar(day ? 0.95 : 1.35);
  const mesh = new THREE.Mesh(keep(signs.build()), m);
  mesh.frustumCulled = false;
  return mesh;
}
