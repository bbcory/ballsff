/**
 * City · how the far town is built, on every street the same (agreed with Park courts, Dec 28): plain bodies with a cornice, windows of three sizes, a parapet or a water tank here and
 * there, a balcony; a warm side where the sun is, a cool one where it isn't; all of it paler the further off it stands. Few triangles and no draw of its own: it goes into the street's one
 * draw of solid things. The lights are always in it and come on with the hour.
 */
import * as THREE from "three";
import { at, col, roll, type dots } from "@/components/park/courts/kit";
import type { Twin } from "./corner-kit";

const c3 = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const [AIR, DARK] = [c3(0.52, 0.66, 0.82), c3(0.012, 0.02, 0.05)];
const [WARM, COOL] = [c3(1.0, 0.9, 0.74), c3(0.5, 0.58, 0.74)];
const smooth = (a: number, b: number, x: number) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** By day: how a side of it looks from here, by where it faces, through so much air (0 to 1). */
/** (`patchy`: another tone it goes over to in places, as meadow and wood do on a hill.) */
export function throughAir(c: THREE.Color, air: number, sun: THREE.Vector3, shade = 1, patchy?: THREE.Color): (p: THREE.Vector3, n: THREE.Vector3, out: THREE.Color) => void {
  const own = c.clone();
  return (p, n, out) => {
    if (patchy) own.copy(c).lerp(patchy, smooth(-0.25, 0.45, Math.sin(p.x * 0.083 + p.y * 0.12) * Math.sin(p.z * 0.071 - p.y * 0.09 + 1.3) + 0.3 * Math.sin(p.x * 0.21 + p.z * 0.17)));
    const k = smooth(-0.15, 0.55, n.dot(sun)), up = 0.94 + 0.12 * Math.max(0, n.y);
    out.setRGB(own.r * (COOL.r + (WARM.r - COOL.r) * k), own.g * (COOL.g + (WARM.g - COOL.g) * k), own.b * (COOL.b + (WARM.b - COOL.b) * k)).multiplyScalar(up * shade).lerp(AIR, air);
  };
}
/** What is left of it at night. */
export const afterDark = (c: THREE.Color, air: number, shade = 1): THREE.Color => c.clone().multiplyScalar(0.06 * shade).lerp(DARK, 0.4 + air * 0.5);

