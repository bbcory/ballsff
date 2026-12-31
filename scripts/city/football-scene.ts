/**
 * City · the football part, first piece (NEXT.md 8 and 19; the page: City planner's part-football.md). You come from the Square through two goal
 * posts and look down Field Street: on the left the lot outside the Lot, six cars with their backs open round a grill, smoke over the road, a
 * ball going over the roofs; on the right the long wall and then the Lot itself, football on tarmac behind its fence under six tall lamps.
 * Basketball's part is tight and loud: this one is wide and open, room to run. Built once, lit twice. Feet; you look toward -z.
 */
import * as THREE from "three";
import { BOARDS, POSTS_AT, signpost } from "./signpost";
import { wholes } from "./whole";
import { bay as water } from "./coral-water";
import { DAY, FAR, NIGHT } from "./town-light";
import { Passing } from "./day-parts";
import { MOON_SEEN } from "./coral-sky";
import { daylight } from "./town-day";
import { takeSolidsSoft } from "./solids";
import { at, chunk, col, roll, softDot, TAU, type Keep, type Lamp, type PeopleLight } from "@/components/park/courts/kit";
import { Atlas, Faces, Hours, type UV, type V3 } from "./corner-kit";
import { ground, wetFor } from "./corner-ground";
import { sheetOf } from "./hoops-ground";
import { sheets, textures } from "./hoops-sheets";
import { walls } from "./corner-paint";
import { CityFigures, strideOf, type Spot, standsAs } from "./figures";
import { ofWalkers } from "./rain";
import type { Swap } from "./near-far";
import { Aside, type Body2, Strollers, WIDE } from "./strollers";
import { free } from "./walk-map";
import { CAR, CARS, CARS_AT, FIELD_GROUND, FIELD_ST, GATE, GRILL, LAMPS_AT, LOT_AT, PALMS_AT, RAMP, RAMP_LAMPS, RAMP_PALMS, RING } from "./football-map";
import { HOME } from "./catch-plays";
import { SCENES } from "./street-scenes";
import { footOf, FRONT_WHO, one, parkedOn, streetFront, type Thing } from "./street-front";
import { Shine, shines } from "./shine";
import { streetCatch, type Catch } from "./street-catch";
import { fieldEnd } from "./field-far";
import { boards, WOOD, wooden, type Wood } from "./field-wood";
import { CROWN, face, gatehouse, kitCounter, leafy, type Look } from "./field-walls";
import { farTown } from "./far-town";
import { tighten } from "./tight";
import { fieldThings } from "./street-things";
import { doorPictures, doors, FIELD_DOORS } from "./street-doors";
import { fieldFine, shelves } from "./hoops-fine";
import { WALLS } from "./walls";
import { FIELD_AREA, fieldGround, fieldSigns } from "./football-paint";
import { another, Cast } from "./cast";
import { type FigureLook, FIGURES, type FigurePose } from "./people";
import type { WayName } from "./stances";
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
  /** The kid who runs the chalk plays (street-catch.ts). */
  catching: Catch;
  counts: Record<string, number>;
  /** The plain ones, for whoever comes near to be made in full (near-far.ts). */
  swaps: Swap[];
}

/** What stands along the road past the Lot's gate (street-front.ts makes them). */
const ALONG: readonly Thing[] = [
  { kind: "car", x: 8.8, z: -84, color: "#d8503f", turn: Math.PI },
  { kind: "cart", x: 8.8, z: -134, color: "#1f8f95", top: "#f3e6cc" },
  { kind: "car", x: 8.8, z: -160, color: "#e9dfc8", turn: Math.PI },
  { kind: "car", x: -8.8, z: -178, color: "#3b7fc4" },
  { kind: "car", x: 8.8, z: -198, color: "#f0b84a", turn: Math.PI },
  { kind: "table", x: 21.6, z: -190, color: "#1f8f95" },
  { kind: "drinks", x: 21.6, z: -166 },
  { kind: "dummies", x: 22, z: -204 },
  { kind: "crates", x: -21.6, z: -193, color: "#b88a58" },
];

