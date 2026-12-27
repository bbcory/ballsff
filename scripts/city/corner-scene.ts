/**
 * City · the first street corner of Coast Town (slice 0 of CITY-PLAN.md: pictures only, nothing in the app).
 * Coral Street runs from the camera down to the sea; Gull Lane crosses it with the tram on it. On the left: THE RAIL
 * (clothes) in brick, then the coral block with the barber on its corner, then the cream block with the cafe. On the
 * right: the food stand on its tiled square, the court behind its fence, a low shed for boards, the bay. The tower
 * stands far off downtown. Built once, lit twice. Feet; x across the street, y up, the sea toward -z.
 */
import * as THREE from "three";
import { at, chunk, col, cones, dots, People, roll, sky, softDot, TAU, type Keep, type Lamp, type PeopleLight, type Person } from "@/components/park/courts/kit";
import { Atlas, Faces, Hours, Twin, type Box, type UV, type V3 } from "./corner-kit";
import { ground, sea, seaY, type Caster, type Slab } from "./corner-ground";
import { farShore, type FarLook } from "./corner-far";
import { cuts, walls } from "./corner-paint";
import { FIGURES, type FigureLook, type FigurePose } from "./people";
import { CityFigures, strideOf, type Spot } from "./figures";

export const SUN: V3 = [0.5, 0.27, -0.83];
export const MOON: V3 = [0.06, 0.125, -0.99];
const c3 = (r: number, g: number, b: number) => new THREE.Color(r, g, b);

export interface Corner {
  group: THREE.Group;
  /** Lights for whoever is a full player (everything else carries its own light). */
  lights: THREE.Object3D[];
  tick(t: number): void;
  /** Where the full people stand: x, z, which way they face. */
  spots: Record<string, [number, number, number, number]>;
  /** The two who stand elsewhere when the phone is held upright: where they stand in the wide view and in the upright one. */
  both: Record<string, [[number, number, number, number], [number, number, number, number]]>;
  /** How far each of the full ones turns the head, to look at you (degrees, to their left +). */
  looks: Record<string, number>;
  counts: { people: number; wallsUsed: number; cutsUsed: number };
}