export interface FarOf {
  T: Twin;
  halos: Parameters<typeof dots>[0];
  sun: THREE.Vector3;
}
export function farTown(k: FarOf, dice: number, frame = new THREE.Matrix4()) {
  // (Dice of its own: nobody else's street changes by it.)
  const rnd = roll(dice);
  const put = (g: THREE.BufferGeometry, c: THREE.Color, m: THREE.Matrix4, air: number, o: { shade?: number; glow?: THREE.Color; day?: THREE.Color; patchy?: THREE.Color } = {}) =>
    void k.T.add(g, c, frame.clone().multiply(m), { dayGlow: o.day ?? throughAir(c, air, k.sun, o.shade, o.patchy), glow: o.glow ?? afterDark(c, air, o.shade) });
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, air: number, o: Parameters<typeof put>[4] = {}) =>
    put(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), c, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), air, o);
  /** A flat piece on a front that faces +z. */
  const flat = (x0: number, x1: number, y0: number, y1: number, z: number, c: THREE.Color, air: number, o: Parameters<typeof put>[4] = {}) =>
    put(new THREE.PlaneGeometry(x1 - x0, y1 - y0), c, at((x0 + x1) / 2, (y0 + y1) / 2, z), air, o);
  const glass = col("#3d5872"), trim = col("#efe4cf"), iron = col("#3a4654");
  const LIT = c3(1.5, 0.95, 0.42);
  const MOONLIT = c3(0.028, 0.05, 0.088);
  /** A house that shows its front to +z at `z`. `size`: 0 small panes, 1 tall ones, 2 long bands. `fine`: near enough for sills, a balcony and a door. */
  const house = (x: number, z: number, w: number, h: number, c: THREE.Color, air: number, size: 0 | 1 | 2, fine = false) => {
    const deep = Math.min(34, w * 0.8), foot = fine ? 11 : 6;
    box(x, x + w, 0, h, z - deep, z, c, air);
    // The cornice, and over it a parapet, a tank or a hut.
    box(x - 0.9, x + w + 0.9, h - 1.2, h + 1.1, z - deep, z + 1.1, trim, air);
    const top = Math.floor(rnd() * 3), tx = x + w * (0.3 + 0.35 * rnd());
    if (top === 0) box(x, x + w, h + 1.1, h + 4, z - 1.4, z, c, air, { shade: 0.94 });
    else if (top === 1) {
      for (const [dx, dz] of [[-2, -7], [2, -7], [-2, -3], [2, -3]] as const) box(tx + dx - 0.25, tx + dx + 0.25, h + 1, h + 6, z + dz - 0.25, z + dz + 0.25, iron, air);
      put(new THREE.CylinderGeometry(3.4, 3.4, 6.4, 9), col("#b9826a"), at(tx, h + 9.2, z - 5), air);
      put(new THREE.ConeGeometry(3.9, 2.6, 9), iron, at(tx, h + 13.7, z - 5), air);
    } else box(tx - 4, tx + 4, h + 1, h + 7.5, z - 12, z - 4, trim, air, { shade: 0.9 });
    if (fine) {
      // The ground floor in a color of its own: a shop's window, its awning, a door.
      box(x - 0.2, x + w + 0.2, 0, foot - 1, z, z + 0.5, c.clone().lerp(iron, 0.45), air);
      box(x - 0.4, x + w + 0.4, foot - 1, foot - 0.3, z, z + 1, trim, air);
      flat(x + 1.6, x + w * 0.62, 2, foot - 2.6, z + 0.6, glass, air, { glow: LIT.clone().multiplyScalar(rnd() < 0.5 ? 1 : 0.3) });
      flat(x + w * 0.72, x + w * 0.72 + 3.6, 0, 7.6, z + 0.6, iron, air);
      const cloth = [col("#e8735a"), col("#1f8f95"), col("#f0b84a")][Math.floor(rnd() * 3)]!;
      put(new THREE.BoxGeometry(w * 0.62 - 0.6, 0.3, 4.4), cloth, at(x + w * 0.31 + 0.8, foot - 2.6, z + 2.4).multiply(new THREE.Matrix4().makeRotationX(0.42)), air);
    }
    // Windows: all of one house alike, no two houses beside each other.
    const [gap, tall, wide] = ([[10, 5.4, 3.4], [12.5, 8.6, 3], [10.5, 4.2, 0]] as const)[size];
    const n = size === 2 ? 1 : Math.max(2, Math.round(w / (size ? 7.4 : 6.6)));
    for (let y = foot + 2.4, row = 0; y + tall < h - 2; y += gap, row++)
      for (let i = 0; i < n; i++) {
        const [a, b] = size === 2 ? [x + w * 0.08, x + w * 0.92] : [x + (w * (i + 0.5)) / n - wide / 2, x + (w * (i + 0.5)) / n + wide / 2];
        // (One in four has a light on, each as warm as it likes.)
        const on = rnd() < 0.26, pane = rnd() < 0.18 ? trim.clone().lerp(glass, 0.35) : glass;
        flat(a, b, y, y + tall, z + 0.15, pane, air, on ? { glow: LIT.clone().multiplyScalar(0.35 + 0.65 * rnd()) } : { glow: afterDark(glass, air, 0.7) });
        if (fine) flat(a - 0.4, b + 0.4, y - 0.7, y - 0.05, z + 0.3, trim, air), size === 1 && flat(a - 0.4, b + 0.4, y + tall, y + tall + 0.8, z + 0.3, trim, air);
        // A balcony, where one would like to stand.
        if (fine && size === 1 && row === 1 && i % 2 === 0) box(a - 1.2, b + 1.2, y - 1, y - 0.4, z, z + 3, trim, air), flat(a - 1.2, b + 1.2, y - 0.4, y + 2.4, z + 3, iron, air + 0.1), box(a - 0.8, b + 0.8, y - 0.4, y + 0.8, z + 2, z + 2.9, col("#4f8a5c"), air);
      }
    // (The side the sun is on has windows too, two rows of them, or it is a blank wall.)
  };
  const PAINT = ["#ead2ae", "#d98a6c", "#e9ddc6", "#d9a65e", "#8fb0b4", "#cf7f6b", "#c9cfd4"].map((c) => col(c));
  /** A row of them from x0 to x1. `gapped`: here and there one sees between two. */
  const row = (z: number, x0: number, x1: number, wide: number, low: number, high: number, air: number, fine = false) => {
    let [size, tone] = [-1, -1];
    for (let x = x0; x < x1 - wide * 0.4; ) {
      const w = Math.min(x1 - x, wide * (0.7 + 0.6 * rnd()));
      const pick = (n: number, last: number) => { const i = Math.floor(rnd() * n); return i === last ? (i + 1) % n : i; };
      (size = pick(3, size)), (tone = pick(PAINT.length, tone));
      house(x, z - (fine ? 0 : rnd() * wide * 0.3), w, low + (high - low) * rnd(), PAINT[tone]!, air, size as 0 | 1 | 2, fine);
      x += w + (fine ? 0 : rnd() < 0.3 ? 8 * rnd() : 0);
    }
  };
  const tree = (x: number, z: number, y: number, r: number, air: number, c = "#4f8a5c", fine = 1) => {
    put(new THREE.IcosahedronGeometry(1, fine), col(c), new THREE.Matrix4().compose(new THREE.Vector3(x, y + r * 0.95, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), x), new THREE.Vector3(r, r * 1.08, r * 0.9)), air);
    // (Near ones are two crowns, not one ball.)
    if (r > 8 && fine) put(new THREE.IcosahedronGeometry(1, 1), col(c).multiplyScalar(1.16), new THREE.Matrix4().compose(new THREE.Vector3(x + r * 0.5, y + r * 1.35, z + r * 0.35), new THREE.Quaternion(), new THREE.Vector3(r * 0.66, r * 0.62, r * 0.6)), air);
  };
  /** A hill with a soft edge: a dome whose rim and back wander, lit from where the sun is. */
  const hill = (x: number, z: number, w: number, h: number, d: number, c: string, air: number, fine = 4) => {
    const g = new THREE.SphereGeometry(1, 7 * fine, 3 * fine, 0, Math.PI * 2, 0, Math.PI / 2), p = g.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const [px, py, pz] = [p.getX(i), p.getY(i), p.getZ(i)], a = Math.atan2(pz, px);
      const r = 1 + 0.09 * Math.sin(a * 3 + dice) + 0.05 * Math.sin(a * 7 + 2 * dice);
      p.setXYZ(i, px * r, py ** 1.25 * (1 + 0.1 * Math.sin(px * 5 + dice) * (1 - py * 0.5)), pz * r);
    }
    g.computeVertexNormals();
    // (After dark not black: the sky's blue lies on it.)
    const lit = (k: THREE.Color) => afterDark(k, air).lerp(MOONLIT, 0.55);
    put(g, col(c), new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(w, h, d)), air, { patchy: col(c).lerp(col("#c9cf84"), 0.5), shade: 1.12, glow: lit(col(c)) });
    // How high it is at a place, for whatever stands on it.
    const high = (px: number, pz: number) => h * Math.max(0, 1 - ((px - x) / w) ** 2 - ((pz - z) / d) ** 2) ** 0.625;
    // Woods in clumps, and along the top, so that its edge is broken; a few houses among them with a window lit. (Dice of
    // its own: whatever is built after stands where it stood.)
    const own = roll(Math.round(dice + x * 3 - z + w));
    const s = Math.max(2.4, h * 0.062);
    const clumps = fine * 4;
    for (let i = 0; i < clumps; i++) {
      // (Every third clump sits on the top of it.)
      const [u, v] = [(own() * 2 - 1) * 0.86, i % 3 ? 0.15 + 0.7 * own() : 0.02 + 0.1 * own()];
      for (let j = 0; j < 4; j++) {
        const [px, pz] = [x + u * w + (own() - 0.5) * s * 5, z + v * d + (own() - 0.5) * s * 4];
        const y = high(px, pz);
        if (y < s) continue;
        const r = s * (0.7 + 0.7 * own()), green = col(["#3d7049", "#4a8456", "#356048"][(i + j) % 3]!);
        put(new THREE.IcosahedronGeometry(1, 0), green, new THREE.Matrix4().compose(new THREE.Vector3(px, y + r * 0.45, pz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), own() * 6), new THREE.Vector3(r, r * (0.9 + 0.5 * own()), r)), air, { glow: lit(green) });
      }
    }
    for (let i = 0; i < fine * 3; i++) {
      const [px, pz] = [x + (own() * 2 - 1) * 0.75 * w, z + (0.25 + 0.6 * own()) * d];
      const y = high(px, pz) - s * 0.2;
      if (y < s) continue;
      const [a, b] = [s * (1.4 + own()), s * (0.9 + 0.5 * own())];
      box(px - a / 2, px + a / 2, y, y + b, pz - a / 2, pz + s * 0.9, col(["#f3e6cc", "#e8a58c", "#f6efe2", "#d8c39a"][i % 4]!), air);
      put(new THREE.ConeGeometry(a * 0.78, b * 0.7, 4, 1), col(["#a5533c", "#8a5a44", "#1f7d86"][i % 3]!), at(px, y + b * 1.35, pz).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 4)), air);
      flat(px - a * 0.22, px + a * 0.22, y + b * 0.28, y + b * 0.7, pz + s * 0.92, col("#3d5872"), air, own() < 0.7 ? { glow: LIT.clone().multiplyScalar(0.7 + own()) } : {});
    }
    return high;
  };
  return { rnd, put, box, flat, house, row, tree, hill };
}