/** `rest`: built a piece at a time, and waited for between the pieces. `town`: the pictures every street shares are taken from there (hoops-sheets.ts). */
export async function fieldStreet(o: { night: boolean; keep: Keep; aniso: number; lite?: boolean; rest?: () => Promise<void> | void; town?: boolean }): Promise<Part> {
  const { night, keep } = o;
  const rest = o.rest ?? (() => undefined);
  const [had, up] = o.town ? [sheets(), textures(o.aniso)] : [null, null];
  const group = new THREE.Group();
  const pass = new Passing(keep, F_SUN, F_MOON), u = { n: pass.n, t: { value: 0 } };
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
    ...RAMP_LAMPS.map(([x, z, side]) => ({ at: [x + side * 2, 12.4, z] as V3, c: WARM.clone().multiplyScalar(1.15), r: 15 })),
    { at: [288, 2, -224], c: c3(3.4, 1.5, 0.5), r: 17 },
    { at: [96, 9, -270], c: c3(1.5, 1.15, 0.62), r: 20 },
    { at: [156, 9, -270], c: c3(1.5, 1.15, 0.62), r: 20 },
    { at: [GRILL.x, 5, GRILL.z], c: c3(2.4, 1.1, 0.4), r: 11 },
    { at: [-60, 12, -62], c: c3(1.6, 1.05, 0.5), r: 16 },
    { at: [-36, 12, -70], c: c3(1.6, 1.05, 0.5), r: 16 },
    ...(WALLS ? [{ at: [-10.6, 12.4, 96] as V3, c: WARM.clone(), r: 17 }, { at: [0, 11, 74] as V3, c: c3(2.2, 1.5, 0.75), r: 14 }, { at: [8, 9, -250] as V3, c: WARM.clone().multiplyScalar(1.1), r: 19 }] : []),
    { at: [0, 13, 2], c: c3(1.5, 1.1, 0.6), r: 13 },
    { at: [RING.x, 12, RING.z], c: c3(2.2, 1.6, 0.8), r: 12 },
  ];
  const H = new Hours({ sun: F_SUN, sunC: DAY.sunC, dayShade: DAY.shade, dayTop: DAY.top, dayHaze: DAY.haze, moon: F_MOON, moonC: NIGHT.moonC, nightShade: NIGHT.shade, nightTop: NIGHT.top, nightHaze: NIGHT.haze, lamps, ...FAR });
  await rest();
  const S = streetKit(H, night, rnd, had ?? undefined);
  const { box, slab, tube, bar, ball, block } = S;
  const sheet = had?.sheet ?? new Atlas(2048, 2048);
  const L = had?.L ?? walls(sheet);
  const signs = new Atlas(2048, 1792);
  await rest();
  const W = fieldSigns(signs);
  const D = doorPictures(signs);
  await rest();
  const G = new Faces(H);

  await rest();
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
  // (`flat`: its front looks away from the sun, and by day the name sank into the blue shade.)
  G.wall([-9.4, GATE.bar + 0.9, 0.12], [9.4, GATE.bar + 0.9, 0.12], 3.57, W.gate, { cell: 3, flat: c3(1.2, 1.05, 0.85), glow: c3(1.7, 1.35, 0.8) });
  G.wall([9.4, GATE.bar + 0.9, -0.12], [-9.4, GATE.bar + 0.9, -0.12], 3.57, W.gate, { cell: 3, glow: c3(1.7, 1.35, 0.8) });
  // The kid's tee by the left post: there by night too.
  tube(-6.5, 12, 0, 0.35, 0.5, 0.3, col("#e8735a"), {}, 8);

  await rest();
  // ── the left: houses, then the cars' lot, then houses ──
  const wood: Wood = {
    night,
    slab: (x0, x1, y0, y1, z0, z1, c, glow) => slab(x0, x1, y0, y1, z0, z1, c, glow ? { glow, dayGlow: c } : {}),
    ball: (x, y, z, r, c) => ball(x, y, z, r, c, {}, 1),
    bar: (a, b, r, c) => bar(a, b, r, c),
    add: (shape, c, x, y, z) => S.T.add(shape, c, new THREE.Matrix4().makeTranslation(x, y, z)),
    block: (x0, x1, z0, z1) => block({ x0, x1, y0: 0, y1: 12, z0, z1 }),
  };
  const flats = (a: V3, b: V3, y: number, floors: number, tall: number, n: number, looks: UV[], warm: number, look?: Look, tint?: THREE.Color, paint?: string) => {
    const out = look && face(S, [a[0], a[2]], [b[0], b[2]]);
    for (let f = 0; f < floors; f++)
      for (let i = 0; i < n; i++) {
        const [p, q] = [mid(a, b, i / n), mid(a, b, (i + 1) / n)];
        const [lit, k] = [rnd() < warm, 0.7 + rnd() * 0.8];
        let which = 0;
        S.F.wall([p[0], y + f * tall, p[2]], [q[0], y + f * tall, q[2]], tall, looks[(which = Math.floor(rnd() * looks.length))]!, { cell: 5, glow: lit ? c3(3.4 * k, 2.6 * k, 1.7 * k) : c3(0, 0, 0), ...(tint ? { tint } : {}) });
        if (paint && look) boards(wood, p[2], q[2], y + f * tall, tall, look, which, paint);
        else if (WALLS) out?.bay((out.long * i) / n, out.long / n, y + f * tall, tall, look!, which, f * 5 + i * 3 + Math.round(Math.abs(a[2])));
      }
  };
  const roofline = (x: number, y: number, z0: number, z1: number, c: string) => box(x - 0.2, x + 1.1, y, y + 1.0, z1, z0, col(c));
  /** A house along the left pavement: a plain ground floor with a door in it, floors of flats, a cornice; its side seen from the gap. */
  /** `at`: windows on the ground floor (z), `tint`: the house in another color. */
  const house = (z0: number, z1: number, floors: number, look: Look, side?: number, at: number[] = [], tint?: THREE.Color) => {
    const [bays, plain, trim] = look === "brick" ? [L.brickBay, L.brickPlain, "#e6dccb"] : look === "cream" ? [L.creamBay, L.white, "#c9b68e"] : [L.coralBay, L.coralPlain, "#f3e6cc"];
    const n = Math.max(1, Math.round((z0 - z1) / 11.6)), top = 12.5 + floors * 10.5;
    const low = Math.max(1, Math.round((z0 - z1) / 13));
    for (let i = 0; i < low; i++) {
      const [p, q] = [z0 + ((z1 - z0) * i) / low, z0 + ((z1 - z0) * (i + 1)) / low];
      S.F.wall([-24, 0.5, p], [-24, 0.5, q], 12, plain, { cell: 4, ...(look === "cream" ? { tint: col("#e6d6b4") } : {}) });
    }
    const paint = WOOD[z0];
    flats([-24, 0, z0], [-24, 0, z1], 12.5, floors, 10.5, n, bays, 0.85, look, tint, paint);
    if (paint) wooden(wood, z0, z1, top, paint, floors + n);
    if (side !== undefined) {
      const [a, b]: [V3, V3] = side === z1 ? [[-24, 0, side], [-60, 0, side]] : [[-60, 0, side], [-24, 0, side]];
      S.F.wall([a[0], 0.5, a[2]], [b[0], 0.5, b[2]], 12, plain, { cell: 6 });
      flats(a, b, 12.5, floors, 10.5, 3, bays, 0.4, look, tint);
    }
    if (tint) S.U.wall([-23.94, 0.5, z0], [-23.94, 0.5, z1], 12, "plaster", col("#7fb3ad").multiplyScalar(1.3), { cell: 3, foot: 0.5 });
    else fieldFine(S.U, z0, z1, look, side);
    if (WALLS) {
      // What stands out of it: corner stones, a foot of stone, windows below, a ledge on brackets.
      const f = face(S, [-24, z0], [-24, z1]), pale = look === "cream" ? col("#dcc59b") : col("#e9dfcb"), shop = FIELD_DOORS.find((d) => d.z < z0 && d.z > z1), own = (z0 + z1) / 2;
      f.stones(0, 1, 0.5, top - 1.3, pale), f.stones(f.long, -1, 0.5, top - 1.3, pale);
      f.plinth(col(look === "brick" ? "#a89c8c" : "#c4b294"), [shop ? [z0 - shop.z - 5.7, z0 - shop.z + 5.7] : [z0 - own - 3.1, z0 - own + 3.1]]);
      f.ledge(top - 0.1, col(trim));
      at.forEach((z, i) => f.pane(z0 - z, 4.2, 4, 9.2, { trim: pale, lit: 0.35 + ((i * 3 + floors) % 4) * 0.3, ...(look !== "brick" ? { shut: col(look === "cream" ? "#3f7fa8" : "#2f7f6a") } : {}), ...(i % 2 ? { awning: L.awnTeal } : { flowers: i + floors }), grid: look === "brick" ? 3 : 2 }));
      if (side !== undefined) {
        const g = side === z1 ? face(S, [-24, side], [-60, side]) : face(S, [-60, side], [-24, side]);
        g.stones(side === z1 ? 0 : g.long, side === z1 ? 1 : -1, 0.5, top - 1.3, pale), g.ledge(top - 0.1, col(trim));
        g.pane(side === z1 ? 9 : g.long - 9, 4.2, 4, 9.2, { trim: pale, lit: 0.8, flowers: 3 }), g.pane(side === z1 ? 22 : g.long - 22, 4.2, 4, 9.2, { trim: pale, lit: 0.3 });
      }
    }
    roofline(-24.4, top, z0, z1, trim);
    box(-24.2, -23.5, 12.1, 12.7, z1, z0, col(trim));
    block({ x0: -60, x1: -24, y0: 0, y1: top, z0: z1, z1: z0 });
    // (A shop instead, where there is one: street-doors.ts.)
    if (FIELD_DOORS.some((d) => d.z < z0 && d.z > z1)) return;
    // A door with two steps, a lamp over it.
    const dz = (z0 + z1) / 2;
    // (Only Number 14's arched door out of that picture: the whole of it has DRIP SHOP beside the door.)
    const [u0, v0, u1, v1] = L.door;
    const arch: typeof L.door = [u0 + ((u1 - u0) * 28) / 480, v0, u0 + ((u1 - u0) * 144) / 480, v0 + (v1 - v0) * 0.8];
    S.F.wall([-23.9, 1.5, dz + 2.3], [-23.9, 1.5, dz - 2.3], 8.3, arch, { cell: 3, glow: c3(1.6, 1.2, 0.7) });
    slab(-24, -21.6, 0.5, 1.5, dz - 2.6, dz + 2.6, col("#d6cbb6"));
    slab(-24, -20.8, 0.5, 1.0, dz - 3, dz + 3, col("#d6cbb6"));
    ball(-23.2, 11, dz, 0.3, c3(0.9, 0.86, 0.74), { glow: c3(6, 4, 1.8) }, 0);
    S.halos.push({ at: [-23, 11, dz], size: 3.4, kind: 0, c: c3(0.9, 0.55, 0.22) });
  };
  // (A pause between two houses: all of them in one go held the walk for half a second. The same order, so the dice fall as before.)
  house(96, 60, 1, "brick");
  await rest();
  house(60, 24, 2, "coral", undefined, [46, 53]);
  await rest();
  house(24, -4, 1, "cream", undefined, [20, -0.6]);
  await rest();
  house(-4, CARS_AT.z1, 2, "brick", CARS_AT.z1, [-9, -25]);
  await rest();
  house(CARS_AT.z0, -132, 1, "coral", CARS_AT.z0, [-105, -125.5]);
  await rest();
  house(-132, -164, 2, "cream", undefined, [-137.4, -158.6]);
  await rest();
  house(-164, -214, 1, "brick", undefined, [-170.5, -178, -200.5, -208]);
  await rest();
  house(-214, -262, 2, "cream", undefined, [-220, -227.5, -249.5, -257], c3(0.52, 0.94, 0.98));
  await rest();
  // Turned round at the start one looked off the edge of the town: a house stands across that end.
  if (WALLS) {
    // (A gatehouse with a round arch: the road goes on through it, and one sees that it does. field-walls.ts)
    flats([24, 0, 70], [-24, 0, 70], 14.9, 2, 10.5, 4, L.coralBay, 0.55, "coral");
    gatehouse(S, H, 70, 24, L.awnTeal).ledge(35.9, col("#f3e6cc"));
    // (Looking back from Field Street: which way this arch goes.)
    G.wall([6.5, 15.4, 68.4], [-6.5, 15.4, 68.4], 2.5, W.back, { cell: 3, glow: c3(1.7, 1.35, 0.8) });
  }
  await rest();
  doors({ G, F: S.F, L, box, slab, tube, bar, ball, halos: S.halos }, D, FIELD_DOORS, night);
  for (const d of FIELD_DOORS) shelves(S.U, d);
  await rest();
  // Behind the cars: a low wall, trees over it, the backs of far houses.
  S.F.wall([CARS_AT.x0 - 2, 0, CARS_AT.z0], [CARS_AT.x0 - 2, 0, CARS_AT.z1], 7, L.brickPlain, { cell: 5 });
  block({ x0: CARS_AT.x0 - 4, x1: CARS_AT.x0 - 2, y0: 0, y1: 7, z0: CARS_AT.z0, z1: CARS_AT.z1 });
  for (let i = 0; i < 9; i++) {
    const [z, y, s] = [CARS_AT.z1 - 4 - i * 7.6, 5.5 + rnd() * 2, 5 + rnd() * 3];
    const [p, q, tint] = [CARS_AT.x0 - 4 - rnd() * 3, CARS_AT.x0 - 4 - rnd() * 3, c3(0.75 + rnd() * 0.3, 0.9, 0.7)];
    if (!WALLS) S.C.wall([p, y, z - s], [q, y, z + s], s * 1.35, S.K.bush, { cell: 9, tint, sway: [0.05, 0.05] });
    else {
      // (Trees with a trunk and a broken edge, light on top: from the road they were dark lumps.)
      const r = s * 0.86, high = 8.6 + (i % 3) * 1.6;
      tube(p - 3, z, 0, high, 0.42, 0.26, col("#6b4c38"), {}, 6);
      for (const [k, [dx, dy, dz, w, light]] of CROWN.entries()) S.T.add(leafy(i * 7 + k), col(i % 2 ? "#5f9a4e" : "#74a854").multiplyScalar(light * 1.12), at(p - 3 + dx * r, high + r * (0.35 + dy), z + dz * r).multiply(new THREE.Matrix4().makeScale(w * r, w * r, w * r)));
    }
  }
  if (WALLS) {
    // The wall behind the cars has a cap and piers; over it the backs of the next street's houses.
    box(CARS_AT.x0 - 2.6, CARS_AT.x0 - 1.6, 7, 7.5, CARS_AT.z0, CARS_AT.z1, col("#d6cbb6"));
    for (let z = CARS_AT.z0 + 4; z < CARS_AT.z1; z += 15) box(CARS_AT.x0 - 2.6, CARS_AT.x0 - 1.5, 0.5, 8, z - 0.7, z + 0.7, col("#a88f78"));
    await rest();
    farTown({ T: S.T, halos: S.halos, sun: H.sun }, 5177, new THREE.Matrix4().makeRotationY(Math.PI / 2)).row(-122, 2, 128, 25, 26, 42, 0.06, true);
  }

  await rest();
  // ── the cars, backs open to the middle ──
  const glass = col("#2a3a4c");
  for (const [i, c] of CARS.entries()) {
    await rest();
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
    S.halos.push({ at: [bx, 4.6, bz], size: 5, kind: 0, c: c3(0.75, 0.45, 0.18) });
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
    for (let i = 0; i < 16; i++) S.smoke.push({ at: [x - 1.6 + rnd() * 3.2, 4.4, z - 0.6 + rnd() * 1.2], size: 3.4 + rnd() * 2, kind: 1, rise: 15 + rnd() * 8, c: c3(0.2, 0.19, 0.19) });
    S.halos.push({ at: [x, 4.3, z], size: 7, kind: 0, c: c3(1.1, 0.42, 0.12) });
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

  await rest();
  // ── the right: the long wall with the runner on it, then the Lot ──
  {
    const x = 24.2;
    for (const [z0, z1] of (WALLS ? [[24, -57.6]] : [[24, -57.6], [106, 24]]) as [number, number][]) G.wall([x, 0.5, z1], [x, 0.5, z0], 15, W.mural, { cell: 5 });
    box(x - 0.3, x + 0.9, 15.4, 16.2, LOT_AT.z1, 106, col("#d6cbb6"));
    block({ x0: x, x1: x + 14, y0: 0, y1: 16, z0: LOT_AT.z1, z1: 106 });
    S.F.wall([x, 0.5, LOT_AT.z1], [x + 14, 0.5, LOT_AT.z1], 15.4, L.brickPlain, { cell: 5 });
    if (WALLS) {
      // Posts standing out of it with their caps, and a pipe rail on top: the long wall has a near side and a far side.
      for (let z = LOT_AT.z1 + 1; z < 24; z += 13.6) {
        box(x - 0.7, x, 0.5, 15.4, z - 0.6, z + 0.6, col("#8d8474"));
        box(x - 0.95, x + 0.2, 16.2, 16.9, z - 0.85, z + 0.85, col("#efe6d2"));
        box(x + 0.15, x + 0.4, 16.2, 18.4, z - 0.12, z + 0.12, col("#2b2f36"));
      }
      box(x + 0.15, x + 0.4, 18.2, 18.45, LOT_AT.z1 + 1, 24, col("#2b2f36"));
      box(x - 0.35, x, 0.5, 2, LOT_AT.z1, 24, col("#6f685c"));
      // From where he comes in it is no blank wall: gear is handed out over a counter there.
      kitCounter(S, G, x, 24, 70, W.gear, L.awnRed);
    }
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
    // (Where the town stops, a fence one sees: the empty backs of the houses past the car lot, the bare ground past the Lot, the near end.)
    S.fence([-80, 0.5, -98], [-60, 0.5, -98], 7);
    S.fence([-80, 0.5, -30], [-60, 0.5, -30], 7);
    S.fence([243.5, 0.5, -214], [262.5, 0.5, -214], 7);
    for (const [a, b] of [[-23.9, -12], [12, 24.5]] as const) S.fence([a, 0.5, 43.6], [b, 0.5, 43.6], 6);
    S.fence([24.6, 0.5, -58], [142, 0.5, -58], 11);
    S.halos.push({ at: [x - 1.5, 12.6, (g0 + g1) / 2], size: 9, kind: 0, c: c3(0.16, 0.11, 0.05) });
    // Six tall lamps.
    for (const [px, pz] of POLES) {
      const s = px < 60 ? 1 : -1;
      tube(px, pz, 0, 46, 0.62, 0.34, col("#6d7684"), {}, 8);
      bar([px, 45, pz], [px + s * 5, 46, pz], 0.2, col("#6d7684"));
      for (const dz of [-2.6, 0, 2.6]) box(px + s * 4.2, px + s * 6.4, 44.6, 46.2, pz + dz - 1, pz + dz + 1, c3(0.86, 0.9, 0.95), { glow: c3(2.6, 2.8, 3.2), dayGlow: c3(0.9, 0.93, 0.97) });
      // (The head: a dark housing behind the three lamps, so it reads as a lamp and not as a patch of light.)
      box(px + s * 3.9, px + s * 4.2, 44.2, 46.6, pz - 3.9, pz + 3.9, col("#2a303a"));
      box(px + s * 4.2, px + s * 6.6, 46.2, 46.6, pz - 3.9, pz + 3.9, col("#2a303a"));
      S.casters.push({ pole: [px, pz], h: 46, r: 0.5 });
      {
        // (A small bright core at each lamp, and one soft glow round the head.)
        for (const dz of [-2.6, 0, 2.6]) S.halos.push({ at: [px + s * 5.3, 45, pz + dz], size: 2.2, kind: 0, c: c3(0.75, 0.82, 0.95) });
        S.halos.push({ at: [px + s * 5.3, 45, pz], size: 13, kind: 0, c: c3(0.1, 0.13, 0.19) });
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
    for (let i = 0; i < 6; i++) S.F.wall([A.x1 + 40, 0, A.z0 + 34 + i * 40], [A.x1 + 40, 0, A.z0 + 74 + i * 40], 26 + (i % 3) * 7, L.farBlock[i % L.farBlock.length]!, { cell: 20, glow: c3(1.9, 1.5, 0.9) });
  }

  await rest();
  // ── what stands on the pavements ──
  await fieldThings({ slab, bar, ball }, rest);
  for (const [x, z, s] of LAMPS_AT) S.post(x, z, s);
  for (const [i, [x, z]] of PALMS_AT.entries()) S.palm(x, z, [27, 31, 25, 29][i]!, [[-1.6, -2], [2, -1], [-2, 1], [1.6, -2]][i] as [number, number]);
  box(13.6, 16.4, 0.5, 0.8, -121.4, -120, col("#8a6a45"));
  G.wall([13.7, 0.8, -120.05], [16.3, 0.8, -120.05], 3.64, W.board, { cell: 3, glow: c3(0.8, 0.7, 0.5) });
  slab(13.6, 16.4, 0.8, 4.5, -121.1, -120.15, col("#8a6a45"));
  slab(-22.6, -20.4, 2.0, 2.25, -132, -124, col("#b88a58"));
  for (const z of [-131, -125]) slab(-22.4, -20.6, 0.5, 2, z - 0.2, z + 0.2, col("#3a414e"));
  for (const [z, y] of [[-14, 22], [-122, 21], [-158, 22]] as const) S.slung([-24, y, z], [24.4, y - 5, z + 3], 3.4, 13);
  S.slung([-24, 24, -44 + 13], [24.4, 16.2, -36], 3, 14, true);

  await rest();
  // ── the end of the street: the tram's stop under an old scoreboard, the garage with its ramp, the stadium far off ──
  {
    const z = -258;
    // (The stop's roof is low and to the right: it cut the scoreboard and the stadium in two.)
    const [s0, s1, high] = WALLS ? [2.6, 15.4, 8.6] : [-14.5, 14.5, 11];
    for (const x of [s0 + 1.5, s1 - 1.5]) box(x - 0.5, x + 0.5, 0, high, z - 1.5, z - 0.5, col("#3a414e"));
    box(s0, s1, high, high + 0.8, z - 4, z + 3, col("#20242c"));
    {
      // The scoreboard stands on its own legs on the grass behind the stop, left of the stadium's gate: all of it is in the picture from the stop too.
      const [a, b, zz, y0] = WALLS ? [-20.4, 1, -304, 13.6] : [-14, 14, z + 2, 11.8], iron = col("#4a5564");
      const tall = (b - a) * (8.8 / 28);
      G.wall([a, y0, zz], [b, y0, zz], tall, W.score, { cell: 5, glow: c3(4.4, 2.6, 0.8) });
      if (WALLS) {
        box(a - 0.8, b + 0.8, y0 - 0.8, y0, zz - 1.6, zz + 0.4, col("#27324f")), box(a - 0.8, b + 0.8, y0 + tall, y0 + tall + 0.9, zz - 1.6, zz + 0.5, YELLOW);
        for (const e of [a - 0.8, b]) box(e, e + 0.8, y0 - 0.8, y0 + tall + 0.9, zz - 1.6, zz + 0.4, col("#27324f"));
        for (const e of [a + 3, b - 3]) {
          for (const [dx, dz] of [[-1.1, -2.2], [1.1, -2.2], [-1.1, 0], [1.1, 0]] as const) bar([e + dx, -0.2, zz + dz], [e + dx, y0 - 0.6, zz + dz], 0.24, iron);
          for (let y = 0.4; y < y0 - 2.6; y += 3.2) bar([e - 1.1, y, zz], [e + 1.1, y + 3, zz], 0.12, iron), bar([e + 1.1, y, zz], [e - 1.1, y + 3, zz], 0.12, iron), bar([e - 1.1, y + 3.1, zz], [e + 1.1, y + 3.1, zz], 0.12, iron);
          box(e - 1.9, e + 1.9, -0.2, 0.7, zz - 3, zz + 0.9, col("#cbbfa9"));
        }
        bar([a, y0 - 2.9, zz + 1.6], [b, y0 - 2.9, zz + 1.6], 0.09, iron), slab(a, b, y0 - 4.6, y0 - 4.3, zz + 0.3, zz + 1.8, iron);
        for (let x = a; x <= b + 0.1; x += 4) bar([x, y0 - 4.4, zz + 1.6], [x, y0 - 2.9, zz + 1.6], 0.07, iron);
        for (let x = a + 3; x < b; x += 5.5) bar([x, y0 + tall + 0.9, zz - 0.4], [x, y0 + tall + 2.1, zz + 1.4], 0.1, iron), box(x - 0.7, x + 0.7, y0 + tall + 1.8, y0 + tall + 2.5, zz + 0.9, zz + 2.1, c3(0.9, 0.9, 0.86), { glow: c3(3.4, 2.6, 1.5) });
        // The stop's own roof: a colored edge, a row of small lamps under it, a glass back with a map on it.
        box(s0 - 0.2, s1 + 0.2, high + 0.1, high + 0.7, z + 3, z + 3.3, col("#e8735a")), box(s0 - 0.2, s1 + 0.2, high + 0.8, high + 1.05, z - 4.2, z + 3.3, col("#f3e6cc"));
        for (let x = s0 + 1.4; x < s1; x += 3.3) ball(x, high - 0.2, z + 2.4, 0.2, c3(0.95, 0.9, 0.78), { glow: c3(4.4, 2.9, 1.3), dayGlow: c3(0.95, 0.9, 0.78) }, 0);
        S.halos.push({ at: [(s0 + s1) / 2, high - 0.5, z + 2], size: 9, kind: 0, c: c3(0.4, 0.26, 0.1) });
      }
    }
    slab(WALLS ? 4.6 : -9, WALLS ? 13.4 : 9, 1.9, 2.2, z - 1, z + 1, col("#b88a58"));
    if (WALLS) for (const x of [5.4, 12.6]) slab(x - 0.2, x + 0.2, 0.5, 1.9, z - 0.8, z + 0.8, col("#3a414e"));
    // (Houses, the stadium, the hills: field-far.ts.)
    await rest();
    fieldEnd({ T: S.T, halos: S.halos, beams: S.beams, sun: H.sun }, RAMP.garage, RAMP.coil);
    // The garage: three open levels, the ramp round its corner, a rail and heads against the sky on top.
    const { x0, x1, z0: g0, z1: g1 } = RAMP.garage, stone = col("#c9b99c");
    for (let k = 0; k <= 3; k++) {
      slab(x0, x1, k * 11 - 0.2, k * 11 + 1.6, g0, g1, stone, k ? { glow: k === 2 ? c3(0.5, 0.42, 0.26) : c3(0.09, 0.1, 0.13) } : {});
      if (k < 3) for (let i = 0; i <= 8; i++) slab(x0 + (i * (x1 - x0)) / 8 - 0.8, x0 + (i * (x1 - x0)) / 8 + 0.8, k * 11 + 1.6, k * 11 + 11, g1 - 1.6, g1, stone);
      if (k < 3) slab(x0 + 2, x1 - 2, k * 11 + 1.6, k * 11 + 11, g0 + 40, g0 + 42, col("#4a4a52"), { glow: k === 1 ? c3(0.8, 0.62, 0.34) : c3(0.03, 0.035, 0.05) });
    }
    for (let i = 0; i < 44; i++) {
      const [a, y] = [(i / 44) * TAU * 1.5 + 0.6, (i / 44) * 34];
      const [cx, cz] = [RAMP.coil.x, RAMP.coil.z];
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
    for (const x of [80, 120, 160]) S.halos.push({ at: [x, 46, g1 - 20], size: 12, kind: 0, c: c3(0.34, 0.4, 0.52) });
    // (As many throws of the dice as the old hills took: whatever comes after stays where it was.)
    for (let i = 0; i < 18; i++) rnd();
  }

  await rest();
  // ── Ramp Street: the garage near by, the sheds behind the Lot, the rail, the sand and the sea ──
  {
    const { x0, x1, z1: g1 } = RAMP.garage, iron = col("#4a5160"), [w0, w1] = RAMP.walk;
    // Cars standing in the garage, tails out; a yellow bar over each way in; the sign on the coil.
    for (const [i, c] of ["#c8423a", "#f3e6cc", "#1f8f95", "#27324f", "#f0b84a"].entries()) {
      const [x, y] = [x0 + 12 + i * 22, (i % 2) * 11 + 1.6];
      box(x - 3.2, x + 3.2, y + 0.9, y + 2.9, g1 - 17, g1 - 4, col(c));
      box(x - 2.7, x + 2.7, y + 2.9, y + 4.5, g1 - 15, g1 - 7, glass);
      for (const s of [-1, 1]) slab(x + s * 2.4 - 0.4, x + s * 2.4 + 0.4, y + 1.7, y + 2.3, g1 - 4.05, g1 - 3.9, col("#b8322a"), { glow: c3(1.2, 0.14, 0.08) });
    }
    for (let i = 0; i < 8; i++) slab(x0 + 3 + i * 15, x0 + 13 + i * 15, 9.6, 10.1, g1 + 0.1, g1 + 0.4, i % 2 ? YELLOW : col("#20242c"));
    block({ x0, x1, y0: 0, y1: 35, z0: g1 - 60, z1: g1 });
    tube(RAMP.coil.x, RAMP.coil.z, 0, 40, 5.4, 5.4, col("#cbbfa9"), {}, 20);
    G.wall([RAMP.coil.x - 9.4, 11.8, w0 - 0.6], [RAMP.coil.x + 9.4, 11.8, w0 - 0.6], 4.4, W.roof, { cell: 3, glow: c3(2.2, 1.6, 0.9) });
    for (const s of [-1, 1]) bar([RAMP.coil.x + s * 9, 0.5, w0 - 0.8], [RAMP.coil.x + s * 9, 16.4, w0 - 0.8], 0.3, col("#27324f"));
    // (Closed for now: a chain across the way up, a bin beside it.)
    for (let i = 0; i < 9; i++) bar([RAMP.coil.x - 9 + i * 2, 3.6 - Math.sin((i / 9) * Math.PI) * 1.1, w0 + 0.2], [RAMP.coil.x - 7 + i * 2, 3.6 - Math.sin(((i + 1) / 9) * Math.PI) * 1.1, w0 + 0.2], 0.1, YELLOW);
    tube(61.4, w0 + 1.4, 0.5, 3.6, 1, 1.15, col("#1f8f95"), {}, 12);
    // Past the Lot on the right: three low sheds with their shutters, one painted.
    for (const [a, b, tone] of [[144, 178, "#c9b68e"], [178, 206, "#b5695a"], [206, 244, "#6f9c98"]] as const) {
      S.F.wall([b, 0.5, w1 + 0.2], [a, 0.5, w1 + 0.2], 13, L.white, { cell: 4, tint: col(tone) });
      box(a, b, 13.4, 14.2, w1, w1 + 1.4, col("#d6cbb6"));
      for (let x = a + 4; x + 10 < b; x += 13) {
        for (let k = 0; k < 8; k++) slab(x, x + 9.6, 0.6 + k * 1.15, 1.6 + k * 1.15, w1 - 0.12, w1 + 0.2, col(k % 2 ? "#8a93a0" : "#7d8693"));
        slab(x - 0.3, x + 9.9, 9.8, 10.3, w1 - 0.3, w1 + 0.2, col("#27324f"));
      }
      block({ x0: a, x1: b, y0: 0, y1: 14, z0: w1, z1: w1 + 30 });
    }
    // The end of the last shed, nearest the sea, was one bare sheet: a hatch with cloth over it, a downpipe, and boards left leaning there.
    {
      const w = w1 - 0.1;
      slab(234.4, 242.6, 4.2, 9.4, w - 0.25, w, col("#efe6d6"));
      slab(235, 242, 4.8, 8.8, w - 0.3, w - 0.2, col("#27324f"), { glow: c3(1.4, 1.0, 0.55) });
      slab(238.35, 238.65, 4.8, 8.8, w - 0.38, w - 0.28, col("#efe6d6"));
      slab(234, 243, 3.9, 4.3, w - 0.9, w, col("#b5794a"));
      S.F.quad([243.4, 9.7, w - 2.4], [233.6, 9.7, w - 2.4], [233.6, 11.2, w - 0.1], [243.4, 11.2, w - 0.1], L.awnCoral, { cell: 5, k: 1.15 });
      tube(233.4, w - 0.3, 0.5, 13.4, 0.18, 0.18, col("#7d8890"));
      for (const [x, tall, tone, stripe] of [[235.6, 7.4, "#f3e6cc", "#c8423a"], [238.4, 8.2, "#1f8f95", "#f3e6cc"], [241, 6.6, "#f0b84a", "#27324f"]] as const) {
        const half = (tall - 0.5) / 2;
        S.T.add(new THREE.SphereGeometry(1, 14, 10).scale(0.95, half, 0.22), col(tone), at(x, 0.5 + half, w - 1.1));
        slab(x - 0.1, x + 0.1, 1.5, tall - 1, w - 1.36, w - 1.3, col(stripe));
      }
    }
    // The rail at the end, a board, a bench; steps in the middle down to the sand.
    const e = RAMP.x1 - 0.6;
    for (const [z0, z1] of [[w0, -243], [-229, w1]] as const) {
      for (let z = z0; z <= z1 + 0.1; z += (z1 - z0) / 3) bar([e, 0, z], [e, 4.2, z], 0.16, iron);
      for (const y of [2.2, 4.2]) bar([e, y, z0], [e, y, z1], 0.13, iron);
    }
    bar([e, 3.2, -243], [e, 3.2, -229], 0.09, YELLOW);
    for (let i = 0; i < 4; i++) slab(e + 0.6 + i * 1.6, e + 2.2 + i * 1.6, -0.6 - i * 0.5, -0.1 - i * 0.5, -243, -229, col("#c9b68e"));
    for (const z of [-226.6, -219.4]) bar([e - 0.6, 0.5, z], [e - 0.6, 8.6, z], 0.2, col("#8a6a45"));
    G.wall([e - 0.8, 5.4, -227], [e - 0.8, 5.4, -219], 3.24, W.sand, { cell: 3 });
    slab(251, 253, 2.0, 2.25, -221, -215, col("#b88a58"));
    for (const z of [-220, -216]) slab(251.2, 252.8, 0.5, 2, z - 0.2, z + 0.2, iron);
    // The sand: the field on it with flags for corners, two boats, three palms farther along the beach.
    slab(RAMP.x1 + 0.4, RAMP.shore + 4, -2.6, -2.2, -700, 500, col("#e2cfa2"));
    const [f0, f1, s0, s1] = [276, 322, -330, -190];
    for (const [a, b, c2, d] of [[f0, f1, s0, s0 + 0.7], [f0, f1, s1 - 0.7, s1], [f0, f0 + 0.6, s0, s1], [f1 - 0.6, f1, s0, s1], [f0, f1, -260.4, -259.6]] as const) slab(a, b, -2.2, -2.1, c2, d, col("#f6efe2"));
    for (const [i, [x, z]] of ([[f0, s0], [f1, s0], [f0, s1], [f1, s1]] as const).entries()) {
      bar([x, -2.2, z], [x, 5.4, z], 0.12, col("#f3e6cc"));
      S.C.quad([x, 3.4, z], [x, 3.4, z + 2.8], [x, 5.3, z + 2.8], [x, 5.3, z], S.K.pennant, { tint: col(i % 2 ? "#1f8f95" : "#e8735a"), cell: 9, sway: [0.02, 0.4], k: 1.3 });
    }
    for (const [x, z, k] of [[560, -330, 26], [800, -120, 30]] as const) {
      S.C.wall([x, 6, z - k * 0.42], [x, 6, z + k * 0.42], k, S.K.sail, { cell: 30, k: 1.2 });
      S.T.add(chunk(3, 3, k * 0.9, 1), col("#7a4a32"), at(x, 5.4, z));
    }
    for (const [x, z] of RAMP_PALMS) S.palm(x, z, 26 + rnd() * 5, [1.8, rnd() * 3 - 1.5]);
    for (const [x, z, s] of RAMP_LAMPS) S.post(x, z, s);
    for (const [x, z, s] of [[282, -170, 1], [300, -350, 2], [274, -120, 1]] as const) S.palm(x, z, 24 + s * 3, [3, 1]);
    for (const x of [84, 150, 216]) S.slung([x, 19, w1 + 0.4], [x + 6, 18, w0 - 0.2], 3, 12);
    S.slung([128, 20, w1 + 0.4], [120, 20, w0 - 0.2], 2.6, 13, true);
    // A drum on the sand, logs round it; after dark it burns, and that is where they all are.
    tube(288, -224, -2.2, 0.8, 1.1, 1.15, col("#5a3a2a"), { glow: c3(0.5, 0.18, 0.06) }, 12);
    for (const [x, z, a] of [[284.4, -219.6, 0.6], [292.6, -220.4, 2.2], [289.6, -229.4, 1.5]] as const) S.T.add(new THREE.CylinderGeometry(0.55, 0.6, 5, 8).rotateZ(Math.PI / 2).rotateY(a), col("#8a6a45"), at(x, -1.7, z));
    {
      S.halos.push({ at: [288, 2, -224], size: 15, kind: 0, c: c3(1.5, 0.62, 0.18) });
      for (let i = 0; i < 14; i++) S.halos.push({ at: [287.4 + rnd() * 1.2, 0.9, -224.6 + rnd() * 1.2], size: 1.7 + rnd(), kind: 1, rise: 4 + rnd() * 3, c: c3(1.6, 0.6, 0.15) });
      for (let i = 0; i < 12; i++) S.halos.push({ at: [286 + rnd() * 4, 1, -226 + rnd() * 4], size: 0.2, kind: 1, rise: 11 + rnd() * 6, c: c3(2.4, 1.1, 0.3) });
      // (The boat's lamp, and a few across the bay.)
      S.halos.push({ at: [560, 28, -330], size: 7, kind: 0, c: c3(1.0, 0.8, 0.45) });
      for (let i = 0; i < 22; i++) S.halos.push({ at: [2030, 26 + rnd() * 22, -900 + i * 62 + rnd() * 40], size: 13, kind: 0, c: rnd() < 0.7 ? c3(0.7, 0.5, 0.24) : c3(0.4, 0.5, 0.7) });
    }
    // Low hills across the water.
    for (let i = 0; i < 8; i++) S.T.add(new THREE.SphereGeometry(1, 12, 6).scale(70, 50 + rnd() * 60, 240 + rnd() * 160), col("#7f9a9a"), at(2100 + rnd() * 160, 60, -1300 + i * 300));
  }

  await rest();
  // ── the people ──
  const spots: Spot[] = [];
  const who = (id: string) => FIGURES.find((f) => f.id === id)!;
  // (Nobody twice, and by night the same ones as by day: cast.ts. Those who play a scene or run the chalk plays are there first, the others keep off their colors.)
  const cast = new Cast(), playing = SCENES.field(night), told = new Set<string>();
  for (const s of [...SCENES.field(false).spots, ...SCENES.field(true).spots]) if (!s.thing && !told.has(s.look.id + s.look.shirt)) told.add(s.look.id + s.look.shirt), cast.at(s.look, s.x, s.z);
  cast.at(who("twin-a"), ...HOME);
  /** `way`: how they stand (stances.ts), in place of a pose. */
  const stand = (id: string, x: number, y: number, z: number, turn: number, pose?: FigurePose, way?: WayName) => {
    const look = cast.at(id, x, z);
    spots.push({ look, x, y, z, turn, ...(pose ? { pose } : {}), ...(way ? { way } : {}) });
    if (pose !== "walk" && pose !== "carry") S.casters.push({ pole: [x, z], h: 5.6 * look.size, r: 0.75 });
  };
  const R = Math.PI / 2;
  // (And whose they are.)
  stand("mother", -21.4, 0.5, -35, R, "sitB");
  stand("grandpa", -21, 0.5, -40.5, R, "sitB");
  stand("shopkeeper", -18.4, 0.5, -46.4, -R);
  stand("teen", 18, 0.5, -10, R, "fold");
  stand("hooper", 19.4, 0.5, -27, 0.6, "pocket");
  stand("runner", 20.4, 0.5, -34, -R, "sitB");
  // By the gate: the kid who kicks (hands down, looking up after it) and the small one who fetches.
  night ? cast.at("twin-b", -8.4, 14.6) : stand("twin-b", -8.4, 0, 14.6, Math.PI - 0.2, "film");
  night ? cast.at("twin-a", 8.4, -9) : stand("twin-a", 8.4, 0, -9, 2.6, "fold");
  // Two just off the middle, talking (says-streets.ts).
  stand("painter", -7.4, 0, 3, 1.0, undefined, "tells");
  stand("nurse", -4.8, 0, 2, -1.5, undefined, "laughs");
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
  const chain = { ...another(who("fisher"), 41), shirt: "#f07a28", second: "#27324f", night: { shirt: "#f07a28" } };
  spots.push({ look: chain, x: 22.6, y: 0.5, z: -117.6, turn: -R - 0.5, pose: "pocket" });
  S.casters.push({ pole: [22.6, -117.6], h: 5.8, r: 0.75 });
  bar([21.7, 0.5, -116.3], [21.7, 7.4, -116.3], 0.1, col("#f07a28"));
  G.wall([20.6, 6.6, -116.2], [22.8, 6.6, -116.2], 1.2, W.plate, { cell: 3 });
  // At the fence, watching.
  stand("busker", 22.2, 0.5, -128, R, "fence");
  stand("student", 22.2, 0.5, -132, R + 0.2, "fence");
  stand("sunhat", 21.6, 0.5, -78, R, "fold");
  // On the Lot: five who walk through a play, two on the bench.
  const men: [string, number, number, number, string][] = [["hooper", 62, -120, 0.4, "#c8503f"], ["runner", 74, -134, -0.3, "#c8503f"], ["big-man", 80, -118, 0.2, "#c8503f"], ["skater", 92, -140, 2.9, "#1f8f95"]];
  for (const [id, x, z, turn, shirt] of men) {
    const l = another(who(id), 60 + Math.round(x));
    spots.push({ look: { ...l, shirt, shorts: true, head: "short", night: { shirt } }, x, y: 0, z, turn, pose: "pocket" });
    S.casters.push({ pole: [x, z], h: 5.8, r: 0.8 });
  }
  for (const [x, z, turn, id] of [[56, -90, 3.0, "teen"], [100, -170, 0.2, "hooper"]] as const) spots.push({ look: { ...another(who(id), 50 + Math.round(x)), shirt: "#1f8f95", shorts: true, night: { shirt: "#1f8f95" } }, x, y: 0, z, turn, pose: "walk" });
  stand("nurse", F.x0 - 4.2, 0.2, -126, R, "sitB");
  stand("teen", F.x0 - 4.2, 0.2, -130, R + 0.2, "sitA");
  // Ramp Street: two who have just raced to the way up, one who waits for them, three at the rail, a kid with the team's cap.
  stand("runner", 38, 0.5, -252.6, 0.6, "rail");
  stand("teen", 31.6, 0.5, -254.4, 1.2, "fold");
  stand("hooper", 66.4, 0.5, -255, -1.2, "pocket");
  stand("grandpa", 252, 0.5, -218, R, "sitB");
  if (!WALLS) stand("painter", 172, 0.5, -217, Math.PI, "fold");
  stand("student", 92, 0.5, -216.6, R, "walk");
  if (!WALLS) stand("runner", 190, 0.5, -256.4, -R, "walk");
  for (const [id, x, z, turn] of [["busker", 284, -219, 2.3], ["sunhat", 292.4, -219.8, -2.4], ["nurse", 290, -229.6, -0.4]] as const) spots.push({ look: cast.at(id, x, z), x, y: -1.6, z, turn, pose: "sitB" });
  // On the sand, barefoot: six at it.
  for (const [i, [x, z]] of (([[288, -250], [304, -246], [296, -262], [310, -258], [294, -238], [306, -270]] as const).slice(0, WALLS ? 3 : 6)).entries()) spots.push({ look: { ...another(who(["hooper", "skater", "painter", "runner", "big-man", "student"][i]!), 80 + i), shorts: true, shirt: i % 2 ? "#1f8f95" : "#f0b84a", night: { shirt: i % 2 ? "#1f8f95" : "#f0b84a" } }, x, y: -2.2, z, turn: (i * 2.4) % 6.2, pose: i % 3 ? "pocket" : "walk" });
  // By the gate, where one comes in: two who laugh at something and one who waves.
  stand("painter", -8, 0, 20, 1.0, undefined, "tells"), stand("shopkeeper", -5.4, 0, 19, -1.5, undefined, "laughs"), stand("student", 7, 0, 18, -0.25, undefined, "waves");
  // The middle of the road, where nobody was.
  stand("fisher", -7.8, 0, -92, 0.9, undefined, "tells"), stand("sunhat", -5.2, 0, -91, -1.3, undefined, "laughs"), stand("teen", -6, 0, -94.6, -0.2, undefined, "cup");
  stand("big-man", 7.6, 0, -148, -0.7, undefined, "tells"), stand("nurse", 5.2, 0, -147, 1.4, undefined, "laughs");
  stand("busker", -7.2, 0, -196, 1.2, undefined, "shows"), stand("mother", -5, 0, -195.4, -1.4, undefined, "peeks"), stand("runner", -5.8, 0, -198.6, 0.1, undefined, "easy");
  // By the big things near the gate (street-front.ts).
  const glossy = shines() ? new Shine(H) : undefined;
  await streetFront({ ...S, S: glossy }, "field", rest);
  // Down the rest of the road, where nothing stood: cars at the kerb, a second cart, a table set for the game.
  if (WALLS) for (const t of ALONG) (await rest(), one({ ...S, S: glossy }, t, "field"));
  for (const [id, x, y, z, turn, pose] of FRONT_WHO.field) stand(id, x, y, z, turn, pose);
  if (WALLS) {
    // The cart's seller and who buys, one who looks over a car, one behind the counter by the gate.
    stand("shopkeeper", 14, 0.5, -134, -R, "pocket"), stand("nurse", 5.2, 0, -133.2, R - 0.3, "fold"), stand("twin-b", 5.4, 0, -136.4, R + 0.2, "pocket");
    // Two over a car: one tells what he would do with it, the other laughs.
    stand("painter", -14.6, 0.5, -175.2, R - 0.5, undefined, "tells"), stand("hooper", -14.4, 0.5, -178.8, 2.2, undefined, "laughs");
    // Three at the long bench: two sit, one stands before them with the story.
    stand("student", -21.2, 0.5, -126.2, R, "sitB"), stand("grandpa", -21.2, 0.5, -129.8, R - 0.2, "sitB"), stand("runner", -17.6, 0.5, -128.2, -R, undefined, "tells");
    // The stop: one sits, one looks where the tram stays, two read something on a phone together.
    stand("busker", 7.4, 0.5, -257.7, 0, "sitB"), stand("teen", 1.4, 0.5, -255.6, R - 0.2, undefined, "waits");
    stand("skater", 16.6, 0.5, -255.2, -0.9, undefined, "shows"), stand("student", 18.6, 0.5, -254.4, -1.7, undefined, "peeks");
    // Out of the ice shop: a mother and her two.
    stand("mother", -18.4, 0.5, -249.2, 0.7, undefined, "hip"), stand("twin-a", -16.8, 0.5, -246.4, 2.9, "fold"), stand("twin-b", -19.4, 0.5, -246, 2.6, "pocket");
    stand("sunhat", 27.2, 0.5, 34.6, -R, "rail");
  }
  // Those who walk the street.
  stand("student", -17, 0.5, -20, Math.PI, "walk");
  stand("nurse", 18.4, 0.5, -30, Math.PI, "walk");
  stand("painter", -18.6, 0.5, -170, 0, "walk");
  stand("shopkeeper", 17.4, 0.5, -168, 0, "carry");

  const near = (x: number, z: number) => lamps.reduce((b, l, i) => (Math.hypot(l.at[0] - x, l.at[2] - z) / l.r < Math.hypot(lamps[b]!.at[0] - x, lamps[b]!.at[2] - z) / lamps[b]!.r ? i : b), 0);
  const lit = (i: number): PeopleLight => pass.people(lamps[i]!);
  // (strollers.ts: they step round him and each other.)
  let stands: Body2[] = [];
  const stood: [number, number][] = [], room = new Aside((x, z) => free(x, z, [], FIELD_GROUND), () => goers.bodies());
  const goers: Strollers = new Strollers((x, z) => free(x, z, [], FIELD_GROUND), () => stands);
  const goerSpot: number[] = [];
  /** Where those who make room are just now, by their place in `spots`. */
  const feet = new Map<number, [number, number]>();
  const sets = new Map<number, Spot[]>();
  const shown = new Map<number, CityFigures>();
  const swaps: Swap[] = [];
  /** Deep on the Lot or down on the sand: he never gets near them, so they need no body made in full. */
  const beyond = (sp: Spot) => WALLS && ((sp.y ?? 0) < 0 || (sp.x > LOT_AT.fence + 20 && sp.z > RAMP.walk[1]));
  // (What goes on there, street-scenes.ts: in the same batches, but nobody's in the way.)
  const placed = new Map<number, [CityFigures, number]>();
  spots.push(...playing.spots);
  for (const sp of spots) {
    const i = near(sp.x, sp.z);
    (sets.get(i) ?? sets.set(i, []).get(i)!).push(sp);
  }
  for (const [i, list] of sets) {
    await rest();
    const figs = await CityFigures.of(list, lit(i), keep, night, true, rest);
    shown.set(i, figs);
    group.add(figs.group);
    list.forEach((sp, k) => void (sp.play && placed.set(playing.spots.indexOf(sp), [figs, k])));
    list.forEach((sp, k) => void (sp.play || beyond(sp) || swaps.push({ look: sp.look, figs, i: k, box: sp.pose === "carry", pose: sp.pose, way: standsAs(sp) })));
    // (Who stands on the street makes room for him. Who sits, leans on a fence or is by a counter stays: one goes round those.)
    for (const [k, sp] of list.entries()) if (!sp.play && !/^(walk|carry|sit|rail|fence)/.test(sp.pose ?? (sp.way ? "" : sp.look.pose)) && sp.x < LOT_AT.fence && (sp.y ?? 0) >= 0) (feet.set(spots.indexOf(sp), [sp.x, sp.z]), room.add({ figs, i: k, turn: sp.turn, stride: strideOf(sp.look), at: feet.get(spots.indexOf(sp))! }));
    list.forEach((sp, k) => {
      if (sp.pose !== "walk" && sp.pose !== "carry") return;
      const stride = strideOf(sp.look), far = sp.x > 270 ? 14 : sp.x > 40 ? 34 : sp.z < -150 ? 30 : 38;
      goerSpot.push(spots.indexOf(sp));
      goers.add({ figs, i: k, x: sp.x, z: sp.z, turn: sp.turn, far, pace: stride * 0.95, stride, off: rnd() * far });
    });
  }
  /** The three at the tailgate who jump up for a third catch: as they sit now, and how to take them away meanwhile. */
  function tailgate() {
    const at = ([[-21.4, -35], [-21, -40.5], [-18.4, -46.4]] as const).map(([x, z]) => spots.findIndex((s) => s.x === x && s.z === z)).filter((i) => i >= 0);
    return {
      light: lit(night ? near(-20, -40) : 0),
      // (Up they get and out to the kerb, nearer the play, where the camera has them.)
      spots: at.map((i, k) => ({ ...spots[i]!, x: -13.5 - (k % 2) * 1.6, y: 0, z: -45 - k * 4.2, turn: 1.9 })),
      hide: (yes: boolean) => {
        for (const i of at) {
          const where = night ? near(spots[i]!.x, spots[i]!.z) : 0;
          shown.get(where)?.lift(sets.get(where)!.indexOf(spots[i]!), yes ? -40 : (spots[i]!.y ?? 0));
        }
      },
    };
  }
  // A soft dark spot under everybody, one draw.
  let under: THREE.BufferAttribute;
  {
    const [pos, uv, ix]: [number[], number[], number[]] = [[], [], []];
    spots.filter((q) => !q.play).forEach((q, i) => {
      const [r, y] = [1.7 * q.look.size, (q.y ?? 0) + 0.05];
      pos.push(q.x - r, y, q.z + r, q.x + r, y, q.z + r, q.x + r, y, q.z - r, q.x - r, y, q.z - r);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", (under = new THREE.Float32BufferAttribute(pos, 3)));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    const dark = new THREE.Mesh(g, keep(new THREE.MeshBasicMaterial({ map: softDot(keep), color: 0x04060f, transparent: true, opacity: 0.42, depthWrite: false })));
    pass.under(dark);
    dark.renderOrder = -1;
    dark.frustumCulled = false;
    group.add(dark);
  }

  await rest();
  // ── together ──
  const paint = fieldGround();
  await rest();
  group.add(
    await ground(
      {
        walks: [
          { x0: -FIELD_ST.walk, x1: -FIELD_ST.road, z0: RAMP.road[0], z1: 80 },
          { x0: FIELD_ST.road, x1: LOT_AT.fence, z0: RAMP.walk[1], z1: 80 },
          { x0: FIELD_ST.road, x1: RAMP.x1, z0: RAMP.road[1], z1: RAMP.walk[1] },
          { x0: -FIELD_ST.walk, x1: RAMP.x1, z0: RAMP.walk[0], z1: RAMP.road[0] },
          { x0: CARS_AT.x0 - 4, x1: CARS_AT.x1, z0: CARS_AT.z0, z1: CARS_AT.z1 },
        ],
        court: { x0: 0, x1: 0, z0: 0, z1: 0 }, plaza: { x0: 0, x1: 0, z0: 0, z1: 0 }, boards: { x0: 0, x1: 0, z0: 0, z1: 0 }, sand: { x0: 0, x1: 0, z0: 0, z1: 0 }, pits: [],
        casters: S.casters,
        lamps,
        // (Where he comes in, light from the store's window and the sign over the street lies on the road: he stood in the dark there.)
        spills: [{ at: [-7, 27], rx: 14, rz: 13, c: c3(2.7, 1.75, 0.8) }, { at: [2, 38], rx: 13, rz: 11, c: c3(1.5, 1.12, 0.66) }, ...[-114, -148, 10, -17].map((z) => ({ at: [-21, z] as [number, number], rx: 6, rz: 7, c: c3(1.3, 0.8, 0.35) })), ...CARS.map((c) => ({ at: [c.x - Math.sin(c.turn) * 10, c.z - Math.cos(c.turn) * 10] as [number, number], rx: 6, rz: 6, c: c3(1.2, 0.75, 0.35) }))],
        sun: H.sun,
      },
      pass.ground(),
      keep,
      o.aniso,
      rest,
      { area: FIELD_AREA, paint, all: { x0: -900, x1: RAMP.x1, z0: -1300, z1: 120 }, kerbs: (ax: number, az: number, bx: number, bz: number) => (ax === bx && Math.abs(Math.abs(ax) - FIELD_ST.road) < 0.5) || (az === bz && RAMP.road.some((r) => Math.abs(az - r) < 0.5)), wet: wetFor(FIELD_ST.road), way: { edge: FIELD_ST.road, lead: "yards", z0: RAMP.road[1], z1: 70 } },
    ),
    pass.sky(u.t, 3),
    ...S.meshes(keep, u, up?.walls ?? sheet.solid(keep, o.aniso), o.aniso, o.lite, up?.cuts, pass),
    G.mesh(await sheetOf(signs, keep, o.aniso, rest), "solid", keep, u, daylight, "whole"),
  );
  // The sea at the end of Ramp Street: the same water as Coral Street's, turned that way.
  const bay = new THREE.Group();
  bay.add(water({ n: u.n, t: u.t, sun: H.sun, sunC: c3(4, 3, 1.9), tint: daylight.tint, streaks: [{ at: [MOON_SEEN[0] * 6000, MOON_SEEN[2] * 6000], wide: 0.022, c: c3(0.2, 0.25, 0.34) }] }, keep));
  bay.rotation.y = -Math.PI / 2;
  bay.position.set(RAMP.shore - 214, 0, -236);
  group.add(bay);
  // The ring at the gate: breathes, so the eye finds it.
  const ringM = keep(new THREE.MeshBasicMaterial({ color: "#ffc648", transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const ring = new THREE.Mesh(keep(new THREE.RingGeometry(RING.r - 0.75, RING.r - 0.1, 48).rotateX(-Math.PI / 2)), ringM);
  ring.position.set(RING.x, 0.58, RING.z);
  ring.renderOrder = 2;
  group.add(ring);

  // The kid with the ball on the road (street-catch.ts).
  const catching = streetCatch({ crowd: tailgate(), light: lit(night ? near(...HOME) : 0), keep, night, });

  // Two footballs in the air: over the cars, and through the posts.
  const leather = keep(new THREE.MeshBasicMaterial({ color: "#a05a30" }));
  pass.color(leather.color, "#a05a30", "#6a3a22");
  const shape = keep(new THREE.SphereGeometry(0.62, 12, 9).scale(0.62, 0.62, 1.05));
  const balls = [0, 1].map(() => new THREE.Mesh(shape, leather));
  group.add(...balls);
  if (glossy) group.add(glossy.mesh(keep));
  // (What stands blocks, and only that: solids.ts.)
  await takeSolidsSoft(group, FIELD_GROUND, rest, true);
  // (A bench, a board, a palm: each one thing, for when it stands before the camera.)
  await wholes(group, keep, rest, [...parkedOn("field"), ...(WALLS ? ALONG.filter((t) => t.kind === "car" || t.kind === "cart").map(footOf) : [])]);
  await tighten(group, rest), await tighten(catching.group, rest);
  // (After the barriers are taken: the kid and those who jump up are people, not things to walk into.)
  group.add(catching.group);
  const flies = (m: THREE.Mesh, a: V3, b: V3, high: number, k: number, spin: number) => {
    const p = (q: number): V3 => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q + 4 * q * (1 - q) * high, a[2] + (b[2] - a[2]) * q];
    const [n, e] = [p(k), p(Math.min(1, k + 0.02))];
    m.position.set(...n);
    m.lookAt(e[0], e[1], e[2]);
    m.rotateZ(spin);
  };
  /** The two who throw; the kicker and where his ball comes down. */
  const [A1, B1]: [V3, V3] = [[-57, 6.4, -44], [-31, 6.4, -84]];

  const lights = pass.lights([-9, 12, -24]);
  pass.done();
  const rains = pass.rain(group, 24, () => ofWalkers(goers.all, (j) => spots[goerSpot[j]!]?.y ?? 0));
  const play = playing.run((n, on, x = 0, y = 0, z = 0, turn = 0, phase = -1) => {
    const [figs, j] = placed.get(n)!;
    figs.here(j, on);
    if (on) figs.walker(j, x, z, turn, phase), figs.lift(j, y);
  });
  const still = spots.map((q, i) => ({ q, at: feet.get(i) ?? ([q.x, q.z] as [number, number]) })).filter(({ q }) => !q.play && q.pose !== "walk" && q.pose !== "carry");
  stands = still.map(({ at: [x, z] }) => ({ x, z, r: WIDE }));
  const reach = still.map(({ q }) => q.x < LOT_AT.fence || (q.z < RAMP.walk[1] && q.x < RAMP.x1));
  stood.push(...still.filter((_, i) => reach[i]).map((s) => s.at));
  group.add(signpost(...POSTS_AT.field, 0, BOARDS.field, night));
  return {
    group,
    lights,
    you: [1.5, 0, 33, Math.PI],
    stood,
    walkers: () => goers.all.filter((w) => w.x < LOT_AT.fence || (w.z < RAMP.walk[1] && w.x < RAMP.x1)).map((w) => [w.px, w.pz]),
    tick(t) {
      u.t.value = t;
      goers.step(t);
      room.step(t);
      still.forEach(({ at: [x, z] }, i) => ((stands[i]!.x = x), (stands[i]!.z = z)));
      for (const [spot, [x, z]] of feet) {
        const [r, y] = [1.7 * spots[spot]!.look.size, (spots[spot]!.y ?? 0) + 0.05];
        if (under.getX(spot * 4) !== Math.fround(x - r) || under.getZ(spot * 4) !== Math.fround(z + r)) [[-r, r], [r, r], [r, -r], [-r, -r]].forEach(([dx, dz], k) => under.setXYZ(spot * 4 + k, x + dx!, y, z + dz!)), (under.needsUpdate = true);
      }
      play(t);
      rains(t);
      for (const [j, [x, z]] of goers.at().entries()) {
        const spot = goerSpot[j]!;
        const [r, y] = [1.7 * spots[spot]!.look.size, (spots[spot]!.y ?? 0) + 0.05];
        [[-r, r], [r, r], [r, -r], [-r, -r]].forEach(([dx, dz], k) => under.setXYZ(spot * 4 + k, x + dx!, y, z + dz!));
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
    catching,
    swaps,
    counts: { people: spots.length, walls: sheet.used, signs: signs.used },
  };
}
