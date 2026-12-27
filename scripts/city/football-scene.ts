/**
 * City · the football part, first piece (NEXT.md 8 and 19; the page: City planner's part-football.md). You come from the Square through two goal
 * posts and look down Field Street: on the left the lot outside the Lot, six cars with their backs open round a grill, smoke over the road, a
 * ball going over the roofs; on the right the long wall and then the Lot itself, football on tarmac behind its fence under six tall lamps.
 * Basketball's part is tight and loud: this one is wide and open, room to run. Built once, lit twice. Feet; you look toward -z.
 */
import * as THREE from "three";
import { at, chunk, col, roll, sky, softDot, TAU, type Keep, type Lamp, type PeopleLight } from "@/components/park/courts/kit";
import { Atlas, Faces, Hours, type UV, type V3 } from "./corner-kit";
import { ground } from "./corner-ground";
import { walls } from "./corner-paint";
import { CityFigures, strideOf, type Spot } from "./figures";
import { CAR, CARS, CARS_AT, FIELD_ST, GATE, GRILL, LAMPS_AT, LOT_AT, PALMS_AT, RING } from "./football-map";
import { FIELD_AREA, fieldGround, fieldSigns } from "./football-paint";
import { FIGURES, type FigurePose } from "./people";
import { c3, mid, streetKit, sub } from "./street-kit";

/** Afternoon: the sun stands low over the end of the street, a little to the right. */
export const F_SUN: V3 = [0.42, 0.36, -0.83];
export const F_MOON: V3 = [-0.22, 0.2, -0.95];
export interface Part {
  group: THREE.Group;
  lights: THREE.Object3D[];
  tick(t: number): void;
  /** Where you start: x, y, z, which way you face. */
  you: [number, number, number, number];
  /** Who stands about, and where those who walk are at a moment (x, z). */
  stood: [number, number][];
  walkers(t: number): [number, number][];
  counts: Record<string, number>;
}