/**
 * The head of a floodlight: a dark housing with its lamps in it, one by one, in place of a white plate. By day dark glass with the sky in its upper half; after dark each lamp has a bright
 * heart. Faces +z (`turn` for another way). `add` puts it in the street's draw.
 */
export function floodHead(T: Twin, x: number, y: number, z: number, w: number, h: number, cols: number, rows: number, turn = 0, air = 0): void {
  const frame = new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z), put = (g: THREE.BufferGeometry, m: THREE.Matrix4, day: THREE.Color, glow: THREE.Color) => T.add(g, day, frame.clone().multiply(m), { dayGlow: day.clone().lerp(AIR, air), glow });
  const [iron, edge] = [col("#27303c"), col("#6d7684")], r = Math.min(w / cols, h / rows) * 0.4;
  put(new THREE.BoxGeometry(w, h, w * 0.05), at(0, 0, -w * 0.03), iron, c3(0.012, 0.016, 0.024));
  // (A visor over it, a rail to stand on under it.)
  put(new THREE.BoxGeometry(w * 1.04, h * 0.05, w * 0.14), at(0, h * 0.52, w * 0.04), edge, c3(0.03, 0.035, 0.045));
  put(new THREE.BoxGeometry(w * 1.08, h * 0.04, w * 0.12), at(0, -h * 0.56, w * 0.03), edge, c3(0.05, 0.055, 0.065));
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const m = at(w * ((i + 0.5) / cols - 0.5), h * ((j + 0.5) / rows - 0.5), w * 0.012);
      put(new THREE.CircleGeometry(r, 9), m, c3(0.3, 0.36, 0.44), c3(0.85, 0.9, 0.98));
      put(new THREE.CircleGeometry(r * 0.62, 7), m.clone().multiply(at(0, r * 0.12, w * 0.008)), c3(0.5, 0.58, 0.67), c3(2.6, 2.75, 2.9));
    }
}