export function corner(o: { night: boolean; keep: Keep; aniso: number; lite?: boolean; upright?: boolean; live?: boolean; far?: FarLook }): Corner {
  const { night, keep } = o;
  const group = new THREE.Group();
  const u = { n: { value: night ? 1 : 0 }, t: { value: 0 } };
  const rnd = roll(2026);

  // ── the light ────────────────────────────────────────────────────────────
  const WARM = c3(2.6, 1.7, 0.85);
  const COOL = c3(1.5, 1.7, 2.0);
  const lamps: Lamp[] = [
    { at: [-11.2, 12.4, -6], c: WARM.clone().multiplyScalar(1.25), r: 15 },
    { at: [11.2, 12.4, -46], c: WARM.clone().multiplyScalar(1.1), r: 15 },
    { at: [-11.2, 12.4, -130], c: WARM.clone(), r: 15 },
    { at: [11.2, 12.4, -165], c: WARM.clone(), r: 15 },
    { at: [18, 9, 7], c: c3(2.6, 1.6, 0.7), r: 18 },
    { at: [34, 25, -18], c: COOL.clone(), r: 30 },
    { at: [34, 25, -58], c: COOL.clone(), r: 30 },
    { at: [0, 13.5, 6], c: c3(0.7, 0.46, 0.22), r: 10 },
    { at: [0, 14.5, -32], c: c3(0.7, 0.46, 0.22), r: 10 },
    { at: [0, 15, -61], c: c3(0.7, 0.46, 0.22), r: 10 },
    { at: [4, 4, -83], c: c3(1.6, 1.5, 1.2), r: 11 },
    { at: [-18, 6, -112], c: c3(1.8, 1.2, 0.6), r: 12 },
  ];
  const DAY = { sunC: c3(2.7, 1.85, 1.05), shade: c3(0.2, 0.25, 0.41), top: c3(0.15, 0.2, 0.33), haze: c3(1.0, 0.86, 0.74) };
  const NIGHT = { moonC: c3(0.1, 0.13, 0.2), shade: c3(0.03, 0.04, 0.08), top: c3(0.02, 0.03, 0.06), haze: c3(0.03, 0.045, 0.095) };
  const FAR = { thick: 0.0003, clear: 180 };
  const H = new Hours({ sun: SUN, sunC: DAY.sunC, dayShade: DAY.shade, dayTop: DAY.top, dayHaze: DAY.haze, moon: MOON, moonC: NIGHT.moonC, nightShade: NIGHT.shade, nightTop: NIGHT.top, nightHaze: NIGHT.haze, lamps, ...FAR });
  const moon = new THREE.Vector3(...MOON).normalize();

  // ── what things are made with ────────────────────────────────────────────
  let T = new Twin(H);
  let F = new Faces(H);
  const C = new Faces(H);
  const X = new Faces(H);
  const sheet = new Atlas(2048, 2048);
  const L = walls(sheet);
  const holes = new Atlas(1024, 512);
  const K = cuts(holes);
  const casters: Caster[] = [];
  const halos: Parameters<typeof dots>[0] = [];
  const beams: Parameters<typeof cones>[0] = [];
  const bulb = c3(7, 4.6, 2.0);
  const paleBulb = c3(0.95, 0.9, 0.78);

  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}) =>
    T.add(chunk(x1 - x0, y1 - y0, z1 - z0, 0.07), c, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), more);
  const tube = (x: number, z: number, y0: number, y1: number, r0: number, r1: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}) =>
    T.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, 8), c, at(x, (y0 + y1) / 2, z), more);
  const up = new THREE.Vector3(0, 1, 0);
  const bar = (a: V3, b: V3, r: number, c: THREE.Color, r2 = r) => {
    const [va, vb] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const d = vb.clone().sub(va);
    const m = new THREE.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize()), new THREE.Vector3(1, 1, 1));
    T.add(new THREE.CylinderGeometry(r2, r, d.length(), 6), c, m);
  };
  const ball = (x: number, y: number, z: number, r: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}, fine = 1) => T.add(new THREE.IcosahedronGeometry(r, fine), c, at(x, y, z), more);
  /** Something solid that stands in the sun's way, and throws a shadow on the ground. */
  const block = (b: Box, onGround = true) => {
    H.blocks.push(b);
    if (onGround) casters.push({ box: { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 }, h: b.y1, y0: b.y0 });
  };
  const sub = (uv: UV, u0: number, u1: number, v0 = 0, v1 = 1): UV => [uv[0] + (uv[2] - uv[0]) * u0, uv[1] + (uv[3] - uv[1]) * v0, uv[0] + (uv[2] - uv[0]) * u1, uv[1] + (uv[3] - uv[1]) * v1];
  /** A point a share of the way from a to b. */
  const mid = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  /** Floors of flats over a shop: `n` bays a floor from a to b (left to right as you face it), each one of `looks`. */
  const flats = (a: V3, b: V3, y: number, floors: number, tall: number, n: number, looks: UV[], warm: number, cell = 4) => {
    for (let f = 0; f < floors; f++)
      for (let i = 0; i < n; i++) {
        const [p, q] = [mid(a, b, i / n), mid(a, b, (i + 1) / n)];
        const lit = rnd() < warm;
        const k = 0.7 + rnd() * 0.8;
        F.wall([p[0], y + f * tall, p[2]], [q[0], y + f * tall, q[2]], tall, looks[Math.floor(rnd() * looks.length)]!, { cell, glow: lit ? (rnd() < 0.15 ? c3(1.6 * k, 2.2 * k, 3.4 * k) : c3(3.4 * k, 2.7 * k, 1.9 * k)) : c3(0, 0, 0) });
      }
  };
  /** Cloth out over a shopfront from the wall line a to b, `out` feet into the street, with a hanging edge. */
  const awning = (a: V3, b: V3, out: V3, drop: number, uv: UV) => {
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const n = Math.max(1, Math.round(len / 10));
    for (let i = 0; i < n; i++) {
      const [p, q] = [mid(a, b, i / n), mid(a, b, (i + 1) / n)];
      const [p2, q2]: [V3, V3] = [
        [p[0] + out[0], p[1] - drop, p[2] + out[2]],
        [q[0] + out[0], q[1] - drop, q[2] + out[2]],
      ];
      F.quad(p2, q2, q, p, uv, { cell: 5, k: 1.15 });
      F.wall([p2[0], p2[1] - 0.8, p2[2]], [q2[0], q2[1] - 0.8, q2[2]], 0.8, sub(uv, 0, 1, 0.55, 1), { cell: 5, sway: [0.03, 0.03] });
    }
    H.blocks.push({ x0: Math.min(a[0], a[0] + out[0], b[0]), x1: Math.max(a[0], a[0] + out[0], b[0]), y0: a[1] - drop, y1: a[1], z0: Math.min(a[2], b[2], a[2] + out[2]), z1: Math.max(a[2], b[2], a[2] + out[2]) });
  };
  /** A line of small lamps slung from a to b; `flags` hangs pennants on it instead. */
  const slung = (a: V3, b: V3, sag: number, n: number, flags = false) => {
    const pt = (k: number): V3 => {
      const p = mid(a, b, k);
      return [p[0], p[1] - sag * 4 * k * (1 - k), p[2]];
    };
    for (let i = 0; i < 10; i++) bar(pt(i / 10), pt((i + 1) / 10), 0.035, col("#2b2f36"));
    const cloth = [col("#e8735a"), col("#f3e6cc"), col("#1f8f95"), col("#f0b84a")];
    for (let i = 0; i < n; i++) {
      const p = pt((i + 0.5) / n);
      if (flags) {
        const d = new THREE.Vector3(b[0] - a[0], 0, b[2] - a[2]).normalize().multiplyScalar(0.7);
        C.quad([p[0] - d.x, p[1] - 1.75, p[2] - d.z], [p[0] + d.x, p[1] - 1.75, p[2] + d.z], [p[0] + d.x, p[1], p[2] + d.z], [p[0] - d.x, p[1], p[2] - d.z], [K.pennant[0], K.pennant[1], K.pennant[2], K.pennant[3]], { tint: cloth[i % 4]!, cell: 9, sway: [0.09, 0.09], k: 1.2 });
      } else {
        ball(p[0], p[1] - 0.22, p[2], 0.17, paleBulb, { glow: bulb, dayGlow: paleBulb }, 0);
        if (night) halos.push({ at: [p[0], p[1] - 0.22, p[2]], size: 1.5, kind: 0, c: c3(0.9, 0.55, 0.2) });
      }
    }
  };
  /** A lamp post with its arm over the road (`side` 1: the arm points toward +x). */
  const post = (x: number, z: number, side: number) => {
    const iron = col("#23302f");
    box(x - 0.55, x + 0.55, 0.5, 1.5, z - 0.55, z + 0.55, iron);
    tube(x, z, 1.5, 13.2, 0.26, 0.16, iron);
    bar([x, 13, z], [x + side * 2, 13.7, z], 0.1, iron);
    bar([x, 11.2, z], [x + side * 1.4, 13.4, z], 0.05, iron);
    const lx = x + side * 2;
    box(lx - 0.55, lx + 0.55, 11.7, 13.1, z - 0.55, z + 0.55, paleBulb, { glow: c3(8, 5.4, 2.6), dayGlow: c3(0.9, 0.88, 0.8) });
    box(lx - 0.7, lx + 0.7, 13.1, 13.35, z - 0.7, z + 0.7, iron);
    casters.push({ pole: [x, z], h: 13.5, r: 0.3 });
    if (night) {
      halos.push({ at: [lx, 12.4, z], size: 7, kind: 0, c: c3(1.0, 0.66, 0.3) });
      beams.push({ from: [lx, 11.8, z], to: [lx, 0.4, z], r0: 0.5, r1: 8.5, c: c3(1.0, 0.7, 0.36) });
      for (let i = 0; i < 6; i++) halos.push({ at: [lx + (rnd() - 0.5) * 3, 11 + rnd() * 3, z + (rnd() - 0.5) * 3], size: 0.22, kind: 2, c: c3(1.4, 1.2, 0.8) });
    }
  };
  const pits: [number, number][] = [];
  /** A palm: a trunk that leans a little, a head of leaves the wind moves. */
  const palm = (x: number, z: number, h: number, lean: [number, number], pit = true) => {
    const bark = col("#8a6f55");
    const top: V3 = [x + lean[0], h, z + lean[1]];
    const at2 = (k: number): V3 => [x + lean[0] * k * k, 0.4 + (h - 0.4) * k, z + lean[1] * k * k];
    for (let i = 0; i < 6; i++) bar(at2(i / 6), at2((i + 1) / 6), 0.72 - i * 0.05, i % 2 ? bark : col("#7a614b"), 0.67 - i * 0.05);
    ball(top[0], top[1] - 0.4, top[2], 1.0, col("#5a4a32"), {}, 0);
    const n = 11;
    for (let i = 0; i < n; i++) {
      const an = (i / n) * TAU + rnd() * 0.4;
      const len = 10 + rnd() * 4;
      const dir = new THREE.Vector3(Math.cos(an), 0, Math.sin(an));
      const w = new THREE.Vector3().crossVectors(dir, up).multiplyScalar(0.8).add(new THREE.Vector3(0, 0.6, 0)).multiplyScalar(2.3);
      const rise = 0.5 + rnd() * 0.5;
      const sp = (s: number) => new THREE.Vector3(top[0], top[1], top[2]).addScaledVector(dir, len * s * 0.9).add(new THREE.Vector3(0, (s * rise - s * s * 1.25) * len * 0.62, 0));
      const tint = c3(0.8 + rnd() * 0.4, 0.9 + rnd() * 0.3, 0.7 + rnd() * 0.3);
      for (let k = 0; k < 3; k++) {
        const [p, q] = [sp(k / 3), sp((k + 1) / 3)];
        C.quad([p.x - w.x, p.y - w.y, p.z - w.z], [q.x - w.x, q.y - w.y, q.z - w.z], [q.x + w.x, q.y + w.y, q.z + w.z], [p.x + w.x, p.y + w.y, p.z + w.z], sub(K.frond, k / 3, (k + 1) / 3), { tint, cell: 99, sway: [0.14 * k, 0.14 * (k + 1)], k: 1.25 });
      }
    }
    casters.push({ pole: [x, z], h, r: 0.6 }, { crown: [x + lean[0], z + lean[1]], h, r: 9 });
    if (pit) pits.push([x, z]);
  };

  // ── the left side of Coral Street ───────────────────────────────────────
  const CREAM = col("#f1e2c2");
  const STONE = col("#e6dccb");
  // THE RAIL: brick, three floors.
  F.wall([-24, 0.5, 40], [-24, 0.5, 22], 12.5, L.brickPlain, { cell: 3 });
  F.wall([-24, 0.5, 22], [-24, 0.5, -18], 12.5, L.railFront, { cell: 2.5, glow: c3(1.7, 1.55, 1.3) });
  flats([-24, 13, 40], [-24, 13, -18], 13, 2, 10.5, 5, L.brickBay, 0.75, 3);
  box(-25, -23.6, 33.4, 34.8, -18, 40, STONE);
  box(-24.6, -23.8, 12.7, 13.3, -18, 40, STONE);
  block({ x0: -64, x1: -24, y0: 0, y1: 34, z0: -18, z1: 40 }, false);
  awning([-24, 14, 22], [-24, 14, -18], [5.5, 0, 0], 2, L.awnCoral);
  [0, 3, 1].forEach((k, i) => F.wall([-23.9, 3.2 + (i % 2) * 0.3, 37 - i * 3.6], [-23.9, 3.2 + (i % 2) * 0.3, 34.6 - i * 3.6], 3.4, L.posters[k]!, { cell: 5 }));
  // Things on its roof: a tank on legs, a vent, an aerial.
  tube(-40, 10, 37.5, 45, 3.4, 3.4, col("#8a5a44"));
  T.add(new THREE.ConeGeometry(3.8, 2.4, 10), col("#6d4a35"), at(-40, 46.2, 10));
  for (const [dx, dz] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]] as const) tube(-40 + dx, 10 + dz, 34, 37.5, 0.18, 0.18, col("#3a3f48"));
  box(-32, -29, 34, 36.4, 26, 29, col("#9aa0a6"));
  bar([-30, 34, -8], [-30, 42, -8], 0.06, col("#3a3f48"));
  bar([-31.5, 40.5, -8], [-28.5, 40.5, -8], 0.04, col("#3a3f48"));
  // Planters either side of its door, and the town's flag over it.
  for (const z of [6.6, -3.4]) {
    box(-23.7, -22.5, 0.5, 2.1, z - 1, z + 1, col("#c06a4a"));
    C.wall([-22.4, 1.9, z + 1.4], [-22.4, 1.9, z - 1.4], 2.3, K.bush, { cell: 9, sway: [0.02, 0.04], k: 1.1 });
  }
  bar([-24, 17.5, 2], [-19.6, 20.2, 2], 0.09, col("#d9cdb8"));
  C.quad([-19.9, 16.6, 2], [-19.9, 16.6, -2.4], [-19.9, 19.8, -2.4], [-19.9, 19.8, 2], K.flag, { cell: 9, sway: [0.02, 0.3], k: 1.2 });

  // The coral block: the way in to the flats, then FRESH CUT on the corner.
  F.wall([-24, 0.5, -18], [-24, 0.5, -42], 12.5, L.door, { cell: 3, glow: c3(2.6, 2.1, 1.5) });
  F.wall([-24, 0.5, -42], [-24, 0.5, -66], 12.5, L.barber, { cell: 3, glow: c3(1.5, 1.6, 1.7) });
  flats([-24, 13, -18], [-24, 13, -66], 13, 3, 10, 4, L.coralBay, 0.7, 3);
  F.wall([-64, 34, -18], [-24, 34, -18], 9, L.coralPlain, { cell: 6 });
  box(-25.1, -23.6, 42.5, 44, -66, -18, STONE);
  box(-24.5, -23.8, 12.7, 13.3, -66, -18, STONE);
  block({ x0: -64, x1: -24, y0: 0, y1: 43, z0: -66, z1: -18 }, false);
  awning([-24, 13.6, -43], [-24, 13.6, -66], [5, 0, 0], 2, L.awnRed);
  // The barber's pole, turning.
  tube(-23.3, -42, 4.6, 7.6, 0.34, 0.34, col("#f6efe2"));
  for (let k = 0; k < 5; k++) tube(-23.3, -42, 4.8 + k * 0.56, 5.08 + k * 0.56, 0.36, 0.36, col(k % 2 ? "#27324f" : "#c8423a"));
  ball(-23.3, 7.8, -42, 0.42, col("#c9cdd2"), {}, 0);
  ball(-23.3, 4.4, -42, 0.42, col("#c9cdd2"), {}, 0);
  // A bench outside it, a balcony slab or two above.
  const seat = (x0: number, x1: number, z0: number, z1: number, backX: number) => {
    box(x0, x1, 1.5, 1.7, z0, z1, col("#9a6a48"));
    box(backX - 0.1, backX + 0.1, 1.7, 3.3, z0, z1, col("#9a6a48"));
    for (const z of [z0 + 0.4, z1 - 0.4]) box(x0 + 0.1, x1 - 0.1, 0.5, 1.5, z - 0.12, z + 0.12, col("#2b2f36"));
  };
  seat(-23.3, -21.7, -53, -47, -23.3);
  seat(-14.4, -12.8, -25, -19, -12.8);
  box(-13.6, -12.4, 0.5, 3.3, -12.4, -11.2, col("#2f5a4a"));
  box(-13.7, -12.3, 3.3, 3.5, -12.5, -11.1, col("#23302f"));
  // A hydrant, and the busker's crate at the corner.
  tube(-12.9, 14, 0.5, 2.4, 0.36, 0.3, col("#e8735a"));
  ball(-12.9, 2.5, 14, 0.36, col("#e8735a"), {}, 0);
  box(-13.5, -12.3, 1.5, 1.9, 13.8, 14.2, col("#c8423a"));
  box(-15.7, -14.3, 0.5, 1.6, -61.4, -60, col("#b98a55"));
  // The corner's names on a pole.
  tube(-13.2, -65, 0.5, 11, 0.12, 0.12, col("#8a9096"));
  F.wall([-15, 9.6, -64.9], [-11.4, 9.6, -64.9], 0.84, L.street[0]!, { cell: 9 });
  F.wall([-13.3, 8.6, -63.2], [-13.3, 8.6, -66.8], 0.84, L.street[1]!, { cell: 9 });

  // Across Gull Lane: the cream block, CAFE GULL under it, tables out on the pavement.
  F.wall([-24, 0.5, -100], [-24, 0.5, -135], 11.5, L.cafe, { cell: 5, glow: c3(1.9, 1.6, 1.2) });
  F.wall([-24, 0.5, -135], [-24, 0.5, -190], 11.5, L.white, { cell: 6, tint: CREAM });
  flats([-24, 12, -100], [-24, 12, -190], 12, 2, 10, 8, L.creamBay, 0.7, 5);
  F.wall([-64, 0.5, -100], [-24, 0.5, -100], 11.5, L.white, { cell: 5, tint: CREAM });
  flats([-64, 12, -100], [-24, 12, -100], 12, 2, 10, 3, L.creamBay, 0.7, 5);
  [4, 2, 5].forEach((k, i) => F.wall([-52 + i * 4, 3.4, -99.9], [-49.6 + i * 4, 3.4, -99.9], 3.4, L.posters[k]!, { cell: 5 }));
  box(-25.1, -23.6, 31.6, 33, -190, -100, STONE);
  box(-64, -23.6, 31.6, 33, -100.9, -99.6, STONE);
  block({ x0: -64, x1: -24, y0: 0, y1: 32, z0: -190, z1: -100 }, false);
  awning([-24, 12.4, -100], [-24, 12.4, -135], [6, 0, 0], 2.1, L.awnTeal);
  for (const z of [-108, -118, -128]) {
    tube(-17.5, z, 0.5, 3, 0.1, 0.1, col("#3a3f48"));
    tube(-17.5, z, 3, 3.15, 1.4, 1.4, col("#f3e6cc"));
    tube(-17.5, z, 3.15, 8.4, 0.07, 0.07, col("#3a3f48"));
    T.add(new THREE.ConeGeometry(3.6, 1.5, 8), col(z === -118 ? "#f3e6cc" : "#1f8f95"), at(-17.5, 8.9, z));
  }

  // ── the right side ──────────────────────────────────────────────────────
  // HOT HAND, the stand: tiles to the counter, four posts, a sign all round, a striped roof edge.
  const [sx0, sx1, sz0, sz1] = [15, 25, -4, 6];
  F.wall([sx0, 0.5, sz0], [sx0, 0.5, sz1], 3.5, L.standBody, { cell: 3 });
  F.wall([sx0, 0.5, sz1], [sx1, 0.5, sz1], 3.5, L.standBody, { cell: 3 });
  box(sx0 - 0.5, sx1 + 0.3, 4, 4.3, sz0 - 0.3, sz1 + 0.5, col("#9a6a48"));
  box(sx1 - 0.4, sx1, 4.3, 8.5, sz0, sz1, col("#f3e6cc"));
  box(sx0, sx1, 4.3, 8.5, sz0, sz0 + 0.4, col("#f3e6cc"));
  for (const [x, z] of [[sx0 + 0.2, sz0 + 0.2], [sx0 + 0.2, sz1 - 0.2], [sx1 - 0.2, sz1 - 0.2]] as const) tube(x, z, 4.3, 8.5, 0.16, 0.16, col("#2b2f36"));
  F.wall([sx0 - 0.2, 8.5, sz0 - 0.2], [sx0 - 0.2, 8.5, sz1 + 0.2], 2.3, L.standSign, { cell: 4, glow: c3(1.5, 1.3, 1.0) });
  F.wall([sx0 - 0.2, 8.5, sz1 + 0.2], [sx1 + 0.2, 8.5, sz1 + 0.2], 2.3, L.standSign, { cell: 4, glow: c3(1.5, 1.3, 1.0) });
  box(sx0 - 0.5, sx1 + 0.5, 10.8, 11.1, sz0 - 0.5, sz1 + 0.5, col("#1f8f95"));
  awning([sx0 - 0.2, 8.5, sz0 - 0.2], [sx0 - 0.2, 8.5, sz1 + 0.2], [-4, 0, 0], 1.6, L.awnRed);
  awning([sx0 - 0.2, 8.5, sz1 + 0.2], [sx1 + 0.2, 8.5, sz1 + 0.2], [0, 0, 4], 1.6, L.awnRed);
  block({ x0: sx0, x1: sx1, y0: 0, y1: 11, z0: sz0, z1: sz1 });
  casters.push({ box: { x0: sx0 - 4, x1: sx0, z0: sz0, z1: sz1 }, y0: 6.9, h: 8.5 }, { box: { x0: sx0, x1: sx1, z0: sz1, z1: sz1 + 4 }, y0: 6.9, h: 8.5 });
  // Inside: the grill, a row of bottles, a lamp; a pipe through the roof with the smoke coming out.
  box(21, 24, 4.3, 5.1, -3, 0, col("#23262c"));
  for (let i = 0; i < 7; i++) tube(16.2 + i * 0.5, 5.5, 4.3, 5.2, 0.14, 0.1, col(["#e8735a", "#f0b84a", "#58a85a", "#c8423a"][i % 4]!));
  ball(20, 8, 1, 0.45, paleBulb, { glow: c3(9, 6, 2.6), dayGlow: paleBulb }, 1);
  tube(23.5, -2.5, 11, 13.4, 0.35, 0.35, col("#6a6c72"));
  T.add(new THREE.ConeGeometry(0.7, 0.5, 8), col("#55585e"), at(23.5, 13.9, -2.5));
  if (night) halos.push({ at: [20, 8, 1], size: 6, kind: 0, c: c3(1.0, 0.62, 0.26) });
  // What it puts out on the pavement: the board with today's food, a high table, crates, a mast with the flag.
  F.quad([11.6, 0.5, 9.8], [13.9, 0.5, 9.8], [13.9, 3.7, 9.0], [11.6, 3.7, 9.0], L.standMenu, { cell: 5, glow: c3(1.2, 1.2, 1.2) });
  // Tonight's game, on a board at the kerb across the street; somebody at a window over the barber's; a ball somebody let roll.
  F.quad([-19.4, 0.5, 3.4], [-16.4, 0.5, 3.4], [-16.4, 4.7, 2.5], [-19.4, 4.7, 2.5], L.tonight, { cell: 5, glow: c3(1.5, 1.4, 1.2) });
  box(-19.3, -16.5, 0.5, 4.5, 1.2, 1.4, col("#3a3f48"));
  F.wall([-23.88, 23, -18], [-23.88, 23, -30], 10, L.coralBay[0]!, { cell: 3, glow: c3(3.6, 2.9, 2.0) });
  ball(1.4, 0.42, 9.5, 0.42, col("#d9722e"), {}, 1);
  casters.push({ crown: [1.4, 9.5], h: 0.7, r: 0.5 });
  tube(17.6, 12.6, 0.5, 4.0, 0.14, 0.14, col("#3a3f48"));
  tube(17.6, 12.6, 4.0, 4.16, 1.35, 1.35, col("#f3e6cc"));
  tube(17.6, 12.6, 0.5, 0.62, 0.8, 0.8, col("#3a3f48"));
  box(25.3, 27, 0.5, 1.9, 2.4, 4, col("#b98a55"));
  box(25.5, 26.9, 1.9, 3.2, 2.6, 3.9, col("#9a6a48"));
  box(25.4, 27.2, 0.5, 2.3, 4.4, 6.2, col("#2c9aa0"));

  // The court behind its fence: posts, wire, two baskets, the lamps that make it an island at night.
  const [cx0, cx1, cz0, cz1] = [26, 80, -66, -10];
  const steel = col("#8a9096");
  const wire = c3(0.75, 0.78, 0.82);
  const fence = (a: V3, b: V3, tall = 12) => {
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const n = Math.max(1, Math.round(len / 6));
    for (let i = 0; i < n; i++) for (let j = 0; j < tall / 6; j++) X.wall(mid([a[0], a[1] + j * 6, a[2]], [b[0], b[1] + j * 6, b[2]], i / n), mid([a[0], a[1] + j * 6, a[2]], [b[0], b[1] + j * 6, b[2]], (i + 1) / n), 6, K.link, { cell: 9, tint: wire });
    for (let i = 0; i <= n; i += 2) {
      const p = mid(a, b, i / n);
      tube(p[0], p[2], 0.3, tall + 0.7, 0.13, 0.13, steel);
    }
    bar([a[0], tall + 0.5, a[2]], [b[0], tall + 0.5, b[2]], 0.09, steel);
    bar([a[0], 0.7, a[2]], [b[0], 0.7, b[2]], 0.07, steel);
    casters.push({ line: [a[0], a[2], b[0], b[2]], h: tall + 0.5, a: 0.3 });
  };
  // (Low along the street, so the street sees the game.)
  fence([cx0, 0.5, cz0], [cx0, 0.5, -34], 6);
  fence([cx0, 0.5, -28], [cx0, 0.5, cz1], 6);
  fence([cx0, 0.5, cz1], [cx1, 0.5, cz1]);
  fence([cx1, 0.5, cz0], [cx0, 0.5, cz0]);
  F.wall([cx0 - 0.1, 3.2, -62], [cx0 - 0.1, 3.2, -46], 2.6, L.banner, { cell: 5, sway: [0.03, 0.03] });
  const hoop = (mx: number, z: number, face: number) => {
    tube(mx, z - face * 3.2, 0, 11.6, 0.3, 0.24, steel);
    bar([mx, 11.4, z - face * 3.2], [mx, 11.4, z - face * 0.2], 0.16, steel);
    const [l, r]: [V3, V3] = face > 0 ? [[mx - 3, 9.6, z], [mx + 3, 9.6, z]] : [[mx + 3, 9.6, z], [mx - 3, 9.6, z]];
    F.wall(l, r, 3.5, L.board, { cell: 9 });
    T.add(new THREE.TorusGeometry(0.76, 0.06, 5, 14).rotateX(Math.PI / 2), col("#e8532a"), at(mx, 10, z + face * 0.95));
    C.wall([mx - 0.76, 8.5, z + face * 0.95], [mx + 0.76, 8.5, z + face * 0.95], 1.5, K.net, { cell: 9 });
    C.wall([mx, 8.5, z + face * 0.19], [mx, 8.5, z + face * 1.71], 1.5, K.net, { cell: 9 });
    casters.push({ pole: [mx, z - face * 3.2], h: 11.6, r: 0.35 });
  };
  hoop(53, cz0 + 5, 1);
  hoop(53, cz1 - 5, -1);
  // The street's own hoop, on the wide pavement by the court: the game the street can see, a ball on its way up.
  hoop(20, -63, 1);
  ball(20.4, 12.4, -60.4, 0.4, col("#d9722e"), {}, 1);
  for (const [x, z] of [[cx0, cz1], [cx0, cz0]] as const) {
    tube(x, z, 0.5, 26, 0.3, 0.2, steel);
    box(x - 0.2, x + 2.4, 25, 26.2, z - 1.3, z + 1.3, col("#3a3f48"));
    box(x + 0.2, x + 2.2, 24.8, 25, z - 1.1, z + 1.1, paleBulb, { glow: c3(9, 10, 12), dayGlow: c3(0.8, 0.82, 0.86) });
    casters.push({ pole: [x, z], h: 26, r: 0.4 });
    if (night) {
      halos.push({ at: [x + 1.2, 24.8, z], size: 9, kind: 0, c: c3(0.6, 0.7, 0.9) });
      beams.push({ from: [x + 1.2, 24.6, z], to: [x + 16, 0.3, z + (z > -30 ? -12 : 12)], r0: 1, r1: 17, c: c3(0.45, 0.52, 0.66) });
    }
  }
  seat(27.4, 29, -44, -36, 27.4);
  // The wall behind the court, painted, with a tank on its roof.
  F.wall([84, 0, -80], [84, 0, -66], 38, L.brickPlain, { cell: 6 });
  F.wall([84, 0, -66], [84, 0, -6], 30, L.mural, { cell: 6 });
  F.wall([84, 30, -66], [84, 30, -6], 8, L.brickPlain, { cell: 6 });
  F.wall([84, 0, -6], [84, 0, 0], 38, sub(L.brickPlain, 0, 0.5), { cell: 6 });
  box(83.4, 85, 37.4, 38.8, -80, 0, STONE);
  block({ x0: 84, x1: 130, y0: 0, y1: 38, z0: -80, z1: 0 });
  tube(100, -30, 41, 49, 4, 4, col("#8a5a44"));
  T.add(new THREE.ConeGeometry(4.4, 2.6, 10), col("#6d4a35"), at(100, 50.3, -30));
  for (const [dx, dz] of [[-2.8, -2.8], [2.8, -2.8], [-2.8, 2.8], [2.8, 2.8]] as const) tube(100 + dx, -30 + dz, 38, 41, 0.2, 0.2, col("#3a3f48"));
  // Past Gull Lane on the right the town stops: sand, the boardwalk, and the whole bay to look at.

  // ── the street's own things ─────────────────────────────────────────────
  post(-13.2, -6, 1);
  post(13.2, -46, -1);
  post(-13.2, -130, 1);
  post(13.2, -165, -1);
  C.wall([-14.9, 9.2, -5.9], [-12.7, 9.2, -5.9], 1.8, K.bush, { cell: 9, sway: [0.03, 0.03] });
  palm(14.6, -22, 30, [1.5, -2]);
  palm(14.6, -58, 27, [-1, 1.5]);
  palm(-14.6, -70.5, 33, [2, 1]);
  palm(14.6, -120, 29, [1, 2]);
  palm(-14.6, -150, 31, [-1, -2]);
  palm(14.6, -182, 27, [2, 0]);
  for (const x of [40, 62, 96, 124]) palm(x, -70, 24 + ((x * 7) % 9), [((x * 3) % 5) - 2, 1], false);
  for (let x = -150; x <= -20; x += 34) palm(x, -197 - ((x * 5) % 7), 24 + ((x * 11) % 8), [((x * 3) % 5) - 2, -1], false);
  slung([-24, 16.5, 12], [15, 11.2, 5], 2.2, 12);
  slung([-13.2, 13.2, -6], [15, 11.2, -3], 1.8, 10);
  slung([-24, 18, -30], [26, 16, -34], 3, 16);
  slung([-24, 18.5, -60], [26, 18, -62], 3, 16);
  slung([-24, 21, -46], [26, 20, -48], 2.6, 15, true);
  slung([-24, 15, -112], [28, 15.5, -108], 3, 14);
  // The tram on Gull Lane, its lamps on the rails. A piece of its own, so it can come, stand at the stop and go (`tramAt`).
  const tx = -5;
  const [street, streetF] = [T, F];
  T = new Twin(H);
  F = new Faces(H);
  F.wall([tx - 34, 1.2, -79], [tx, 1.2, -79], 9, L.tram, { cell: 6, glow: c3(2.4, 2.0, 1.4) });
  F.wall([tx, 1.2, -79], [tx, 1.2, -87], 9, L.tramFront, { cell: 6, glow: c3(3.2, 2.9, 2.2) });
  box(tx - 34, tx, 10.2, 10.8, -87, -79, col("#d9cdb8"));
  box(tx - 31, tx - 3, 0.3, 1.2, -86.5, -79.5, col("#23262c"));
  bar([tx - 14, 10.8, -83], [tx - 17, 16.9, -83], 0.07, col("#2b2f36"));
  const [tramT, tramF] = [T, F];
  T = street;
  F = streetF;
  bar([-700, 17, -83], [700, 17, -83], 0.04, col("#2b2f36"));
  const tramHalos: Parameters<typeof dots>[0] = [];
  const tramBeams: Parameters<typeof cones>[0] = [];
  if (night) {
    for (const z of [-80.5, -85.5]) tramHalos.push({ at: [tx + 0.2, 3.5, z], size: 4, kind: 0, c: c3(1.0, 0.95, 0.75) });
    tramBeams.push({ from: [tx + 0.3, 3.5, -83], to: [tx + 34, 0.3, -83], r0: 0.8, r1: 6, c: c3(0.7, 0.66, 0.5) });
  }

  // ── far off ──────────────────────────────────────────────────────────────
  // The boardwalk's rail, the pier, the hills across the bay, sails, gulls.
  for (let x = -200; x <= 220; x += 8) tube(x, -213, 0.5, 4, 0.14, 0.14, col("#f3e6cc"));
  bar([-200, 4, -213], [220, 4, -213], 0.12, col("#f3e6cc"));
  bar([-200, 2.3, -213], [220, 2.3, -213], 0.07, col("#f3e6cc"));
  const hill = (x: number, z: number, w: number, h: number, d: number, c: string) => T.add(new THREE.IcosahedronGeometry(1, 2), col(c), new THREE.Matrix4().compose(new THREE.Vector3(x, seaY(z) - 3, z), new THREE.Quaternion(), new THREE.Vector3(w, h, d)));
  hill(1500, -2900, 1500, 210, 400, "#2a4f4a");
  hill(700, -3300, 900, 150, 300, "#34605a");
  hill(-1900, -3100, 1400, 260, 400, "#2a4f4a");
  hill(-600, -3600, 700, 120, 300, "#3a625c");
  const boats: [number, number, number][] = [[-10, -640, 26], [70, -900, 22], [-90, -1300, 20], [240, -560, 28], [330, -1100, 20], [-240, -820, 22]];
  for (const [x, z, s] of boats) {
    if (!night) C.wall([x - s * 0.33, seaY(z), z], [x + s * 0.33, seaY(z), z], s, K.sail, { cell: 99, k: 1.2, sway: [0.05, 0.05] });
    else {
      box(x - s * 0.3, x + s * 0.3, seaY(z), seaY(z) + 2, z - 2, z + 2, col("#1a2030"));
      halos.push({ at: [x, seaY(z) + 9, z], size: 3, kind: 2, c: c3(1.0, 0.8, 0.5) });
    }
  }
  if (!night) {
    const birds: [number, number, number, number][] = [[22, 34, -150, 3], [34, 40, -190, 2.6], [8, 46, -260, 2.4], [60, 52, -330, 2.4], [-14, 38, -230, 2.2], [48, 30, -120, 3.2], [90, 44, -260, 2.6]];
    birds.forEach(([x, y, z, s], i) => C.wall([x - s, y, z], [x + s, y, z], s, K.gull[i % 2]!, { cell: 99, flat: c3(1.25, 1.1, 0.95), sway: [0.25, 0.25] }));
  } else for (let i = 0; i < 26; i++) halos.push({ at: [-1900 + rnd() * 3600, seaY(-2850) + 6 + rnd() * 70, -2700 - rnd() * 300], size: 9, kind: 2, c: c3(1.0, 0.75, 0.4) });
  if (night) {
    // The moon over the water, and stars that wink.
    ball(MOON[0] * 6000, MOON[1] * 6000, MOON[2] * 6000, 105, col("#ffffff"), { glow: c3(2.3, 2.4, 2.5) }, 2);
    halos.push({ at: [MOON[0] * 5900, MOON[1] * 5900, MOON[2] * 5900], size: 520, kind: 0, c: c3(0.14, 0.17, 0.24) });
    for (let i = 0; i < 140; i++) {
      const [a, e] = [rnd() * TAU, 0.12 + rnd() * 1.2];
      halos.push({ at: [Math.cos(a) * Math.cos(e) * 5200, Math.sin(e) * 5200, Math.sin(a) * Math.cos(e) * 5200], size: 14 + rnd() * 16, kind: 2, c: c3(0.9, 0.95, 1.1) });
    }
  }
  // Across the bay: the lighthouse, the next town, and whichever of the big things is being tried.
  const shore = farShore({ night, T, F, X, halos, beams, rnd, farBlock: L.farBlock, tower: L.tower, cloud: K.cloud, bar }, o.far ?? "a");
  // Downtown: the tower, and lower blocks round it and behind the cream one.
  const far = (x0: number, x1: number, z: number, h: number, k: number, deep = 40) => {
    F.wall([x0, 0, z], [x1, 0, z], h, sub(L.farBlock[k % 2]!, 0, 1, 0, 1), { cell: 40, glow: c3(2.4, 2.0, 1.4) });
    F.wall([x1, 0, z], [x1, 0, z - deep], h, L.farBlock[(k + 1) % 2]!, { cell: 40, glow: c3(2.4, 2.0, 1.4) });
  };
  far(-150, -96, -150, 52, 0);
  far(-128, -74, -236, 64, 1);
  far(-210, -160, -300, 78, 0);
  far(-260, -150, -640, 120, 1, 80);
  far(-420, -300, -720, 150, 0, 80);
  far(-190, -120, -820, 170, 1, 80);
  F.wall([-95, 0, -900], [-45, 0, -900], 262, L.tower, { cell: 60, glow: c3(2.6, 2.3, 1.7) });
  F.wall([-45, 0, -900], [-45, 0, -950], 262, L.tower, { cell: 60, glow: c3(2.6, 2.3, 1.7), tint: c3(1.15, 1.05, 0.95) });
  box(-88, -52, 262, 276, -944, -906, col("#9fb8c8"));
  tube(-70, -925, 276, 318, 1.6, 0.4, col("#c9cdd2"));
  ball(-70, 319, -925, 2.2, col("#c8423a"), { glow: c3(14, 1.5, 1.0) }, 0);
  if (night) halos.push({ at: [-70, 319, -925], size: 26, kind: 2, c: c3(1.0, 0.12, 0.08) });

  // ── the people ───────────────────────────────────────────────────────────
  const R = Math.PI / 2;
  // Half of them are on their way somewhere, caught in a step.
  const seen: [FigureLook["id"], number, number, number, number, FigurePose?][] = [
    ["grandpa", -19.5, -112, 0.05, 0.5, "walk"],
    night ? ["skater", -14.6, -38, 0.1, 0.5, "walk"] : ["skater", 20.5, -71, 0.12, 0.5, "walk"],
    night ? ["twin-a", -12.4, -75.4, R, 0.5] : ["twin-a", 6, -70, -R, 0, "walk"],
    night ? ["twin-b", -10.4, -76.6, R + 0.5, 0.5] : ["twin-b", 8.6, -70.8, -R, 0, "walk"],
    ["runner", 15, -104, Math.PI, 0.5, "walk"],
    // (Nobody stands in the line of sight behind your head: two there read as one body in another.)
    ["student", -2.5, -75, R, 0, "walk"],
    ["fisher", 9, -206, R, 0.5, "walk"],
    ["hooper", 14.2, -44, R, 0.5],
    night ? ["painter", -19, -120, Math.PI - 0.1, 0.5, "carry"] : ["painter", -13.4, -36, Math.PI - 0.1, 0.5, "carry"],
    ["busker", -15, -60.7, 0.2, 0.5],
    night ? ["teen", 15.4, -45, R, 0.5] : ["teen", -15.2, -52, 0.1, 0.5, "walk"],
    night ? ["shopkeeper", -19, -106, 0.2, 0.5] : ["shopkeeper", -22, -46, Math.PI, 0.5, "carry"],
  ];
  const cast: (Person & { lamp: number })[] = [];
  const nearest = (x: number, z: number) => lamps.reduce((best, l, i) => (Math.hypot(l.at[0] - x, l.at[2] - z) < Math.hypot(lamps[best]!.at[0] - x, lamps[best]!.at[2] - z) ? i : best), 0);
  const stand = (x: number, y: number, z: number, turn: number, shirt: string, legs: string, pose: 0 | 1 | 2, size: number, more: Partial<Person> = {}) => {
    cast.push({ x, y, z, turn, shirt: col(shirt), legs: col(legs), k: 0.35, pose, size, lamp: nearest(x, z), ...more });
    if (pose !== 1) casters.push({ pole: [x, z], h: 5.6 * size, r: 0.75 });
  };
  const spots: Spot[] = [];
  for (const [id, x, z, turn, y, pose] of seen) {
    const f = FIGURES.find((q) => q.id === id)!;
    spots.push({ look: f, x, y, z, turn, ...(pose ? { pose } : {}) });
    // (Live, those who walk throw no long shadow: it is painted into the ground once and would stay behind.)
    const goes = !!o.live && (pose === "walk" || pose === "carry");
    if (!goes && (pose || !f.pose.startsWith("sit"))) casters.push({ pole: [x, z], h: 5.6 * f.size, r: 0.75 });
  }
  // More of the street: a friend who talks with his hands, somebody out with the dog, people on the far corner.
  stand(-18, 0.5, -106, 1.2, "#e8735a", "#3a3a4a", 0, 0.95);
  stand(-16, 0.5, -104.5, -1.8, "#f3e6cc", "#27324f", 0, 1.0);
  stand(15, 0.5, -98, -0.6, "#1f8f95", "#d8c39a", 0, 0.96);
  stand(17.5, 0.5, -99, 2.6, "#f0b84a", "#3c4466", 0, 0.9);
  stand(-5, 0.5, -196, 0.4, "#f4f4f0", "#4a6f9e", 0, 0.96);
  // The game: six on the court, two waiting on the bench.
  const game: Person[] = [];
  const TEAMS = [col("#f08a2c"), col("#f4f4f0")];
  [[19, -57.5, 0.3, 0], [21.6, -56, -0.5, 1], [16.4, -52, 0.9, 1], [23, -49.5, -0.9, 0], [18.6, -47, 0.1, 1], [22.6, -59, -1.2, 0]].forEach(([x, z, turn, team], i) => {
    game.push({ x: x!, y: 0.5, z: z!, turn: Math.PI + turn!, shirt: TEAMS[team!]!, legs: col(team ? "#27324f" : "#20242c"), k: 0.7 + (i % 3) * 0.15, pose: 0, size: 1.04 + (i % 3) * 0.04 });
    casters.push({ pole: [x!, z!], h: 6, r: 0.8 });
  });
  stand(28.2, 0.5, -38, R, "#f08a2c", "#20242c", 1, 1.0);
  const lit = (i: number): PeopleLight => {
    const l = lamps[i]!;
    return night
      ? { key: new THREE.Vector4(l.at[0], l.at[1], l.at[2], 1), keyC: l.c.clone().multiplyScalar(1.3), reach: l.r * 1.15, shade: c3(0.05, 0.065, 0.12), rim: c3(0.1, 0.13, 0.22), haze: NIGHT.haze, thick: FAR.thick, fade: [1.5, 2.5], mid: [0, 0, FAR.clear] }
      : { key: new THREE.Vector4(SUN[0], SUN[1], SUN[2], 0), keyC: c3(2.0, 1.5, 0.98), reach: 1, shade: c3(0.44, 0.48, 0.62), rim: c3(0.7, 0.45, 0.2), haze: DAY.haze, thick: FAR.thick, fade: [1.5, 2.5], mid: [0, 0, FAR.clear] };
  };
  // The sixteen: by day one sun for all of them, by night each in the light of the lamp nearest to them.
  const sets = new Map<number, Spot[]>();
  for (const sp of spots) {
    const i = night ? nearest(sp.x, sp.z) : 0;
    (sets.get(i) ?? sets.set(i, []).get(i)!).push(sp);
  }
  /** Those who walk when the corner is live: out along the way they face and back, the step from how far they have come. */
  const goers: { figs: CityFigures; i: number; spot: number; x: number; z: number; turn: number; far: number; pace: number; stride: number; off: number }[] = [];
  for (const [i, list] of sets) {
    const figs = new CityFigures(list, lit(i), keep, night, !!o.live);
    group.add(figs.group);
    if (o.live)
      list.forEach((sp, k) => {
        if (sp.pose !== "walk" && sp.pose !== "carry") return;
        const [fx, fz] = [Math.sin(sp.turn), Math.cos(sp.turn)];
        // On the road they cross to the other kerb; on a pavement they go 24 ft along it.
        const far = (sp.y ?? 0) === 0 && Math.abs(fx) > 0.7 ? Math.max(6, (fx > 0 ? 9.5 - sp.x : sp.x + 9.5) / Math.abs(fx)) : 24;
        const stride = strideOf(sp.look);
        goers.push({ figs, i: k, spot: spots.indexOf(sp), x: sp.x, z: sp.z, turn: sp.turn, far, pace: stride * (sp.look.size < 0.8 ? 1.2 : 0.95), stride, off: rnd() * far });
      });
  }
  let under: THREE.BufferAttribute | null = null;
  const crowds: People[] = [];
  // By day one sun lights everybody; by night each stands in the light of the lamp nearest to them.
  const byLamp = new Map<number, Person[]>();
  for (const p of cast) (byLamp.get(night ? p.lamp : 0) ?? byLamp.set(night ? p.lamp : 0, []).get(night ? p.lamp : 0)!).push(p);
  let seed = 11;
  for (const [i, list] of byLamp) crowds.push(new People(list, lit(i), keep, seed++));
  const players = new People(game, lit(5), keep, 31, false, true);
  for (const p of [...crowds, players]) group.add(p.group);

  // A soft dark spot under everybody, so nobody floats (one draw for all of them).
  {
    const feet: [number, number, number, number][] = [...spots.map((q) => [q.x, q.y ?? 0, q.z, 1.7 * q.look.size] as [number, number, number, number]), ...cast.map((q) => [q.x, q.y, q.z, 1.7 * q.size] as [number, number, number, number]), ...game.map((q) => [q.x, q.y, q.z, 1.9] as [number, number, number, number])];
    const [pos, uv, ix]: [number[], number[], number[]] = [[], [], []];
    feet.forEach(([x, y, z, r], i) => {
      pos.push(x - r, y + 0.05, z + r, x + r, y + 0.05, z + r, x + r, y + 0.05, z - r, x - r, y + 0.05, z - r);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    under = g.getAttribute("position") as THREE.BufferAttribute;
    const dark = new THREE.Mesh(g, keep(new THREE.MeshBasicMaterial({ map: softDot(keep), color: night ? 0x000000 : 0x060a18, transparent: true, opacity: night ? 0.6 : 0.42, depthWrite: false })));
    dark.renderOrder = -1;
    dark.frustumCulled = false;
    group.add(dark);
  }

  // ── together ─────────────────────────────────────────────────────────────
  const walks: Slab[] = [
    { x0: -24, x1: -12, z0: -74, z1: 44 },
    { x0: -64, x1: -24, z0: -74, z1: -66 },
    { x0: -24, x1: -12, z0: -190, z1: -92 },
    { x0: -64, x1: -24, z0: -100, z1: -92 },
    { x0: 12, x1: 26, z0: -74, z1: 44 },
    { x0: 26, x1: 84, z0: -74, z1: -66 },
    { x0: 26, x1: 84, z0: -10, z1: 44 },
    { x0: 12, x1: 28, z0: -190, z1: -92 },
    { x0: 28, x1: 64, z0: -104, z1: -92 },
  ];
  const groundLight = { n: u.n, sunC: DAY.sunC, dayAmb: DAY.shade.clone().add(DAY.top), nightAmb: NIGHT.shade.clone().add(NIGHT.top), moon, moonC: NIGHT.moonC, hazeDay: DAY.haze, hazeNight: NIGHT.haze, ...FAR };
  group.add(
    ground(
      {
        walks,
        court: { x0: cx0, x1: cx1 + 4, z0: cz0, z1: cz1 },
        plaza: { x0: 26, x1: 64, z0: -10, z1: 30 },
        boards: { x0: -700, x1: 700, z0: -214, z1: -190 },
        sand: { x0: 28, x1: 64, z0: -190, z1: -104 },
        pits,
        casters,
        lamps,
        spills: [
          { at: [-20, 12], rx: 9, rz: 9, c: c3(1.33, 0.98, 0.56) },
          { at: [-20, -8], rx: 9, rz: 9, c: c3(1.33, 0.98, 0.56) },
          { at: [-20, 2], rx: 7, rz: 6, c: c3(1.19, 0.91, 0.56) },
          { at: [-20, -52], rx: 8, rz: 9, c: c3(0.91, 0.98, 1.05) },
          { at: [-20, -30], rx: 6, rz: 5, c: c3(1.05, 0.77, 0.49) },
          { at: [-19, -116], rx: 9, rz: 16, c: c3(1.19, 0.84, 0.49) },
          { at: [13, 2], rx: 8, rz: 9, c: c3(1.40, 0.91, 0.42) },
          { at: [20, 10], rx: 9, rz: 7, c: c3(1.40, 0.91, 0.42) },
          { at: [10, -83], rx: 18, rz: 5, c: c3(1.05, 0.98, 0.77) },
          { at: [24, -128], rx: 8, rz: 14, c: c3(1.12, 0.91, 0.56) },
        ],
        sun: H.sun,
      },
      groundLight,
      keep,
      o.aniso,
    ),
  );
  group.add(sea({ n: u.n, t: u.t, sun: H.sun, sunC: c3(5, 3.4, 1.9), moon, moonC: c3(0.75, 0.85, 1.05), dayNear: c3(0.1, 0.36, 0.4), dayFar: c3(0.95, 0.74, 0.56), nightNear: c3(0.012, 0.03, 0.06), nightFar: c3(0.03, 0.05, 0.1) }, keep));
  group.add(
    sky(
      night
        ? { low: c3(0.05, 0.075, 0.15), mid: c3(0.02, 0.035, 0.09), high: c3(0.006, 0.012, 0.04), orb: MOON, orbC: c3(0.4, 0.45, 0.58), orbSize: 0.0009, stars: 0, band: 0.2 }
        : { low: c3(1.15, 0.86, 0.62), mid: c3(0.46, 0.64, 0.98), high: c3(0.11, 0.3, 0.84), orb: SUN, orbC: c3(3.2, 2.1, 1.1), orbSize: 0.0011, stars: 0, band: 0.13 },
      keep,
    ),
  );
  const [wallTex, cutTex] = [sheet.solid(keep, o.aniso), holes.cut(keep, o.aniso)];
  group.add(T.mesh(keep, u.n), F.mesh(wallTex, "solid", keep, u), C.mesh(cutTex, "cut", keep, u), X.mesh(cutTex, "blend", keep, u));
  // Smoke off the grill by day and night; the lamps' glow and the light in the air after dark.
  const smoke: Parameters<typeof dots>[0] = [];
  for (let i = 0; i < 16; i++) smoke.push({ at: [23.5, 14, -2.5], size: 3.2, kind: 1, c: night ? c3(0.3, 0.24, 0.2) : c3(1.5, 1.3, 1.1), rise: 20 });
  for (let i = 0; i < 6; i++) smoke.push({ at: [22.5, 5.2, -1.5], size: 1.4, kind: 1, c: night ? c3(0.5, 0.36, 0.22) : c3(1.3, 1.2, 1.1), rise: 4 });
  group.add(dots(smoke, keep, u.t, false));
  // The tram: its body, its lamps, and the dark it throws on the road (long toward us by day, under it at night).
  const tram = new THREE.Group();
  tram.add(tramT.mesh(keep, u.n), tramF.mesh(wallTex, "solid", keep, u));
  if (tramHalos.length) tram.add(dots(tramHalos, keep, u.t));
  if (tramBeams.length && !o.lite) tram.add(cones(tramBeams, keep, u.t, 0.2));
  {
    const sun = new THREE.Vector3(...SUN).normalize();
    const reach = night ? 0 : 10.8 / Math.tan(Math.asin(sun.y));
    const [dx, dz] = night ? [0, 0] : [(-sun.x / Math.hypot(sun.x, sun.z)) * reach, (-sun.z / Math.hypot(sun.x, sun.z)) * reach];
    // (A soft sheet from the tram's foot to where its roof's shadow ends, a little wider than the tram.)
    const [x0, x1, z0, z1] = [tx - 37, tx + 3, night ? -89 : -85, night ? -77 : -79];
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([x0, 0.08, z0, x1, 0.08, z0, x1 + dx, 0.08, z1 + dz, x0 + dx, 0.08, z1 + dz], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    const dark = new THREE.Mesh(keep(g), keep(new THREE.MeshBasicMaterial({ map: softDot(keep), color: night ? 0x000000 : 0x060a18, transparent: true, opacity: night ? 0.6 : 0.62, depthWrite: false, side: THREE.DoubleSide })));
    dark.renderOrder = -1;
    tram.add(dark);
  }
  group.add(tram);
  /** Where the tram is at a moment (feet along the lane from its stop), or null while it is away: 50 seconds a round, 8 of them standing. */
  const tramAt = (t: number): number | null => {
    const p = ((t % 50) + 50) % 50;
    if (p < 22) return null;
    if (p < 34) return -210 * ((34 - p) / 12) ** 2;
    if (p < 42) return 0;
    return 170 * ((p - 42) / 8) ** 2;
  };
  if (halos.length) group.add(dots(halos, keep, u.t));
  // The lighthouse's lamp goes round: two long beams, one behind the other.
  const sweep = new THREE.Group();
  sweep.position.set(...shore.lamp);
  if (night && !o.lite) {
    sweep.add(cones([{ from: [0, 0, 0], to: [900, -6, 0], r0: 3, r1: 70, c: c3(0.5, 0.42, 0.24) }, { from: [0, 0, 0], to: [-900, -6, 0], r0: 3, r1: 70, c: c3(0.5, 0.42, 0.24) }], keep, u.t, 0.2));
    group.add(sweep);
  }
  if (beams.length && !o.lite) group.add(cones(beams, keep, u.t, 0.2));

  // Light for the full players: the low sun and the sky, or the nearest lamp and the night.
  const key = new THREE.DirectionalLight(night ? "#ffc58a" : "#ffe2b4", night ? 2.4 : 3.3);
  key.position.set(...(night ? ([-9, 12, -24] as V3) : ([SUN[0] * 40, SUN[1] * 40, SUN[2] * 40] as V3)));
  const fill = new THREE.HemisphereLight(night ? "#5f7fc0" : "#cfe0ff", night ? "#3a2a30" : "#b08a6a", night ? 0.75 : 1.25);
  const back = new THREE.DirectionalLight(night ? "#7fa0e0" : "#ffd6a0", night ? 0.9 : 0.8);
  back.position.set(8, 6, 12);
  const YOU: [[number, number, number, number], [number, number, number, number]] = [[-2.6, 0, 17, Math.PI - 0.5], [3, 0, 19, Math.PI + 0.2]];
  const JUNIE: [[number, number, number, number], [number, number, number, number]] = [[-7.4, 0, 11.5, 0.72], [-1.6, 0, 13, 0.6]];
  return {
    group,
    lights: [key, fill, back],
    tick(t) {
      u.t.value = t;
      for (const w of goers) {
        const d = w.off + w.pace * t;
        const m = d % (2 * w.far);
        const [along, back] = m < w.far ? [m, false] : [2 * w.far - m, true];
        const [x, z] = [w.x + Math.sin(w.turn) * along, w.z + Math.cos(w.turn) * along];
        // (They slow into the turn and out of it over about a third of a second.)
        const how = Math.min(1, Math.min(along, w.far - along) / (0.3 * w.pace));
        w.figs.walker(w.i, x, z, w.turn + (back ? Math.PI : 0), d / w.stride, how);
        if (under) {
          const r = 1.7 * spots[w.spot]!.look.size;
          const y = (spots[w.spot]!.y ?? 0) + 0.05;
          under.setXYZ(w.spot * 4, x - r, y, z + r);
          under.setXYZ(w.spot * 4 + 1, x + r, y, z + r);
          under.setXYZ(w.spot * 4 + 2, x + r, y, z - r);
          under.setXYZ(w.spot * 4 + 3, x - r, y, z - r);
          under.needsUpdate = true;
        }
      }
      sweep.rotation.y = t * 0.5;
      const dx = tramAt(t);
      tram.visible = dx !== null;
      tram.position.x = dx ?? 0;
      for (const p of crowds) p.tick(t, 0.05, 0);
      players.tick(t, 0.78, 0);
    },
    spots: {
      // (Held upright the phone sees a narrower street: you and Junie stand nearer its middle.)
      you: YOU[o.upright ? 1 : 0],
      "city-lou": [16.4, 0.5, 2, -R],
      "city-dee": [12.1, 0.5, 2, R],
      "city-amos": [28.2, 0.5, -41.5, R],
      "city-junie": JUNIE[o.upright ? 1 : 0],
      // (After dark the store is shut and quiet: Renata and Moe stand in the queue at Lou's, Dad comes home the other way.)
      "city-dad": night ? [4.5, 0, -44, -0.9] : [-6.5, 0, -36, 0.9],
      "city-renata": night ? [9.3, 0, 2.4, -R] : [-18.4, 0.5, -4.6, R],
      "city-moe": night ? [6.5, 0, 2.2, R] : [-15.6, 0.5, -4.4, -R + 0.5],
      "city-pell": night ? [-8.5, 0, -30, 0.12] : [9.4, 0, -22, 0.12],
    },
    both: { you: YOU, "city-junie": JUNIE },
    looks: night ? { "city-dad": 45 } : { "city-dad": -47, "city-pell": -36, "city-moe": 75 },
    counts: { people: cast.length + game.length + spots.length, wallsUsed: sheet.used, cutsUsed: holes.used },
  };
}

/** The dark a full player throws on the ground: long and away from the sun by day, round under a lamp at night. */
export function shadowOf(x: number, z: number, night: boolean, keep: Keep, y = 0): THREE.Mesh {
  const s = new THREE.Vector3(...SUN).normalize();
  const [len, wide] = night ? [3.4, 3.4] : [6.2 / Math.tan(Math.asin(s.y)), 2.6];
  const g = keep(new THREE.PlaneGeometry(wide, len).rotateX(-Math.PI / 2).translate(0, 0, night ? 0 : -len / 2 + 0.8));
  const m = keep(new THREE.MeshBasicMaterial({ map: softDot(keep), color: night ? 0x000000 : 0x050814, transparent: true, opacity: night ? 0.55 : 0.5, depthWrite: false }));
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y + 0.06, z);
  // (The sheet runs toward -z; turned so that is the way the shadow falls.)
  if (!night) mesh.rotation.y = Math.atan2(s.x, s.z);
  mesh.renderOrder = -1;
  return mesh;
}