export function fieldStreet(o: { night: boolean; keep: Keep; aniso: number; lite?: boolean }): Part {
  const { night, keep } = o;
  const group = new THREE.Group();
  const u = { n: { value: night ? 1 : 0 }, t: { value: 0 } };
  const rnd = roll(1310);

  // ── the light ──
  const WARM = c3(2.6, 1.7, 0.85);
  const COOL = c3(1.7, 1.9, 2.2);
  const F = LOT_AT.field;
  /** The Lot's six lamps, 46 feet up. */
  const POLES: [number, number][] = [F.z1 - 6, (F.z0 + F.z1) / 2, F.z0 + 6].flatMap((z) => [[F.x0 - 5, z], [F.x1 + 5, z]] as [number, number][]);
  const lamps: Lamp[] = [
    ...LAMPS_AT.map(([x, z, side]) => ({ at: [x + side * 2, 12.4, z] as V3, c: WARM.clone().multiplyScalar(1.15), r: 15 })),
    ...POLES.map(([x, z]) => ({ at: [x + (x < 60 ? 6 : -6), 44, z] as V3, c: COOL.clone().multiplyScalar(1.5), r: 44 })),
    { at: [GRILL.x, 5, GRILL.z], c: c3(2.4, 1.1, 0.4), r: 11 },
    { at: [-60, 12, -62], c: c3(1.6, 1.05, 0.5), r: 16 },
    { at: [-36, 12, -70], c: c3(1.6, 1.05, 0.5), r: 16 },
    { at: [0, 13, 2], c: c3(1.5, 1.1, 0.6), r: 13 },
    { at: [RING.x, 12, RING.z], c: c3(2.2, 1.6, 0.8), r: 12 },
  ];
  const DAY = { sunC: c3(2.7, 2.0, 1.25), shade: c3(0.22, 0.28, 0.44), top: c3(0.17, 0.22, 0.35), haze: c3(1.02, 0.9, 0.78) };
  const NIGHT = { moonC: c3(0.1, 0.13, 0.2), shade: c3(0.03, 0.04, 0.08), top: c3(0.02, 0.03, 0.06), haze: c3(0.035, 0.05, 0.1) };
  const FAR = { thick: 0.0004, clear: 220 };
  const H = new Hours({ sun: F_SUN, sunC: DAY.sunC, dayShade: DAY.shade, dayTop: DAY.top, dayHaze: DAY.haze, moon: F_MOON, moonC: NIGHT.moonC, nightShade: NIGHT.shade, nightTop: NIGHT.top, nightHaze: NIGHT.haze, lamps, ...FAR });
  const S = streetKit(H, night, rnd);
  const { box, slab, tube, bar, ball, block } = S;
  const sheet = new Atlas(2048, 2048);
  const L = walls(sheet);
  const signs = new Atlas(2048, 1024);
  const W = fieldSigns(signs);
  const G = new Faces(H);

  // ── the gate: two uprights and the bar across, the street's name under it ──
  const YELLOW = col("#f2b832");
  for (const s of [-1, 1]) {
    const x = s * GATE.x;
    tube(x, GATE.z, 0.5, 7, 0.95, 0.95, col("#27324f"), {}, 12);
    for (const y of [2.2, 5.2]) tube(x, GATE.z, y, y + 0.4, 1.0, 1.0, col("#f3e6cc"), {}, 12);
    tube(x, GATE.z, 7, GATE.high, 0.42, 0.34, YELLOW, { glow: c3(1.5, 1.0, 0.28) }, 10);
    S.casters.push({ pole: [x, GATE.z], h: GATE.high, r: 0.6 });
    // A ribbon on top, as on a real one: it shows the wind.
    S.C.quad([x, GATE.high - 1.2, 0], [x + 3.4, GATE.high - 1.1, 0], [x + 3.4, GATE.high - 0.3, 0], [x, GATE.high - 0.2, 0], S.K.pennant, { tint: col("#e8735a"), cell: 9, sway: [0, 0.5], k: 1.3 });
  }
  bar([-GATE.x, GATE.bar, 0], [GATE.x, GATE.bar, 0], 0.4, YELLOW, 0.4, { glow: c3(1.5, 1.0, 0.28) });
  for (const x of [-7.6, 7.6]) bar([x, GATE.bar, 0], [x, GATE.bar + 1.2, 0], 0.07, col("#2b2f36"));
  G.wall([-9.4, GATE.bar + 0.9, 0.12], [9.4, GATE.bar + 0.9, 0.12], 3.57, W.gate, { cell: 3, glow: c3(1.7, 1.35, 0.8) });
  G.wall([9.4, GATE.bar + 0.9, -0.12], [-9.4, GATE.bar + 0.9, -0.12], 3.57, W.gate, { cell: 3, glow: c3(1.7, 1.35, 0.8) });
  // The kid's tee by the left post: there by night too.
  tube(-6.5, 12, 0, 0.35, 0.5, 0.3, col("#e8735a"), {}, 8);

  // ── the left: houses, then the cars' lot, then houses ──
  const flats = (a: V3, b: V3, y: number, floors: number, tall: number, n: number, looks: UV[], warm: number) => {
    for (let f = 0; f < floors; f++)
      for (let i = 0; i < n; i++) {
        const [p, q] = [mid(a, b, i / n), mid(a, b, (i + 1) / n)];
        const [lit, k] = [rnd() < warm, 0.7 + rnd() * 0.8];
        S.F.wall([p[0], y + f * tall, p[2]], [q[0], y + f * tall, q[2]], tall, looks[Math.floor(rnd() * looks.length)]!, { cell: 5, glow: lit ? c3(3.4 * k, 2.6 * k, 1.7 * k) : c3(0, 0, 0) });
      }
  };
  const roofline = (x: number, y: number, z0: number, z1: number, c: string) => box(x - 0.2, x + 1.1, y, y + 1.0, z1, z0, col(c));
  /** A house along the left pavement: a plain ground floor with a door in it, floors of flats, a cornice; its side seen from the gap. */
  const house = (z0: number, z1: number, floors: number, look: "brick" | "cream" | "coral", side?: number) => {
    const [bays, plain, trim] = look === "brick" ? [L.brickBay, L.brickPlain, "#e6dccb"] : look === "cream" ? [L.creamBay, L.white, "#c9b68e"] : [L.coralBay, L.coralPlain, "#f3e6cc"];
    const n = Math.max(1, Math.round((z0 - z1) / 11.6)), top = 12.5 + floors * 10.5;
    const low = Math.max(1, Math.round((z0 - z1) / 13));
    for (let i = 0; i < low; i++) {
      const [p, q] = [z0 + ((z1 - z0) * i) / low, z0 + ((z1 - z0) * (i + 1)) / low];
      S.F.wall([-24, 0.5, p], [-24, 0.5, q], 12, plain, { cell: 4, ...(look === "cream" ? { tint: col("#e6d6b4") } : {}) });
    }
    flats([-24, 0, z0], [-24, 0, z1], 12.5, floors, 10.5, n, bays, 0.55);
    if (side !== undefined) {
      const [a, b]: [V3, V3] = side === z1 ? [[-24, 0, side], [-60, 0, side]] : [[-60, 0, side], [-24, 0, side]];
      S.F.wall([a[0], 0.5, a[2]], [b[0], 0.5, b[2]], 12, plain, { cell: 6 });
      flats(a, b, 12.5, floors, 10.5, 3, bays, 0.4);
    }
    roofline(-24.4, top, z0, z1, trim);
    box(-24.2, -23.5, 12.1, 12.7, z1, z0, col(trim));
    block({ x0: -60, x1: -24, y0: 0, y1: top, z0: z1, z1: z0 });
    // A door with two steps, a lamp over it.
    const dz = (z0 + z1) / 2;
    S.F.wall([-23.9, 1.5, dz + 2.1], [-23.9, 1.5, dz - 2.1], 8.6, L.door, { cell: 3, glow: c3(1.6, 1.2, 0.7) });
    slab(-24, -21.6, 0.5, 1.5, dz - 2.6, dz + 2.6, col("#d6cbb6"));
    slab(-24, -20.8, 0.5, 1.0, dz - 3, dz + 3, col("#d6cbb6"));
    ball(-23.2, 11, dz, 0.3, c3(0.9, 0.86, 0.74), { glow: c3(6, 4, 1.8) }, 0);
    if (night) S.halos.push({ at: [-23, 11, dz], size: 3.4, kind: 0, c: c3(0.9, 0.55, 0.22) });
  };
  house(96, 60, 1, "brick");
  house(60, 24, 2, "coral");
  house(24, -4, 1, "cream");
  house(-4, CARS_AT.z1, 2, "brick", CARS_AT.z1);
  house(CARS_AT.z0, -132, 1, "coral", CARS_AT.z0);
  house(-132, -164, 2, "cream");
  house(-164, -230, 1, "brick");
  // Behind the cars: a low wall, trees over it, the backs of far houses.
  S.F.wall([CARS_AT.x0 - 2, 0, CARS_AT.z0], [CARS_AT.x0 - 2, 0, CARS_AT.z1], 7, L.brickPlain, { cell: 5 });
  block({ x0: CARS_AT.x0 - 4, x1: CARS_AT.x0 - 2, y0: 0, y1: 7, z0: CARS_AT.z0, z1: CARS_AT.z1 });
  for (let i = 0; i < 9; i++) {
    const [z, y, s] = [CARS_AT.z1 - 4 - i * 7.6, 5.5 + rnd() * 2, 5 + rnd() * 3];
    S.C.wall([CARS_AT.x0 - 4 - rnd() * 3, y, z - s], [CARS_AT.x0 - 4 - rnd() * 3, y, z + s], s * 1.35, S.K.bush, { cell: 9, tint: c3(0.75 + rnd() * 0.3, 0.9, 0.7), sway: [0.05, 0.05] });
  }

  // ── the cars, backs open to the middle ──
  const glass = col("#2a3a4c");
  for (const [i, c] of CARS.entries()) {
    const P = S.put(c.x, 0.5, c.z, c.turn);
    const paint = col(c.color), dark = paint.clone().multiplyScalar(0.72);
    const [w, l] = [CAR.wide, CAR.long];
    P(chunk(w, 1.9, l, 0.35), paint, 0, 2.05, 0);
    P(chunk(w - 0.3, 0.8, l - 0.5, 0.2), dark, 0, 1.2, 0);
    // (An estate car: the cabin runs to the back, where the lid stands up.)
    P(chunk(w - 0.9, 1.75, l * 0.62, 0.4), glass, 0, 3.75, -l * 0.15);
    P(chunk(w - 1.1, 0.24, l * 0.56, 0.1), paint, 0, 4.68, -l * 0.16);
    P(new THREE.BoxGeometry(w - 1, 0.18, 4.4), paint, 0, 6.05, -l * 0.5 - 1.1, {}, 0.42);
    for (const s of [-1, 1]) {
      P(new THREE.CylinderGeometry(0.06, 0.06, 2.3, 5), col("#2b2f36"), s * (w / 2 - 0.8), 5.0, -l * 0.5 + 0.3, {}, -0.5);
      for (const z of [l * 0.31, -l * 0.31]) {
        P(new THREE.CylinderGeometry(1.08, 1.08, 0.8, 14).rotateZ(Math.PI / 2), col("#1d1f26"), s * (w / 2 - 0.25), 1.08, z);
        P(new THREE.CylinderGeometry(0.52, 0.52, 0.84, 10).rotateZ(Math.PI / 2), col("#c9cdd2"), s * (w / 2 - 0.25), 1.08, z);
      }
      P(new THREE.BoxGeometry(1.1, 0.55, 0.12), c3(0.95, 0.92, 0.82), s * (w / 2 - 1.1), 2.35, l / 2 + 0.02, { glow: c3(0.4, 0.38, 0.3) });
      P(new THREE.BoxGeometry(0.7, 0.7, 0.12), col("#b8322a"), s * (w / 2 - 0.6), 2.4, -l / 2 - 0.02, { glow: c3(1.4, 0.16, 0.08) });
    }
    // In the open back: a floor lit from inside, a cooler, a folded blanket.
    P(new THREE.BoxGeometry(w - 1.3, 0.14, 4), col("#8a6a45"), 0, 2.98, -l * 0.5 + 1.6, { glow: c3(1.4, 0.95, 0.5) });
    P(chunk(2.2, 1.2, 1.5, 0.12), col(["#1f8f95", "#e8735a", "#f0b84a"][i % 3]!), -1.2, 3.6, -l * 0.5 + 0.9, { glow: c3(0.7, 0.5, 0.35) });
    P(chunk(2.2, 1.24, 0.34, 0.08), col("#f3e6cc"), -1.2, 4.3, -l * 0.5 + 0.9);
    P(chunk(1.7, 0.5, 1.3, 0.12), col("#e9dcc0"), 1.4, 3.3, -l * 0.5 + 0.9, { glow: c3(0.6, 0.45, 0.3) });
    const [bx, bz] = [c.x - Math.sin(c.turn) * (l / 2 + 0.6), c.z - Math.cos(c.turn) * (l / 2 + 0.6)];
    if (night) S.halos.push({ at: [bx, 4.6, bz], size: 5, kind: 0, c: c3(0.75, 0.45, 0.18) });
    const across = Math.abs(Math.sin(c.turn)) > 0.5;
    block({ x0: c.x - (across ? l : w) / 2, x1: c.x + (across ? l : w) / 2, y0: 0.5, y1: 5.1, z0: c.z - (across ? w : l) / 2, z1: c.z + (across ? w : l) / 2 });
  }
  // The grill: half a barrel on legs, the lid up, coals; and its smoke across the street.
  {
    const [x, z] = [GRILL.x, GRILL.z], iron = col("#23262e");
    for (const [dx, dz] of [[-1.9, -0.8], [1.9, -0.8], [-1.9, 0.8], [1.9, 0.8]] as const) bar([x + dx, 0.5, z + dz], [x + dx * 0.8, 3.2, z + dz * 0.7], 0.1, iron);
    S.T.add(new THREE.CylinderGeometry(1.2, 1.2, 4.6, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2), iron, at(x, 3.9, z));
    slab(x - 2.2, x + 2.2, 3.86, 3.95, z - 1.1, z + 1.1, col("#4a2a20"), { glow: c3(3.2, 0.9, 0.2), dayGlow: c3(0.6, 0.2, 0.08) });
    for (let i = 0; i < 7; i++) slab(x - 1.8 + i * 0.6, x - 1.5 + i * 0.6, 4.0, 4.2, z - 0.7 + (i % 3) * 0.4, z - 0.3 + (i % 3) * 0.4, col("#7a3f22"));
    S.T.add(new THREE.CylinderGeometry(1.2, 1.2, 4.6, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2), iron, new THREE.Matrix4().multiplyMatrices(at(x, 5.1, z - 1.3), new THREE.Matrix4().makeRotationX(1.9)));
    for (let i = 0; i < 16; i++) S.halos.push({ at: [x - 1.6 + rnd() * 3.2, 4.4, z - 0.6 + rnd() * 1.2], size: 3.4 + rnd() * 2, kind: 1, rise: 15 + rnd() * 8, c: night ? c3(0.09, 0.075, 0.07) : c3(0.2, 0.19, 0.19) });
    if (night) S.halos.push({ at: [x, 4.3, z], size: 7, kind: 0, c: c3(1.1, 0.42, 0.12) });
    // A table with bread, cups and a bowl; chairs; the radio on the ground; the man who never leaves his chair.
    slab(-42, -39.4, 3.1, 3.3, -72, -64, col("#d8c39a"));
    for (const [tx, tz] of [[-41.8, -71.8], [-39.6, -71.8], [-41.8, -64.2], [-39.6, -64.2]] as const) bar([tx, 0.5, tz], [tx, 3.1, tz], 0.09, iron);
    for (let i = 0; i < 6; i++) tube(-41.4 + rnd() * 1.6, -71 + i * 1.1, 3.3, 3.75, 0.16, 0.2, col(["#c8423a", "#f3e6cc", "#1f8f95"][i % 3]!), {}, 7);
    tube(-40.6, -65.2, 3.3, 3.9, 0.5, 0.8, col("#f0b84a"), {}, 10);
    const chair = (cx: number, cz: number, turn: number, c: string) => {
      const P = S.put(cx, 0.5, cz, turn);
      P(new THREE.BoxGeometry(2, 0.14, 1.9), col(c), 0, 1.55, 0);
      P(new THREE.BoxGeometry(2, 1.9, 0.14), col(c), 0, 2.5, -0.95, {}, -0.2);
      for (const [a, b] of [[-0.95, 0.85], [0.95, 0.85], [-0.95, -0.85], [0.95, -0.85]] as const) P(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 5), iron, a, 0.75, b);
    };
    chair(-33.6, -50, 2.5, "#1f8f95");
    chair(-56.4, -58, 1.9, "#e8735a");
    chair(-57, -66, 1.3, "#f0b84a");
    slab(-52.6, -50.6, 0.5, 1.7, -51.4, -50.6, col("#3a414e"));
    for (const x2 of [-52.1, -51.1]) S.T.add(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 10).rotateX(Math.PI / 2), col("#c9cdd2"), at(x2, 1.1, -50.55));
    // Strings of lamps from pole to pole over all of it.
    for (const [px, pz] of [[-26.4, -34], [-26.4, -94], [-60.6, -34], [-60.6, -84.6]] as const) (tube(px, pz, 0.5, 15.4, 0.22, 0.16, col("#6f5a45")), S.casters.push({ pole: [px, pz], h: 15, r: 0.25 }));
    S.slung([-26.4, 15, -34], [-60.6, 15, -84.6], 2.6, 14);
    S.slung([-26.4, 15, -94], [-60.6, 15, -34], 2.6, 14);
    S.slung([-26.4, 15, -34], [-26.4, 15, -94], 2.2, 15, true);
  }

  // ── the right: the long wall with the runner on it, then the Lot ──
  {
    const x = 24.2;
    for (const [z0, z1] of [[24, -57.6], [106, 24]] as const) G.wall([x, 0.5, z1], [x, 0.5, z0], 15, W.mural, { cell: 5 });
    box(x - 0.3, x + 0.9, 15.4, 16.2, LOT_AT.z1, 106, col("#d6cbb6"));
    block({ x0: x, x1: x + 14, y0: 0, y1: 16, z0: LOT_AT.z1, z1: 106 });
    S.F.wall([x, 0.5, LOT_AT.z1], [x + 14, 0.5, LOT_AT.z1], 15.4, L.brickPlain, { cell: 5 });
    // Cloth banners down the street from the lamps' side.
    for (const z of [-20, -44]) {
      bar([x - 0.2, 14.4, z], [x - 3.6, 14.4, z], 0.07, col("#2b2f36"));
      G.wall([x - 0.4, 6.4, z], [x - 3.4, 6.4, z], 7.8, W.banner, { cell: 3, sway: [0.02, 0.1], k: 1.1 });
    }
  }
  {
    const A = LOT_AT, [g0, g1] = A.gate, x = A.fence;
    S.fence([x, 0.5, A.z1], [x, 0.5, g1], 11);
    S.fence([x, 0.5, g0], [x, 0.5, A.z0], 11);
    S.fence([x, 0.5, A.z0], [A.x1 + 4, 0.5, A.z0], 11, 14);
    S.fence([A.x1 + 4, 0.5, A.z1], [A.x1 + 4, 0.5, A.z0], 11, 14);
    // The gate: two heavy posts, the name over them, the wings standing open.
    for (const z of [g0, g1]) {
      box(x - 0.7, x + 0.7, 0.5, 14.5, z - 0.7, z + 0.7, col("#27324f"));
      box(x - 0.85, x + 0.85, 14.5, 15.1, z - 0.85, z + 0.85, YELLOW, { glow: c3(2.2, 1.5, 0.5) });
    }
    G.wall([x - 0.95, 10.2, g0 - 0.4], [x - 0.95, 10.2, g1 + 0.4], 5.1, W.lot, { cell: 3, glow: c3(2.3, 1.75, 0.95) });
    S.fence([x + 0.4, 0.5, g0 + 0.7], [x + 5.8, 0.5, g0 - 1.2], 9, 9);
    S.fence([x + 0.4, 0.5, g1 - 0.7], [x + 5.8, 0.5, g1 + 1.2], 9, 9);
    if (night) S.halos.push({ at: [x - 1.5, 12.6, (g0 + g1) / 2], size: 9, kind: 0, c: c3(0.16, 0.11, 0.05) });
    // Six tall lamps.
    for (const [px, pz] of POLES) {
      const s = px < 60 ? 1 : -1;
      tube(px, pz, 0, 46, 0.62, 0.34, col("#6d7684"), {}, 8);
      bar([px, 45, pz], [px + s * 5, 46, pz], 0.2, col("#6d7684"));
      for (const dz of [-2.6, 0, 2.6]) box(px + s * 4.2, px + s * 6.4, 44.6, 46.2, pz + dz - 1, pz + dz + 1, c3(0.86, 0.9, 0.95), { glow: c3(9, 9.6, 11), dayGlow: c3(0.9, 0.93, 0.97) });
      S.casters.push({ pole: [px, pz], h: 46, r: 0.5 });
      if (night) {
        S.halos.push({ at: [px + s * 5.3, 45, pz], size: 26, kind: 0, c: c3(0.55, 0.66, 0.85) });
        S.beams.push({ from: [px + s * 5.3, 44, pz], to: [px + s * 26, 0.5, pz], r0: 1.4, r1: 26, c: c3(0.5, 0.6, 0.8) });
      }
    }
    // Real uprights at both ends, a bench each side, bags, the down marker's orange.
    for (const z of [F.z0 - 3, F.z1 + 3]) {
      const m = (F.x0 + F.x1) / 2;
      tube(m, z, 0, 10, 0.4, 0.4, YELLOW);
      bar([m - 9.2, 10, z], [m + 9.2, 10, z], 0.3, YELLOW);
      for (const s of [-1, 1]) bar([m + s * 9.2, 10, z], [m + s * 9.2, 30, z], 0.26, YELLOW);
    }
    for (const z of [-128, -152]) {
      slab(F.x0 - 5, F.x0 - 3.4, 1.7, 1.95, z - 6, z + 6, col("#b88a58"));
      for (const d of [-5, 0, 5]) slab(F.x0 - 4.9, F.x0 - 3.5, 0, 1.7, z + d - 0.2, z + d + 0.2, col("#3a414e"));
      for (let i = 0; i < 3; i++) box(F.x0 - 6.8, F.x0 - 5.4, 0, 1.1, z - 5 + i * 3.4, z - 3 + i * 3.4, col(["#1f8f95", "#c8423a", "#27324f"][i]!));
    }
    // Catch practice in the far corner: a wall with a target, the machine on its wheels.
    box(A.fence + 5, A.fence + 27, 0, 13, A.z0 + 1.4, A.z0 + 2.8, col("#d9cdb8"));
    G.wall([A.fence + 10, 1.4, A.z0 + 2.95], [A.fence + 21, 1.4, A.z0 + 2.95], 11, W.target, { cell: 4 });
    slab(A.fence + 14.4, A.fence + 17.4, 1.2, 3.6, A.z0 + 24, A.z0 + 27, col("#e8735a"));
    bar([A.fence + 15.9, 3.4, A.z0 + 25.5], [A.fence + 15.9, 5.4, A.z0 + 22.4], 0.5, col("#3a414e"));
    for (const s of [-1, 1]) S.T.add(new THREE.CylinderGeometry(0.9, 0.9, 0.4, 12).rotateZ(Math.PI / 2), col("#20242c"), at(A.fence + 15.9 + s * 1.7, 0.9, A.z0 + 25.5));
    // Far side: low houses over the fence.
    for (let i = 0; i < 7; i++) S.F.wall([A.x1 + 40, 0, A.z0 - 60 + i * 40], [A.x1 + 40, 0, A.z0 - 20 + i * 40], 26 + (i % 3) * 7, L.farBlock[i % L.farBlock.length]!, { cell: 20, glow: c3(1.9, 1.5, 0.9) });
  }

  // ── what stands on the pavements ──
  for (const [x, z, s] of LAMPS_AT) S.post(x, z, s);
  for (const [i, [x, z]] of PALMS_AT.entries()) S.palm(x, z, [27, 31, 25, 29][i]!, [[-1.6, -2], [2, -1], [-2, 1], [1.6, -2]][i] as [number, number]);
  box(13.6, 16.4, 0.5, 0.8, -121.4, -120, col("#8a6a45"));
  G.wall([13.7, 0.8, -120.05], [16.3, 0.8, -120.05], 3.64, W.board, { cell: 3, glow: c3(0.8, 0.7, 0.5) });
  slab(13.6, 16.4, 0.8, 4.5, -121.1, -120.15, col("#8a6a45"));
  slab(-22.6, -20.4, 2.0, 2.25, -132, -124, col("#b88a58"));
  for (const z of [-131, -125]) slab(-22.4, -20.6, 0.5, 2, z - 0.2, z + 0.2, col("#3a414e"));
  for (const [z, y] of [[-14, 22], [-122, 21], [-158, 22]] as const) S.slung([-24, y, z], [24.4, y - 5, z + 3], 3.4, 13);
  S.slung([-24, 24, -44 + 13], [24.4, 16.2, -36], 3, 14, true);

  // ── the end of the street: the tram's stop under an old scoreboard, the garage with its ramp, the stadium far off ──
  {
    const z = -236;
    for (const x of [-13, 13]) box(x - 0.5, x + 0.5, 0, 11, z - 0.5, z + 0.5, col("#3a414e"));
    box(-14.5, 14.5, 11, 11.8, z - 4, z + 4, col("#20242c"));
    G.wall([-14, 11.8, z + 2], [14, 11.8, z + 2], 8.8, W.score, { cell: 5, glow: c3(4.4, 2.6, 0.8) });
    slab(-9, 9, 1.9, 2.2, z - 1, z + 1, col("#b88a58"));
    // Houses across the end, left and right of the way on.
    for (let i = 0; i < 6; i++) {
      const x0 = -150 + i * 34;
      S.F.wall([x0, 0, z - 40], [x0 + 34, 0, z - 40], 30 + ((i * 7) % 4) * 6, L.farBlock[i % L.farBlock.length]!, { cell: 14, glow: c3(2.4, 1.8, 1.1) });
    }
    // The garage: three open levels, the ramp round its corner, a rail and heads against the sky on top.
    const [x0, x1, g0, g1] = [62, 176, -372, -276], stone = col("#b9b1a2");
    for (let k = 0; k <= 3; k++) {
      slab(x0, x1, k * 11 - 0.2, k * 11 + 1.6, g0, g1, stone, k ? { glow: k === 2 ? c3(0.5, 0.42, 0.26) : c3(0.09, 0.1, 0.13) } : {});
      if (k < 3) for (let i = 0; i <= 8; i++) slab(x0 + (i * (x1 - x0)) / 8 - 0.8, x0 + (i * (x1 - x0)) / 8 + 0.8, k * 11 + 1.6, k * 11 + 11, g1 - 1.6, g1, stone);
      if (k < 3) slab(x0 + 2, x1 - 2, k * 11 + 1.6, k * 11 + 11, g0 + 40, g0 + 42, col("#4a4a52"), { glow: k === 1 ? c3(0.8, 0.62, 0.34) : c3(0.03, 0.035, 0.05) });
    }
    for (let i = 0; i < 44; i++) {
      const [a, y] = [(i / 44) * TAU * 1.5 + 0.6, (i / 44) * 34];
      const [cx, cz] = [x0 - 15, g1 - 14];
      S.T.add(new THREE.BoxGeometry(6.4, 1.1, 13), col("#cbbfa9"), new THREE.Matrix4().compose(new THREE.Vector3(cx + Math.cos(a) * 12, y, cz + Math.sin(a) * 12), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a + Math.PI / 2, 0)), new THREE.Vector3(1, 1, 1)));
    }
    for (let i = 0; i <= 12; i++) bar([x0 + (i * (x1 - x0)) / 12, 34, g1], [x0 + (i * (x1 - x0)) / 12, 38, g1], 0.16, col("#4a5160"));
    bar([x0, 38, g1], [x1, 38, g1], 0.2, col("#4a5160"));
    for (let i = 0; i < 9; i++) {
      const [x, y] = [x0 + 10 + i * 11.6 + rnd() * 5, 34.6];
      const c = col(["#e8735a", "#1f8f95", "#f0b84a", "#f3e6cc", "#27324f"][i % 5]!);
      S.T.add(chunk(2, 3, 1.3, 0.3), c, at(x, y + 3.6, g1 - 4), { glow: c.clone().multiplyScalar(0.8) });
      ball(x, y + 6, g1 - 4, 0.8, col(["#8d5a3c", "#ddae8d", "#6f442d"][i % 3]!), {}, 1);
    }
    if (night) for (const x of [80, 120, 160]) S.halos.push({ at: [x, 46, g1 - 20], size: 34, kind: 0, c: c3(0.4, 0.46, 0.6) });
    // The stadium: a bowl, its lamps on stalks, a band of light round it.
    const [sx, sz, r] = [-150, -620, 130];
    S.T.add(new THREE.CylinderGeometry(r, r * 0.78, 66, 40, 1, true), col("#d6cbb6"), at(sx, 33, sz));
    S.T.add(new THREE.CylinderGeometry(r * 1.01, r * 1.0, 9, 40, 1, true), col("#1f8f95"), at(sx, 60, sz), { glow: c3(1.2, 1.5, 1.5) });
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      S.T.add(new THREE.BoxGeometry(3, 58, 5), col("#b9ab92"), new THREE.Matrix4().compose(new THREE.Vector3(sx + Math.sin(a) * r * 0.93, 28, sz + Math.cos(a) * r * 0.93), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)), new THREE.Vector3(1, 1, 1)));
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.4, [x, zz] = [sx + Math.sin(a) * r, sz + Math.cos(a) * r];
      bar([x, 50, zz], [x, 128, zz], 1.6, col("#8a93a0"));
      S.T.add(new THREE.BoxGeometry(26, 14, 3), c3(0.9, 0.93, 0.97), at(x, 132, zz), { glow: c3(6, 6.6, 7.4) });
      if (night) S.halos.push({ at: [x, 132, zz + 3], size: 90, kind: 0, c: c3(0.4, 0.46, 0.6) });
    }
    // Hills behind everything.
    for (let i = 0; i < 9; i++) S.T.add(new THREE.SphereGeometry(1, 14, 7).scale(260 + rnd() * 140, 70 + rnd() * 70, 60), col("#7f9a86"), at(-1000 + i * 250, -8, -1250 - rnd() * 120));
  }

  // ── the people ──
  const spots: Spot[] = [];
  const who = (id: string) => FIGURES.find((f) => f.id === id)!;
  const stand = (id: string, x: number, y: number, z: number, turn: number, pose?: FigurePose) => {
    const look = who(id);
    spots.push({ look, x, y, z, turn, ...(pose ? { pose } : {}) });
    if (pose !== "walk" && pose !== "carry") S.casters.push({ pole: [x, z], h: 5.6 * look.size, r: 0.75 });
  };
  const R = Math.PI / 2;
  // By the gate: the kid who kicks (hands down, looking up after it) and the small one who fetches.
  if (!night) stand("twin-b", -8.4, 0, 14.6, Math.PI - 0.2, "film");
  if (!night) stand("twin-a", 7, 0, -9, 2.6, "fold");
  // Round the grill: the cook, four who wait, two at the table, the man in his chair.
  stand("shopkeeper", GRILL.x, 0.5, GRILL.z - 3.4, 0, "rail");
  stand("big-man", GRILL.x + 4.6, 0.5, GRILL.z + 1.2, -2.0, "fold");
  stand("mother", GRILL.x + 3.4, 0.5, GRILL.z + 4.4, -2.7, "pocket");
  stand("grandpa", -33.6, 0.5, -50, 2.5, "sitB");
  stand("nurse", -56.4, 0.5, -58, 1.9, "sitB");
  stand("runner", -38, 0.5, -66, -R, "rail");
  stand("painter", -43.6, 0.5, -69, R, "rail");
  stand("teen", -30.4, 0.5, -74, -1.2, "pocket");
  // Two who throw a ball over the cars.
  stand("hooper", -57, 0.5, -44, 2.4, "film");
  stand("skater", -31, 0.5, -84, -0.6, "film");
  // The chain man at the Lot's gate, an old orange vest, the down marker in his hand.
  const chain = { ...who("fisher"), shirt: "#f07a28", second: "#27324f", night: { shirt: "#f07a28" } };
  spots.push({ look: chain, x: 22.6, y: 0.5, z: -117.6, turn: -R - 0.5, pose: "pocket" });
  S.casters.push({ pole: [22.6, -117.6], h: 5.8, r: 0.75 });
  bar([21.7, 0.5, -116.3], [21.7, 7.4, -116.3], 0.1, col("#f07a28"));
  G.wall([20.6, 6.6, -116.2], [22.8, 6.6, -116.2], 1.2, W.plate, { cell: 3 });
  // At the fence, watching.
  stand("busker", 22.2, 0.5, -128, R, "fence");
  stand("student", 22.2, 0.5, -132, R + 0.2, "fence");
  stand("sunhat", 21.6, 0.5, -78, R, "fold");
  // On the Lot: five who walk through a play, two on the bench.
  const men: [string, number, number, number, string][] = [["hooper", 62, -120, 0.4, "#c8503f"], ["runner", 74, -134, -0.3, "#c8503f"], ["big-man", 80, -118, 0.2, "#c8503f"], ["skater", 92, -140, 2.9, "#1f8f95"], ["painter", 70, -150, 3.3, "#1f8f95"], ["fisher", 86, -128, 3.0, "#1f8f95"]];
  for (const [id, x, z, turn, shirt] of men) {
    const l = who(id);
    spots.push({ look: { ...l, shirt, shorts: true, head: "short", night: { shirt } }, x, y: 0, z, turn, pose: "pocket" });
    S.casters.push({ pole: [x, z], h: 5.8, r: 0.8 });
  }
  for (const [x, z, turn, id] of [[56, -90, 3.0, "teen"], [100, -170, 0.2, "hooper"]] as const) spots.push({ look: { ...who(id), shirt: "#1f8f95", shorts: true, night: { shirt: "#1f8f95" } }, x, y: 0, z, turn, pose: "walk" });
  stand("nurse", F.x0 - 4.2, 0.2, -126, R, "sitB");
  stand("teen", F.x0 - 4.2, 0.2, -130, R + 0.2, "sitA");
  // Those who walk the street.
  stand("student", -17, 0.5, -20, Math.PI, "walk");
  stand("nurse", 18.4, 0.5, -30, Math.PI, "walk");
  stand("painter", -18.6, 0.5, -170, 0, "walk");
  stand("shopkeeper", 17.4, 0.5, -168, 0, "carry");

  const near = (x: number, z: number) => lamps.reduce((b, l, i) => (Math.hypot(l.at[0] - x, l.at[2] - z) / l.r < Math.hypot(lamps[b]!.at[0] - x, lamps[b]!.at[2] - z) / lamps[b]!.r ? i : b), 0);
  const lit = (i: number): PeopleLight => {
    const l = lamps[i]!;
    return night
      ? { key: new THREE.Vector4(...l.at, 1), keyC: l.c.clone().multiplyScalar(1.3), reach: l.r * 1.15, shade: c3(0.055, 0.07, 0.125), rim: c3(0.1, 0.13, 0.22), haze: NIGHT.haze, thick: FAR.thick, fade: [1.5, 2.5], mid: [0, 0, FAR.clear] }
      : { key: new THREE.Vector4(...F_SUN, 0), keyC: c3(2.0, 1.55, 1.05), reach: 1, shade: c3(0.46, 0.5, 0.64), rim: c3(0.7, 0.45, 0.2), haze: DAY.haze, thick: FAR.thick, fade: [1.5, 2.5], mid: [0, 0, FAR.clear] };
  };
  const goers: { figs: CityFigures; i: number; spot: number; x: number; z: number; turn: number; far: number; pace: number; stride: number; off: number }[] = [];
  const sets = new Map<number, Spot[]>();
  for (const sp of spots) {
    const i = night ? near(sp.x, sp.z) : 0;
    (sets.get(i) ?? sets.set(i, []).get(i)!).push(sp);
  }
  for (const [i, list] of sets) {
    const figs = new CityFigures(list, lit(i), keep, night, true);
    group.add(figs.group);
    list.forEach((sp, k) => {
      if (sp.pose !== "walk" && sp.pose !== "carry") return;
      const stride = strideOf(sp.look), far = Math.abs(sp.x) > 40 ? 34 : sp.z < -150 ? 30 : 38;
      goers.push({ figs, i: k, spot: spots.indexOf(sp), x: sp.x, z: sp.z, turn: sp.turn, far, pace: stride * 0.95, stride, off: rnd() * far });
    });
  }
  const placeOf = (w: (typeof goers)[number], t: number): [number, number, boolean, number] => {
    const m = (w.off + w.pace * t) % (2 * w.far);
    const along = m < w.far ? m : 2 * w.far - m;
    return [w.x + Math.sin(w.turn) * along, w.z + Math.cos(w.turn) * along, m >= w.far, along];
  };
  // A soft dark spot under everybody, one draw.
  let under: THREE.BufferAttribute;
  {
    const [pos, uv, ix]: [number[], number[], number[]] = [[], [], []];
    spots.forEach((q, i) => {
      const [r, y] = [1.7 * q.look.size, (q.y ?? 0) + 0.05];
      pos.push(q.x - r, y, q.z + r, q.x + r, y, q.z + r, q.x + r, y, q.z - r, q.x - r, y, q.z - r);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", (under = new THREE.Float32BufferAttribute(pos, 3)));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    const dark = new THREE.Mesh(g, keep(new THREE.MeshBasicMaterial({ map: softDot(keep), color: night ? 0x000000 : 0x060a18, transparent: true, opacity: night ? 0.6 : 0.42, depthWrite: false })));
    dark.renderOrder = -1;
    dark.frustumCulled = false;
    group.add(dark);
  }

  // ── together ──
  group.add(
    ground(
      {
        walks: [
          { x0: -FIELD_ST.walk, x1: -FIELD_ST.road, z0: -224, z1: 80 },
          { x0: FIELD_ST.road, x1: LOT_AT.fence, z0: -224, z1: 80 },
          { x0: CARS_AT.x0 - 4, x1: CARS_AT.x1, z0: CARS_AT.z0, z1: CARS_AT.z1 },
        ],
        court: { x0: 0, x1: 0, z0: 0, z1: 0 }, plaza: { x0: 0, x1: 0, z0: 0, z1: 0 }, boards: { x0: 0, x1: 0, z0: 0, z1: 0 }, sand: { x0: 0, x1: 0, z0: 0, z1: 0 }, pits: [],
        casters: S.casters,
        lamps,
        spills: [...[-114, -148, 10, -17].map((z) => ({ at: [-21, z] as [number, number], rx: 6, rz: 7, c: c3(1.3, 0.8, 0.35) })), ...CARS.map((c) => ({ at: [c.x - Math.sin(c.turn) * 10, c.z - Math.cos(c.turn) * 10] as [number, number], rx: 6, rz: 6, c: c3(1.2, 0.75, 0.35) }))],
        sun: H.sun,
      },
      { n: u.n, sunC: DAY.sunC, dayAmb: DAY.shade.clone().add(DAY.top), nightAmb: NIGHT.shade.clone().add(NIGHT.top), moon: new THREE.Vector3(...F_MOON).normalize(), moonC: NIGHT.moonC, hazeDay: DAY.haze, hazeNight: NIGHT.haze, ...FAR },
      keep,
      o.aniso,
      { area: FIELD_AREA, paint: fieldGround(), all: { x0: -900, x1: 900, z0: -1300, z1: 120 } },
    ),
    sky(
      night
        ? { low: c3(0.055, 0.08, 0.16), mid: c3(0.02, 0.035, 0.09), high: c3(0.006, 0.012, 0.04), orb: F_MOON, orbC: c3(0.4, 0.45, 0.58), orbSize: 0.0009, stars: 0, band: 0.2 }
        : { low: c3(1.12, 0.92, 0.72), mid: c3(0.42, 0.64, 1.0), high: c3(0.1, 0.32, 0.88), orb: F_SUN, orbC: c3(3.0, 2.2, 1.3), orbSize: 0.0011, stars: 0, band: 0.12 },
      keep,
    ),
    ...S.meshes(keep, u, sheet.solid(keep, o.aniso), o.aniso, o.lite),
    G.mesh(signs.solid(keep, o.aniso), "solid", keep, u),
  );
  // The ring at the gate: breathes, so the eye finds it.
  const ringM = keep(new THREE.MeshBasicMaterial({ color: "#ffc648", transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const ring = new THREE.Mesh(keep(new THREE.RingGeometry(RING.r - 0.75, RING.r - 0.1, 48).rotateX(-Math.PI / 2)), ringM);
  ring.position.set(RING.x, 0.58, RING.z);
  ring.renderOrder = 2;
  group.add(ring);

  // Two footballs in the air: over the cars, and through the posts.
  const leather = keep(new THREE.MeshBasicMaterial({ color: night ? "#6a3a22" : "#a05a30" }));
  const shape = keep(new THREE.SphereGeometry(0.62, 12, 9).scale(0.62, 0.62, 1.05));
  const balls = [0, 1].map(() => new THREE.Mesh(shape, leather));
  group.add(...balls);
  const flies = (m: THREE.Mesh, a: V3, b: V3, high: number, k: number, spin: number) => {
    const p = (q: number): V3 => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q + 4 * q * (1 - q) * high, a[2] + (b[2] - a[2]) * q];
    const [n, e] = [p(k), p(Math.min(1, k + 0.02))];
    m.position.set(...n);
    m.lookAt(e[0], e[1], e[2]);
    m.rotateZ(spin);
  };
  /** The two who throw; the kicker and where his ball comes down. */
  const [A1, B1]: [V3, V3] = [[-57, 6.4, -44], [-31, 6.4, -84]];

  const key = new THREE.DirectionalLight(night ? "#ffc58a" : "#ffe8c4", night ? 2.4 : 3.3);
  key.position.set(...(night ? ([-9, 12, -24] as V3) : ([F_SUN[0] * 40, F_SUN[1] * 40, F_SUN[2] * 40] as V3)));
  const fill = new THREE.HemisphereLight(night ? "#5f7fc0" : "#cfe0ff", night ? "#3a2a30" : "#b08a6a", night ? 0.75 : 1.3);
  const back = new THREE.DirectionalLight(night ? "#7fa0e0" : "#ffd6a0", night ? 0.9 : 0.8);
  back.position.set(8, 6, 12);
  return {
    group,
    lights: [key, fill, back],
    you: [1.5, 0, 33, Math.PI],
    stood: spots.filter((q) => q.pose !== "walk" && q.pose !== "carry" && q.x < LOT_AT.fence).map((q) => [q.x, q.z]),
    walkers: (t) => goers.filter((w) => w.x < LOT_AT.fence).map((w) => placeOf(w, t)).map(([x, z]) => [x, z]),
    tick(t) {
      u.t.value = t;
      for (const w of goers) {
        const [x, z, home, along] = placeOf(w, t);
        const how = Math.min(1, Math.min(along, w.far - along) / (0.3 * w.pace));
        w.figs.walker(w.i, x, z, w.turn + (home ? Math.PI : 0), (w.off + w.pace * t) / w.stride, how);
        const [r, y] = [1.7 * spots[w.spot]!.look.size, (spots[w.spot]!.y ?? 0) + 0.05];
        [[-r, r], [r, r], [r, -r], [-r, -r]].forEach(([dx, dz], k) => under.setXYZ(w.spot * 4 + k, x + dx!, y, z + dz!));
        under.needsUpdate = true;
      }
      ringM.opacity = 0.55 + 0.35 * Math.sin(t * 2.6);
      ring.scale.setScalar(1 + 0.03 * Math.sin(t * 2.6));
      // Over the cars and back: a throw takes a second and a half, then he holds it a moment.
      const c = ((t % 6.4) + 6.4) % 6.4, there = c < 3.2, k = Math.min(1, Math.max(0, ((there ? c : c - 3.2) - 0.9) / 1.6));
      flies(balls[0]!, there ? A1 : B1, there ? B1 : A1, 13, k, t * 14);
      // Through the posts, or past the left one: every nine seconds; then it lies there until the small one has brought it back.
      const n = Math.floor(t / 9), q = ((t % 9) + 9) % 9;
      balls[1]!.visible = !night;
      const wide = n % 3 !== 1;
      if (q < 1.2) (balls[1]!.position.set(-6.5, 0.95, 12), balls[1]!.rotation.set(-R + 0.25, 0, 0));
      else flies(balls[1]!, [-6.5, 0.6, 12], [wide ? -18.5 : 3, 0.9, wide ? -34 : -40], 27, Math.min(1, (q - 1.2) / 2.7), 0), balls[1]!.rotateX(q * 11);
    },
    counts: { people: spots.length, walls: sheet.used, signs: signs.used },
  };
}
