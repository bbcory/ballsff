/**
 * City · the basketball part of town (Hoops), after the City planner's page part-hoops.md. Two places so far, each a street of its own:
 *   street — from the gate, looking west along Hoops Street: the arch with a real rim hanging in it, today's boss team painted on the side of a
 *            house, the Cage behind its fence under four white lamps, Gym Street turning off, the tram's stop, your team's arena far off.
 *   gym    — from the corner, looking south down Gym Street: court lines worn into the road, the Old Gym with both doors open, Shootaround
 *            with its door rolled up, and at the end the Shore's court on the sand with the bay behind the basket.
 * Nobody can walk here yet. Feet; both streets run toward -z. Scripts only: nothing in the app.
 */
import { folded, pleats, uplit } from "./pleats";
import * as THREE from "three";
import { wholes } from "./whole";
import { BIN, GYM_ST, HOOPS_ST, ladderStands } from "./hoops-walk";
import { bay } from "./coral-water";
import { daylight, whenDark } from "./town-day";
import { takeSolids, takeSolidsSoft } from "./solids";
import { col, dots, roll, type Keep, type Lamp, type Person } from "@/components/park/courts/kit";
import { farShore } from "./corner-far";
import { seaY } from "./corner-ground";
import type { V3 } from "./corner-kit";
import { courtOn, type Slab } from "./hoops-ground";
import { chevrons, middle, word } from "./corner-road";
import { cat } from "./street-bits";
import { gymThings, hoopsThings } from "./street-things";
import { doors, GYM_DOORS, HOOPS_DOORS } from "./street-doors";
import { closeStart } from "./hoops-close";
import { gymFine, hoopsFine } from "./hoops-fine";
import { BOSS } from "./hoops-paint";
import { WALLS } from "./walls";
import { SCENES } from "./street-scenes";
import { chalkFront, FRONT_WHO, parkedOn, streetFront } from "./street-front";
import { Shine, shines } from "./shine";
import { c3, finishPlace, MOON, tools, type Place } from "./hoops-tools";

const R = Math.PI / 2;
const WARM = c3(2.6, 1.7, 0.85);
const COOL = c3(1.6, 1.85, 2.3);
/** Somebody by the street's furniture (street-front.ts: across, up, along, facing) in the order the street's own people are listed. */
const listed = ([id, x, y, z, turn, pose]: (typeof FRONT_WHO)["hoops"][number]) => [id, x, z, turn, y, pose] as Parameters<typeof finishPlace>[1]["figures"][number];

export interface PlaceOptions {
  night: boolean;
  keep: Keep;
  aniso: number;
  live: boolean;
  /** Called between the pieces of the work: whoever builds it while somebody walks lets the page breathe there. */
  rest?: () => Promise<void> | void;
}
const who = (x: number, y: number, z: number, turn: number, shirt: string, legs: string, pose: 0 | 1 | 2, size: number, more: Partial<Person & { play: boolean }> = {}) => ({ x, y, z, turn, shirt: col(shirt), legs: col(legs), k: 0.35, pose, size, ...more });
/** A worn middle line and a crossing or two. */
const dashes = (c: CanvasRenderingContext2D, from: number, to: number) => {
  c.fillStyle = "rgba(240,232,210,0.5)";
  for (let z = from; z > to; z -= 14) c.fillRect(-0.25, z - 7, 0.5, 7);
};
const crossing = (c: CanvasRenderingContext2D, z: number) => {
  c.fillStyle = "rgba(244,238,220,0.82)";
  for (let x = -12.4; x < 13; x += 3.6) c.fillRect(x, z, 1.9, 8);
};

export async function street(o: PlaceOptions): Promise<Place> {
  const { night, keep } = o;
  const rest = o.rest ?? (() => undefined);
  const [cx0, cx1, cz0, cz1] = [27, 81, -112, -46];
  const lamps: Lamp[] = [
    { at: [-13, 12.4, 6], c: WARM.clone().multiplyScalar(1.2), r: 15 },
    { at: [13, 12.4, -34], c: WARM.clone(), r: 15 },
    { at: [-13, 12.4, -84], c: WARM.clone(), r: 15 },
    { at: [13, 12.4, -150], c: WARM.clone(), r: 15 },
    { at: [36, 34, -58], c: COOL.clone().multiplyScalar(1.5), r: 34 },
    { at: [36, 34, -100], c: COOL.clone().multiplyScalar(1.5), r: 34 },
    { at: [68, 34, -78], c: COOL.clone().multiplyScalar(1.3), r: 34 },
    // (The mural is washed from below.)
    { at: [-19, 2, -40], c: c3(2.4, 1.7, 0.9), r: 17 },
    { at: [-19, 2, -58], c: c3(2.4, 1.7, 0.9), r: 17 },
    { at: [-19, 2, -76], c: c3(2.4, 1.7, 0.9), r: 17 },
    { at: [0, 18, -14], c: c3(1.3, 0.8, 0.45), r: 15 },
    { at: [24, 12, -46], c: c3(2.2, 0.75, 0.45), r: 11 },
  ];
  const k = tools({ night, rnd: roll(411), lamps });
  const { F, C, G, L, K, M, box, tube, bar, ball, block, mid, flats, ledge, slab, post, palm, fence, leaf, hoop, flood, slung, halos, casters } = k;
  const STONE = col("#e6dccb");
  const iron = col("#24506a");

  // ── the gate ──
  const gz = -14;
  // (Its cat, up on the left footing.)
  cat({ bar, ball }, [-16.4, 3.2, gz + 1.75], 0.5);
  await rest();
  for (const s of [-1, 1]) {
    box(s * 17 - 2.1, s * 17 + 2.1, 0.5, 3.2, gz - 2.1, gz + 2.1, STONE);
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) tube(s * 17 + dx, gz + dz, 3.2, 21, 0.24, 0.2, iron);
    for (let y = 3.6; y < 20; y += 3.4)
      for (const dz of [-1, 1]) {
        bar([s * 17 - 1, y, gz + dz], [s * 17 + 1, y + 3.4, gz + dz], 0.1, iron);
        bar([s * 17 + 1, y, gz + dz], [s * 17 - 1, y + 3.4, gz + dz], 0.1, iron);
      }
    block({ x0: s * 17 - 1.2, x1: s * 17 + 1.2, y0: 0, y1: 21, z0: gz - 1.2, z1: gz + 1.2 });
    casters.push({ pole: [s * 17, gz], h: 21, r: 1.2 });
  }
  const crown = (u: number, up: number): V3 => [-18 + 36 * u, 20.4 + up + Math.sin(Math.PI * u) * 4.2, gz];
  await rest();
  for (let i = 0; i < 12; i++) {
    for (const dz of [-1, 1]) {
      const [a, b] = [crown(i / 12, 0), crown((i + 1) / 12, 0)];
      bar([a[0], a[1], gz + dz], [b[0], b[1], gz + dz], 0.24, iron);
      const [c, d] = [crown(i / 12, 3), crown((i + 1) / 12, 3)];
      bar([c[0], c[1], gz + dz], [d[0], d[1], gz + dz], 0.24, iron);
      bar([a[0], a[1], gz + dz], [d[0], d[1], gz + dz], 0.1, iron);
      bar([c[0], c[1], gz + dz], [b[0], b[1], gz + dz], 0.1, iron);
    }
    if (i % 2 === 0) ball(crown((i + 0.5) / 12, 3.5)[0], crown((i + 0.5) / 12, 3.5)[1], gz, 0.3, k.paleBulb, { glow: k.bulb, dayGlow: k.paleBulb }, 0);
  }
  await rest();
  G.wall([-10, 21, gz + 1.5], [10, 21, gz + 1.5], 4.7, M.hoops, { cell: 5, tint: c3(1.9, 1.75, 1.6), glow: c3(2.6, 1.8, 1.1) });
  // (And a face of its own for whoever looks back: the one face read mirrored from behind.)
  G.wall([10, 21, gz - 1.5], [-10, 21, gz - 1.5], 4.7, M.hoops, { cell: 5, tint: c3(1.9, 1.75, 1.6), glow: c3(2.6, 1.8, 1.1) });
  halos.push({ at: [0, 23, gz + 2], size: 20, kind: 0, c: c3(0.5, 0.24, 0.1) });
  // The rim that hangs in the middle of it, on four chains, for whoever can get up there.
  // (Higher than a rim is played at: walked under, it came down across the top of an upright picture.)
  const [ry, rr2] = [13.5, 0.95];
  await rest();
  k.T.add(new THREE.TorusGeometry(rr2, 0.09, 6, 18).rotateX(R), col("#e8532a"), new THREE.Matrix4().makeTranslation(0, ry, gz));
  await rest();
  for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) bar([dx * rr2, ry, gz + dz * rr2], [dx * 2.6, 23.2, gz + dz], 0.045, col("#c9cdd2"));
  C.wall([-rr2, ry - 1.7, gz], [rr2, ry - 1.7, gz], 1.7, K.net, { cell: 9, sway: [0.1, 0.1], k: 1.3 });
  C.wall([0, ry - 1.7, gz + rr2], [0, ry - 1.7, gz - rr2], 1.7, K.net, { cell: 9, sway: [0.1, 0.1], k: 1.3 });

  // (One of the two just got it up there.)
  if (!night) ball(0.5, ry + 1.5, gz + 0.4, 0.42, col("#e8803a"), {}, 1);

  // ── the left side: flats with a shut shop under them, then the wall ──
  const flat = (a: V3, b: V3, tall: number, plain: typeof L.brickPlain, bays: typeof L.brickBay, warm: number, floors: number, n: number) => {
    F.wall([a[0], 0.5, a[2]], [b[0], 0.5, b[2]], 13, plain, { cell: 4 });
    flats([a[0], 0, a[2]], [b[0], 0, b[2]], 13.5, floors, tall, n, bays, warm);
    ledge([a[0], 0, a[2]], [b[0], 0, b[2]], 13.1, 13.7, 0, 0.6, STONE);
    ledge([a[0], 0, a[2]], [b[0], 0, b[2]], 13.5 + floors * tall, 14.9 + floors * tall, 0, 0.9, STONE);
  };
  await rest();
  flat([-24, 0, 40], [-24, 0, -24], 10.5, L.coralPlain, L.coralBay, 0.5, 3, 6);
  block({ x0: -70, x1: -24, y0: 0, y1: 46, z0: -24, z1: 40 });
  await rest();
  G.wall([-23.8, 0.5, 10], [-23.8, 0.5, -3], 9, M.shutter, { cell: 4 });
  await rest();
  for (const [i, z] of [-7, -10.2, -13.4, -16.6].entries()) F.wall([-23.75, 3.2, z], [-23.75, 3.2, z - 2.7], 4, L.posters[i % 6]!, { cell: 9 });
  if (WALLS) {
    // What makes the blank stretch somebody's: a side door under its lamp, two big bills higher up, a bike left there.
    slab(-23.95, -23.6, 0.5, 8.6, 12.2, 16.4, col("#d9cdb8"));
    slab(-23.95, -23.5, 0.5, 8.1, 12.7, 15.9, col("#1f6f74"));
    for (const [y0, y1] of [[1.2, 3.6], [4.4, 7.4]] as const) slab(-23.5, -23.44, y0, y1, 13.2, 15.4, col("#2a8a8c"));
    slab(-23.5, -23.3, 4, 4.3, 13, 13.35, col("#f0b84a"));
    slab(-23.95, -23.2, 9.6, 9.75, 14.1, 14.5, col("#23302f"));
    slab(-23.5, -23.05, 8.95, 9.6, 13.95, 14.65, col("#f6e2b0"), { glow: c3(7, 5, 2.4), dayGlow: c3(0.5, 0.45, 0.3) });
    for (const [i, z] of [-5.5, -12.5].entries()) F.wall([-23.72, 8, z], [-23.72, 8, z - 5.6], 4.8, L.posters[(i + 3) % 6]!, { cell: 9 });
    const [bx, bz] = [-23, 5.5];
    for (const z of [bz - 1.5, bz + 1.5]) k.T.add(new THREE.TorusGeometry(1.15, 0.11, 5, 16).rotateY(R), col("#1b1e24"), new THREE.Matrix4().makeTranslation(bx, 1.65, z));
    for (const [a, b] of [[[1.65, -1.5], [2.7, -0.5]], [[2.7, -0.5], [1.5, 0.1]], [[1.5, 0.1], [1.65, -1.5]], [[2.7, -0.5], [2.8, 0.9]], [[2.8, 0.9], [1.5, 0.1]], [[3.2, 1.05], [1.65, 1.5]], [[2.7, -0.5], [3.15, -0.7]]] as const)
      bar([bx, a[0], bz + a[1]], [bx, b[0], bz + b[1]], 0.09, col("#e8532a"));
    slab(bx - 0.18, bx + 0.18, 3.1, 3.3, bz - 1.05, bz - 0.35, col("#1b1e24"));
  }
  await rest();
  for (let i = 0; i < 6; i++) if (i % 2) ledge([-24, 0, 40 - i * 10.6], [-24, 0, 40 - i * 10.6 - 7.4], 24, 24.4, 0, 2.4, col("#5a4a42"));
  // Today's boss team, as big as a house. A lamp on a short arm over each of them would be too much: three in the ground do it.
  F.wall([-24, 0, -30], [-24, 0, -31], 30, L.brickPlain, { cell: 6 });
  await rest();
  F.wall([-70, 0, -30], [-24, 0, -30], 34, L.brickPlain, { cell: 6 });
  await rest();
  G.wall([-24, 3, -31], [-24, 3, -97], 26, M.boss, { cell: 3 });
  await rest();
  F.wall([-24, 0.5, -31], [-24, 0.5, -97], 2.5, k.sub(L.brickPlain, 0, 1, 0, 0.3), { cell: 4 });
  await rest();
  F.wall([-24, 29, -31], [-24, 29, -97], 5, k.sub(L.brickPlain, 0, 1, 0, 0.4), { cell: 5 });
  ledge([-24, 0, -30], [-24, 0, -97], 34, 35, 0, 0.8, STONE);
  await rest();
  F.wall([-24, 0, -97], [-70, 0, -97], 34, L.brickPlain, { cell: 6 });
  block({ x0: -70, x1: -24, y0: 0, y1: 35, z0: -97, z1: -30 });
  await rest();
  for (const z of [-40, -58, -76]) {
    slab(-19.7, -18.3, 0.5, 1.2, z - 0.8, z + 0.8, col("#2b2f36"));
    slab(-19.6, -18.4, 1.2, 1.26, z - 0.7, z + 0.7, k.paleBulb, { glow: c3(7, 5, 2.4), dayGlow: c3(0.6, 0.58, 0.5) });
    halos.push({ at: [-19, 1.6, z], size: 6, kind: 0, c: c3(0.9, 0.6, 0.26) });
  }
  // The painter's ladder and tins stay by day: the wall is new since this morning.
  ladderStands(!night);
  if (!night) {
    for (const d of [0, 1.6]) bar([-19.6, 0.5, -88 - d], [-23.6, 16, -88 - d], 0.12, col("#d9c08a"));
    for (let i = 1; i < 10; i++) bar([-19.6 - i * 0.4, 0.5 + i * 1.55, -88], [-19.6 - i * 0.4, 0.5 + i * 1.55, -89.6], 0.08, col("#d9c08a"));
    for (const [x, z, c] of [[-18.4, -86, BOSS.a], [-17.6, -87.4, "#e9b44a"], [-19, -84.8, "#20242c"]] as const) tube(x, z, 0.5, 1.7, 0.55, 0.55, col(c));
  }

  // Gym Street turns off here; on its far corner the next house, cream, with a corner shop's cloth.
  flat([-24, 0, -132], [-24, 0, -200], 11, L.creamBay[0]!, L.creamBay, 0.4, 2, 5);
  await rest();
  F.wall([-70, 0.5, -132], [-24, 0.5, -132], 13, L.creamBay[0]!, { cell: 5 });
  await rest();
  flats([-70, 0, -132], [-24, 0, -132], 13.5, 2, 11, 4, L.creamBay, 0.4);
  await rest();
  k.awning([-24, 12.4, -134], [-24, 12.4, -160], [5.5, 0, 0], 2.6, L.awnTeal);
  block({ x0: -70, x1: -24, y0: 0, y1: 36, z0: -200, z1: -132 });
  tube(-15.6, -127, 0.5, 11, 0.14, 0.14, col("#8a9096"));
  await rest();
  G.wall([-19.8, 9.5, -126.8], [-15.6, 9.5, -126.8], 1.1, M.streetA, { cell: 9, glow: c3(0.3, 0.3, 0.3) });
  await rest();
  G.wall([-15.5, 10.7, -122.8], [-15.5, 10.7, -127], 1.1, M.streetB, { cell: 9 });

  // ── the right side: a house, the place where one waits, the Cage ──
  F.wall([30, 0, -8], [30, 0, 40], 13.5, L.brickPlain, { cell: 4 });
  await rest();
  flats([30, 0, -8], [30, 0, 40], 13.5, 2, 10.5, 4, L.brickBay, 0.5);
  await rest();
  F.wall([70, 0, -8], [30, 0, -8], 36, L.brickPlain, { cell: 6 });
  ledge([30, 0, -8], [30, 0, 40], 34.5, 36, 0, 0.9, STONE);
  block({ x0: 30, x1: 70, y0: 0, y1: 36, z0: -8, z1: 40 });
  // "Got next?": a bench, its board, a water tap, a bin.
  slab(38.4, 46.8, 1.9, 2.2, -39, -37.2, col("#b5794a"));
  slab(38.4, 46.8, 2.7, 4, -39.3, -39.05, col("#b5794a"));
  await rest();
  for (const x of [39.2, 46]) slab(x - 0.2, x + 0.2, 0.5, 4, -39.2, -37.4, col("#2b2f36"));
  await rest();
  G.wall([40.2, 5.4, -39.4], [45, 5.4, -39.4], 2.9, M.next, { cell: 9 });
  await rest();
  for (const x of [40.4, 44.8]) tube(x, -39.6, 0.5, 8.2, 0.09, 0.09, col("#2b2f36"));
  tube(BIN.x, BIN.z, 0.5, 3.6, 0.7, 0.55, col("#3f6b57"));
  // The Cage: high wire, white poles, the letters lit over its front, the boss's board by the gate.
  const T18 = 18;
  await rest();
  fence([cx0, 0.5, cz1], [cx1, 0.5, cz1], T18);
  await rest();
  fence([cx0, 0.5, -86], [cx0, 0.5, cz1], T18);
  await rest();
  fence([cx0, 0.5, cz0], [cx0, 0.5, -94], T18);
  await rest();
  fence([cx1, 0.5, cz0], [cx0, 0.5, cz0], T18);
  // (The gate stands open into the street.)
  bar([cx0, 0.5, -94], [cx0, 12, -94], 0.2, k.steel);
  bar([cx0, 0.5, -86], [cx0, 12, -86], 0.2, k.steel);
  bar([cx0, 12, -94], [cx0, 12, -86], 0.2, k.steel);
  await rest();
  leaf([cx0 - 6.4, 0.5, -95.6], [cx0, 0.5, -94], 12);
  await rest();
  G.wall([cx0 + 1, 12.6, cz1 + 0.5], [cx0 + 21, 12.6, cz1 + 0.5], 5.4, M.cage, { cell: 6, tint: c3(1.8, 1.7, 1.6), glow: c3(5.4, 1.7, 0.9) });
  box(cx0 + 0.8, cx0 + 21.2, 12.4, 18.2, cz1 - 0.1, cz1 + 0.4, col("#14161f"));
  halos.push({ at: [cx0 + 11, 15.4, cz1 + 1.4], size: 26, kind: 0, c: c3(0.55, 0.13, 0.05) });
  await rest();
  G.wall([cx0 - 0.25, 4, -83], [cx0 - 0.25, 4, -71], 6, M.cageBoard, { cell: 6, glow: c3(1.5, 1.4, 1.3) });
  await rest();
  G.wall([cx0 + 2, 3.6, cz1 + 0.3], [cx0 + 12, 3.6, cz1 + 0.3], 5, M.cageBoard, { cell: 6, glow: c3(1.3, 1.2, 1.1) });
  // (The court keeper's bucket, upside down.)
  tube(24.6, -98, 0.5, 1.95, 0.95, 0.75, col("#8b98a0"));
  await rest();
  hoop((cx0 + cx1) / 2, cz0 + 5, 1);
  await rest();
  hoop((cx0 + cx1) / 2, cz1 - 5, -1);
  // (At night the light stands in it like water: seen from the Square, it is the one white thing in the part.)
  for (const [x, z, sz] of [[40, -62, 46], [66, -70, 46], [48, -96, 46], [30, -74, 30]] as const) halos.push({ at: [x, 11, z], size: sz, kind: 0, c: c3(0.2, 0.24, 0.32) });
  await rest();
  for (const [x, z] of [[cx0 + 1, cz1 - 1], [cx0 + 1, cz0 + 1], [cx1 - 1, cz1 - 1], [cx1 - 1, cz0 + 1]] as const) flood(x, z, 38, (cx0 + cx1) / 2, (cz0 + cz1) / 2, 19);
  // Behind it the back of a street: brick, stairs, a tank.
  F.wall([84, 0, -126], [84, 0, -40], 40, L.brickPlain, { cell: 7 });
  await rest();
  flats([83.9, 0, -124], [83.9, 0, -44], 14, 2, 11, 6, L.brickBay, 0.6);
  await rest();
  F.wall([84, 0, -40], [150, 0, -40], 40, L.brickPlain, { cell: 8 });
  block({ x0: 84, x1: 150, y0: 0, y1: 40, z0: -126, z1: -40 });
  tube(98, -76, 43, 51, 4, 4, col("#8a5a44"));
  await rest();
  k.T.add(new THREE.ConeGeometry(4.4, 2.6, 10), col("#6d4a35"), new THREE.Matrix4().makeTranslation(98, 52.3, -76));
  // Past the Cage, looking out sideways, the ground ran bare to the sky: the Ring Line on its bank, a street of
  // low houses behind it and a water tower. Far and calm.
  if (WALLS) {
    slab(90, 99, 0, 4, -40, 110, col("#8d8578"));
    for (const x of [92.2, 96.4]) bar([x, 4.35, -40], [x, 4.35, 110], 0.22, col("#3a3f48"));
    for (let z = -38; z < 110; z += 6) slab(91, 97.6, 4, 4.2, z, z + 1.6, col("#6f5a45"));
    for (let z = -40; z <= 110; z += 10) tube(89.6, z, 0.5, 4.6, 0.14, 0.14, col("#6a7078"));
    bar([89.6, 4.5, -40], [89.6, 4.5, 110], 0.1, col("#6a7078"));
    const looks = [
      [L.coralPlain, L.coralBay, 30],
      [L.creamBay[0]!, L.creamBay, 24],
      [L.brickPlain, L.brickBay, 34],
      [L.coralPlain, L.coralBay, 24],
      [L.creamBay[0]!, L.creamBay, 30],
    ] as const;
    for (const [i, [plain, bays, h]] of looks.entries()) {
      const [z0, z1] = [-50 + i * 33, -50 + i * 33 + 31];
      F.wall([114, 0, z0], [114, 0, z1], h - 10.5, plain, { cell: 9 });
      await rest();
      flats([114, 0, z0], [114, 0, z1], h - 10.5, 1, 10.5, 3, bays, 0.5);
      F.wall([140, 0, z0], [114, 0, z0], h, plain, { cell: 12 });
      slab(113.3, 140, h, h + 1.2, z0 - 0.4, z1 + 0.4, col("#e6dccb"));
    }
    for (const [dx, dz] of [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]] as const) tube(122 + dx, -4 + dz, 24, 44, 0.4, 0.4, col("#3a3f48"));
    tube(122, -4, 44, 54, 6, 6, col("#8a5a44"));
    k.T.add(new THREE.ConeGeometry(6.6, 3.8, 10), col("#6d4a35"), new THREE.Matrix4().makeTranslation(122, 55.9, -4));
    block({ x0: 114, x1: 140, y0: 0, y1: 34, z0: -50, z1: 113 });
  }
  // Further on: the lot nobody has built on, with its sign; the tram's stop with old arena seats.
  fence([26, 0.5, -186], [26, 0.5, -126], 6);
  await rest();
  fence([26, 0.5, -126], [80, 0.5, -126], 6);
  await rest();
  G.wall([28, 5, -125.4], [40, 5, -125.4], 9, M.asks, { cell: 9, glow: c3(1.2, 1.1, 0.9) });
  await rest();
  for (const x of [29, 39]) tube(x, -125.8, 0.3, 14.4, 0.16, 0.16, k.steel);
  const sx = 16;
  await rest();
  for (const [x, z] of [[sx, -140], [sx + 5, -140], [sx, -156], [sx + 5, -156]] as const) tube(x, z, 0.5, 10, 0.14, 0.14, col("#1f8f95"));
  box(sx - 1, sx + 6, 10, 10.6, -157, -139, col("#1f8f95"));
  await rest();
  G.wall([sx - 1, 10.7, -138.9], [sx + 6, 10.7, -138.9], 2.2, M.tramHoops, { cell: 9, glow: c3(2, 2, 2) });
  await rest();
  for (let i = 0; i < 5; i++) {
    slab(sx + 3, sx + 4.8, 1.7, 2.1, -142.6 - i * 2.6, -140.6 - i * 2.6, col("#b3261e"));
    slab(sx + 4.6, sx + 4.9, 2.1, 4.2, -142.6 - i * 2.6, -140.6 - i * 2.6, col("#b3261e"));
  }

  // ── far off: the arena over the roofs, low houses, the hills behind ──
  for (let i = 0; i < 20; i++) {
    const at = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, -560 + Math.sin(a) * r * 0.62];
    const [a, b] = [(i / 20) * Math.PI * 2, ((i + 1) / 20) * Math.PI * 2];
    const u = (i % 5) / 5;
    G.quad(at(b, 176, 0), at(a, 176, 0), at(a, 192, 84), at(b, 192, 84), k.sub(M.arena, u, u + 0.2), { cell: 90, glow: c3(2.6, 2.2, 1.5) });
    G.quad(at(b, 192, 84), at(a, 192, 84), at(a, 60, 112), at(b, 60, 112), k.sub(M.arena, 0, 0.1, 0.93, 0.99), { cell: 90 });
  }
  for (const x of [-170, -60, 70, 170]) halos.push({ at: [x, 92, -450], size: 60, kind: 0, c: c3(0.4, 0.46, 0.6) });
  // The arena, straight ahead at the end of the street. As a landmark: a cream roof edge, a glass front with the light on inside, steps, flags and two banners (a step paler, being far).
  const pale = (hex: string, by = 0.45) => col(hex).lerp(col("#99b8e0"), by);
  const round = (top: number, bottom: number, y0: number, y1: number, c: THREE.Color, more: Parameters<typeof k.T.add>[3] = {}, from = 0, arc = Math.PI * 2) =>
    k.T.add(new THREE.CylinderGeometry(top, bottom, y1 - y0, arc < 6 ? 22 : 40, 1, true, from, arc), c, new THREE.Matrix4().compose(new THREE.Vector3(0, (y0 + y1) / 2, -560), new THREE.Quaternion(), new THREE.Vector3(1, 1, 0.62)), more);
  const rim = (r: number, a: number, y: number): V3 => [Math.sin(a) * r, y, -560 + Math.cos(a) * r * 0.62];
  round(198, 196, 83, 90, pale("#f3e6cc", 0.25));
  // (A ring of light along the roof edge after dark.)
  round(199.5, 199.5, 89, 92.5, pale("#f3e6cc", 0.2), { glow: c3(5.5, 3.8, 1.6), dayGlow: c3(1.0, 0.92, 0.78) });
  // Glass in three heights, a third less bright toward the ground, so the ring of light on the roof wins.
  const front = (y: number) => 178.5 + ((y - 7) / 39) * 8;
  for (const [y0, y1, lit] of [[7, 19, 0.66], [19, 32, 0.82], [32, 46, 1]] as const)
    round(front(y1), front(y0), y0, y1, pale("#ffd690", 0.15), { glow: c3(1.25 * lit, 0.78 * lit, 0.32 * lit), dayGlow: c3(1.0, 0.7 + 0.08 * lit, 0.3) }, -1.15, 2.3);
  // People inside, dark against the light, on each of the three floors.
  for (let i = 0; i < 33; i++) {
    const floor = [7, 21.2, 34.2][i % 3]!;
    const tall = 6 + ((i * 7) % 4) * 0.5;
    const [x, , z] = rim(front(floor + 4) + 1.8, -0.62 + i * 0.038 + Math.sin(i * 5.3) * 0.016, 0);
    slab(x - 1.3, x + 1.3, floor, floor + tall, z - 0.2, z + 0.2, pale("#27324f", 0.15));
    slab(x - 0.8, x + 0.8, floor + tall + 0.3, floor + tall + 2.1, z - 0.2, z + 0.2, pale("#27324f", 0.15));
  }
  round(188.5, 187.5, 46, 49.5, pale("#f3e6cc", 0.25), {}, -1.2, 2.4);
  // Depth, so it is no flat sheet: deep fins standing out from the glass and leaning out with the roof, a lip on the roof's edge the sun
  // catches, and over the doors a canopy that throws its shade with the light under it.
  for (const t of [-0.94, -0.58, -0.2, 0.2, 0.58, 0.94]) {
    const [x, y, z] = rim(189, t, 45);
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.atan(13 / 76), Math.atan2(Math.sin(t) * 0.62, Math.cos(t)), 0, "YXZ"));
    k.T.add(new THREE.BoxGeometry(4.6, 77, 22), pale("#f3e6cc", 0.1), new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), turn, new THREE.Vector3(1, 1, 1)));
  }
  // The bowl over the glass folded like a fan, a lit side and a shady side to each fold; its foot in teal; over it the roof's edge, tilted up into the sun.
  const bowl = { x: 0, z: -560, flat: 0.62 };
  k.T.add(pleats(bowl, -1.3, 1.3, 22, [52, 83], [189, 194], 11), pale("#f3e6cc", 0.2), undefined, { dayGlow: folded(pale("#e2c79a", 0.16), pale("#a3a5ae", 0.24), 0.76, 52, 26), glow: uplit(c3(0.16, 0.95, 1.0), 50, 34) });
  round(200, 192, 48.5, 53, pale("#1f8f95", 0.1), { glow: c3(0.3, 1.5, 1.5) }, -1.3, 2.6);
  round(196, 206, 83, 93, pale("#fff0d0", 0.03), { dayGlow: c3(1.5, 1.28, 0.92), glow: c3(1.5, 1.05, 0.55) }, -1.6, 3.2);
  round(206, 204, 80, 83.2, pale("#27324f", 0.2), { glow: c3(0.03, 0.05, 0.08) }, -1.6, 3.2);
  // (Three lights turned to the sky: something is on tonight.)
  for (const [x, lean, c] of [[-120, -90, c3(0.05, 0.13, 0.14)], [0, 24, c3(0.12, 0.1, 0.06)], [120, 100, c3(0.05, 0.13, 0.14)]] as const) k.beams.push({ from: [x, 96, -520], to: [x + lean, 420, -560], r0: 3, r1: 34, c });
  slab(-31, 31, 24, 27.5, -446, -430, pale("#f3e6cc", 0.15));
  slab(-31, 31, 23.3, 24, -445.6, -430.4, pale("#27324f", 0.2), { glow: c3(2.6, 1.7, 0.7), dayGlow: c3(1.3, 0.98, 0.55) });
  for (const x of [-29, -9, 9, 29]) slab(x - 0.9, x + 0.9, 7, 23.3, -433, -431, pale("#27324f", 0.25));
  // (Its floors and posts in dark steel, so it reads as windows and not as a wall.)
  for (const [y, r] of [[19, 180.9], [32, 183.5]] as const) round(r + 0.9, r + 0.6, y, y + 2.2, pale("#27324f", 0.3), {}, -1.15, 2.3);
  for (let a = -1.15; a <= 1.16; a += 0.115) bar(rim(179.5, a, 7), rim(187.5, a, 46), 0.7, pale("#27324f", 0.3));
  for (const [y, z] of [[0, -436], [2.4, -440], [4.8, -444]] as const) slab(-38, 38, y, y + 2.4, z - 6, z, pale("#cfc6b4"));
  // Its doors at the head of the steps, lit from inside, and the forecourt from the street up to them.
  for (const x of [-18, 0, 18]) {
    slab(x - 6.5, x + 6.5, 7.2, 22, -449, -445.6, pale("#27324f", 0.2));
    k.T.add(new THREE.BoxGeometry(9, 12, 0.6), pale("#ffd690", 0.1), new THREE.Matrix4().makeTranslation(x, 13.2, -445.4), { glow: c3(3.0, 1.9, 0.8), dayGlow: c3(1.2, 0.95, 0.6) });
  }
  slab(-30, 30, -0.35, 0.02, -440, -190, pale("#b9ae9c", 0.15));
  for (let i = 0; i < 7; i++) {
    const [x, y, z] = rim(190, -1.2 + i * 0.4, 90);
    bar([x, y, z], [x, y + 13, z], 1.6, pale("#e8e4da", 0.2), 1.1, c3(0.8, 0.66, 0.42));
    slab(x, x + 15, y + 2.4, y + 12.5, z - 0.2, z + 0.2, pale(i % 2 ? "#1f8f95" : "#e8735a", 0.2), { glow: i % 2 ? c3(0.05, 0.3, 0.32) : c3(0.42, 0.14, 0.09) });
  }
  for (const [a, c] of [[-0.3, "#1f8f95"], [0.3, "#e8735a"]] as const) {
    const [x, , z] = rim(209, a, 0);
    slab(x - 10, x + 10, 24, 80, z - 0.4, z + 0.4, pale(c, 0.2), { dayGlow: col(c), glow: col(c).multiplyScalar(0.75) });
    slab(x - 10, x + 10, 60, 68, z - 0.6, z + 0.6, pale("#f3e6cc", 0.2));
  }
  await rest();
  // Houses in front of it and beside: each its own colour (warm in the sun, cool in the shade), a cornice, now and then a water tank.
  let nth = 0;
  const far = (x0: number, x1: number, z: number, h: number, i: number, deep = 40) => {
    const step = z > -260 ? 0.08 : z > -450 ? 0.25 : 0.45;
    const warm = ["#e6c9a8", "#d8765c", "#c9a060"][nth % 3]!, cool = ["#7f9aa6", "#3f8a8e", "#8b93a8"][(nth + 1) % 3]!;
    const tint = new THREE.Color(1, 1, 1).lerp(new THREE.Color(warm), 0.55);
    F.wall([x0, 0, z], [x1, 0, z], h, L.farBlock[i % 2]!, { cell: 40, glow: c3(2.4, 2.0, 1.4), tint });
    F.wall([x1, 0, z], [x1, 0, z - deep], h, L.farBlock[(i + 1) % 2]!, { cell: 40, glow: c3(2.4, 2.0, 1.4), tint: new THREE.Color(1, 1, 1).lerp(new THREE.Color(cool), 0.7) });
    slab(x0 - 1.4, x1 + 1.4, h, h + 2.2, z - deep, z + 1.4, pale(nth % 2 ? "#f3e6cc" : "#a5533c", step));
    slab(x0 + 2, x0 + (x1 - x0) * 0.45, h + 2.2, h + 6, z - deep * 0.7, z - 4, pale(cool, step));
    if (nth % 3 === 0) {
      const [tx, tz] = [x1 - 9, z - 10];
      for (const dx of [-3, 3]) bar([tx + dx, h + 2, tz], [tx + dx, h + 9, tz], 1.2, pale("#6a6c72", step));
      k.T.add(new THREE.CylinderGeometry(5, 5, 9, 10), pale("#8a5a44", step), new THREE.Matrix4().makeTranslation(tx, h + 13.5, tz));
      k.T.add(new THREE.ConeGeometry(5.6, 3.4, 10), pale("#6d4a35", step), new THREE.Matrix4().makeTranslation(tx, h + 19.7, tz));
    }
    nth++;
  };
  await rest();
  // (None of them in the way: the street runs straight at the arena's doors.)
  far(-150, -104, -230, 44, 0);
  await rest();
  far(-138, -100, -300, 34, 1);
  await rest();
  far(100, 136, -240, 30, 1);
  await rest();
  far(118, 154, -292, 24, 0);
  await rest();
  far(160, 198, -236, 38, 1);
  await rest();
  far(-330, -250, -520, 96, 0, 70);
  // (The lot with the fences has a floor: they stood on nothing seen from far off.)
  slab(26.6, 84, -0.3, 0.45, -188, -126, col("#a48f72"));
  const hill = (x: number, z: number, w: number, h: number, d: number, c: string) => k.T.add(new THREE.IcosahedronGeometry(1, 2), col(c), new THREE.Matrix4().compose(new THREE.Vector3(x, -10, z), new THREE.Quaternion(), new THREE.Vector3(w, h, d)));
  await rest();
  hill(-700, -2600, 1100, 230, 400, "#34605a");
  await rest();
  hill(900, -2900, 1500, 330, 400, "#2a4f4a");
  await rest();
  hill(100, -3300, 900, 180, 300, "#3a625c");

  // ── the street's own things ──
  await hoopsThings({ slab, bar, ball }, rest);
  doors(k, k.D, HOOPS_DOORS, night);
  hoopsFine(k.U);
  closeStart(k, 30);
  post(-15, 6, 1);
  await rest();
  post(15, -34, -1);
  await rest();
  post(-15, -84, 1);
  await rest();
  post(15, -166, -1);
  await rest();
  palm(16.5, -58, 24, [0.4, 1]);
  await rest();
  palm(-15.5, -106, 34, [3.4, 1.5]);
  await rest();
  palm(16.5, -112, 25, [-0.4, 1]);
  await rest();
  palm(-15.5, -146, 33, [2, -3.4]);
  await rest();
  palm(16.5, -196, 25, [-0.4, 1]);
  await rest();
  slung([-24, 18, -46], [27, 17, -52], 3, 18);
  await rest();
  slung([-24, 19, -80], [27, 17, -84], 3, 18, true);
  await rest();
  slung([-24, 18, -140], [18, 15, -136], 3, 16);
  await rest();
  slung([-24, 17, 20], [30, 18, 14], 3, 18);

  // ── who is about ──
  const [red, black] = [BOSS.a, BOSS.b];
  const mx = (cx0 + cx1) / 2;
  const folk: (Person & { play?: boolean })[] = [
    // The boss team shoots around.
    ...([[mx - 4, -60, 0.4], [mx + 7, -64, -0.7], [mx - 12, -68, 1.2], [mx + 2, -72, 2.6], [mx - 7, -78, 0.2]] as const).map(([x, z, turn], i) => who(x, 0.1, z, turn, red, black, 0, 1.06 + (i % 3) * 0.04, { play: true, k: 0.6 + (i % 3) * 0.15 })),
    // At the wire: two by day, three deep at night.
    ...(night ? [-52, -55, -58.4, -61, -64.6, -68] : [-56, -60]).map((z, i) => who(cx0 - 1.3, 0.5, z, R, ["#1f8f95", "#f3e6cc", "#e8735a", "#27324f", "#f0b84a", "#f4f4f0"][i]!, "#3a3a4a", 2, 0.94 + (i % 3) * 0.05)),
    ...(night ? [-53.4, -57, -60.2, -63.4] : []).map((z, i) => who(cx0 - 4, 0.5, z, R + 0.1, ["#7a4a8a", "#e8735a", "#d8c39a", "#1f8f95"][i]!, "#27324f", 0, 0.94 + (i % 2) * 0.06)),
    // "Next": three with one ball. By night they are on their feet.
    ...[39.8, 42.5, 45.2].map((x, i) => who(x, 0.5, night ? -35.6 : -38, 0.1 * i, ["#2e8b57", "#f4f4f0", "#2e8b57"][i]!, "#20242c", night ? 0 : 1, 0.98 + i * 0.03)),
    who(19, 0.5, -148, -R, "#f3e6cc", "#4a6f9e", 1, 0.95),
    who(20.6, 0.5, -160, -R, "#e8735a", "#27324f", 0, 0.95),
  ];
  ball(43.6, 0.9, night ? -34 : -35.4, 0.4, col("#d9722e"), {}, 1);
  ball(mx + 0.4, 12.6, -53.4, 0.4, col("#d9722e"), {}, 1);
  const walks: Slab[] = [
    { x0: -24, x1: -14, z0: -101, z1: 44 },
    { x0: -70, x1: -24, z0: -101, z1: -97 },
    { x0: -24, x1: -14, z0: -240, z1: -128 },
    { x0: -70, x1: -24, z0: -132, z1: -128 },
    { x0: 14, x1: 27, z0: -240, z1: 44 },
    { x0: 27, x1: 86, z0: -46, z1: -8 },
  ];
  // (At night the kids have gone home; the net still swings.)
  const figures: Parameters<typeof finishPlace>[1]["figures"] = [
    // (By the things that stand about, street-things.ts.)
    ["teen", -20.4, -46.5, 2.6, 0.5, "pocket"],
    ["mother", -22.2, -28, R, 0.5, "sitB"],
    ["skater", -19.6, -6, -0.3, 0.5, "fold"],
    ["student", 20.4, -28, -R, 0.5],
    ["big-man", 22.2, -40, -R, 0.5, "sitB"],
    ["shopkeeper", -21.4, -94, R, 0.5, "sitB"],
    ...(night ? [] : ([["twin-a", 1.6, -8.4, Math.PI, 0, "film"], ["twin-b", 5.4, -11, -1.3, 0]] as Parameters<typeof finishPlace>[1]["figures"])),
    ["hooper", -9.5, -30, Math.PI + 0.15, 0, "walk"],
    ["student", -17.5, -66, -R, 0.5, "film"],
    ["mother", 18.4, -72, 0.1, 0.5, "walk"],
    ["runner", 9.4, -96, Math.PI, 0, "walk"],
    ["grandpa", -19.4, -112, 0.4, 0, "walk"],
    ["teen", 18.6, -103, 0.5, 0.5],
    ["big-man", -18.6, -138, 0.3, 0.5],
    ["shopkeeper", -20, -150, R, 0.5, "carry"],
    ...(night ? ([["skater", 20.4, -66.4, R, 0.5, "film"], ["nurse", -17.8, -56, -R + 0.4, 0.5, "pocket"]] as Parameters<typeof finishPlace>[1]["figures"]) : ([["painter", -20.6, -84, -R, 0.5]] as Parameters<typeof finishPlace>[1]["figures"])),
  ];
  const glossy = shines() ? new Shine(k.H) : undefined;
  await streetFront({ ...k, S: glossy }, "hoops", rest);
  figures.push(...FRONT_WHO.hoops.map(listed));
  const made = await finishPlace(k, {
    ...(glossy ? { more: [glossy.mesh(keep)] } : {}),
    keep,
    aniso: o.aniso,
    live: o.live,
    rest,
    figures,
    folk,
    walks,
    scene: SCENES.hoops(night),
    paint: {
      road(c) {
        dashes(c, 24, -96);
        dashes(c, -134, -230);
        crossing(c, -34);
        crossing(c, -110);
        word(c, "HOOPS ST", 0, -20, 19, 8);
        chalkFront(c, "hoops");
        middle(c, 0, -60, 8.6);
        chevrons(c, -103);
        // A ball's own path: footprints of paint from the gate to the Cage.
        c.fillStyle = "rgba(232,128,58,0.8)";
        for (let i = 0; i < 15; i++) {
          const u = i / 14;
          c.beginPath();
          c.ellipse(1 + u * u * 12, -20 - u * 66, 0.75, 0.75, 0, 0, 7);
          c.fill();
        }
      },
      top(c, r, kind) {
        const court = { x0: cx0, x1: cx1, z0: cz0, z1: cz1 };
        courtOn(c, court, "#2b3a6b", BOSS.a, r);
        kind(85, court);
        c.fillStyle = "#8a7a62";
        c.fillRect(27, -190, 60, 62);
        // Chalk under the hanging rim: who got how high.
        c.strokeStyle = "rgba(255,255,255,0.75)";
        c.lineWidth = 0.18;
        for (const [x, z, s] of [[-3, -10, 1.6], [2.2, -7.6, 1.2], [-1, -5.4, 1.9]] as const) c.strokeRect(x, z, s, s);
      },
    },
    spills: [
      { at: [cx0 + 8, cz1 + 7], rx: 15, rz: 9, c: c3(1.7, 0.5, 0.25) },
      { at: [18, -76], rx: 15, rz: 32, c: c3(1.5, 1.7, 2.1) },
      { at: [mx, -79], rx: 40, rz: 46, c: c3(3.2, 3.6, 4.4) },
      { at: [-18, -146], rx: 9, rz: 14, c: c3(1.3, 0.95, 0.5) },
      { at: [18, -148], rx: 8, rz: 10, c: c3(1.0, 1.05, 1.0) },
      { at: [0, -14], rx: 13, rz: 9, c: c3(0.9, 0.5, 0.25) },
      { at: [22, 14], rx: 10, rz: 20, c: c3(0.5, 0.35, 0.2) },
    ],
    end: -2600,
    key: [-10, 14, -6],
    spots: {
      // (The court keeper by his gate, on an upturned bucket at night as by day.)
      "city-amos": [24.4, 0.5, -98, -R - 0.3],
    },
    looks: {},
    cam: { wide: { fov: 42, from: [5.4, 6.4, 38], to: [1.4, 12, -60], you: [-3.4, 0, 14, Math.PI - 0.35] }, tall: { fov: 64, from: [2, 5.6, 34], to: [2, 13, -46], you: [-1.6, 0, 15, Math.PI - 0.25] } },
  });
  // (What stands blocks, and only that: solids.ts.)
  HOOPS_ST.parked = parkedOn("hoops");
  await takeSolidsSoft(made.group, HOOPS_ST, o.rest ?? (() => undefined), true);
  // (A bench, a board, a palm: each one thing, for when it stands before the camera.)
  await wholes(made.group, keep, o.rest ?? (() => undefined), parkedOn("hoops"));
  return made;
}

export async function gym(o: PlaceOptions): Promise<Place> {
  const { night, keep } = o;
  const rest = o.rest ?? (() => undefined);
  const lamps: Lamp[] = [
    { at: [-13, 12.4, 4], c: WARM.clone().multiplyScalar(1.1), r: 15 },
    { at: [13, 12.4, -92], c: WARM.clone(), r: 15 },
    { at: [-13, 12.4, -118], c: WARM.clone(), r: 15 },
    // The Old Gym's doors, a slab of yellow light; Shootaround's one lamp.
    { at: [21, 7, -44], c: c3(3.6, 2.3, 0.95), r: 20 },
    { at: [-20, 7, -44], c: c3(1.7, 1.9, 1.9), r: 15 },
    { at: [38, 24, -168], c: COOL.clone(), r: 30 },
    { at: [66, 24, -168], c: COOL.clone(), r: 30 },
    { at: [2, 12, -150], c: c3(1.3, 0.9, 0.5), r: 18 },
  ];
  const k = tools({ night, rnd: roll(733), lamps });
  const { F, C, G, L, K, M, X, box, tube, bar, ball, block, flats, ledge, slab, post, palm, hoop, flood, slung, halos, beams, pane } = k;
  void pane;
  const STONE = col("#e6dccb");
  const wood = col("#b5794a");

  // ── the right side: the Old Gym ──
  // (First the side of the corner house, then the gym: 118 feet of brick, the doors in the middle, five steps up.)
  F.wall([26, 0.5, 2], [26, 0.5, 40], 13, L.creamBay[0]!, { cell: 4 });
  await rest();
  flats([26, 0, 2], [26, 0, 40], 13.5, 2, 11, 3, L.creamBay, 0.5);
  await rest();
  F.wall([70, 0, 2], [26, 0, 2], 36, L.brickPlain, { cell: 6 });
  block({ x0: 26, x1: 70, y0: 0, y1: 36, z0: 2, z1: 40 });
  const [g0, g1] = [-104, 2];
  // (By day this side stands in its own shade and went to one dark blue mass: the wall lifted, pale stone up it.)
  const wall = (z0: number, z1: number) => G.wall([28, 0.5, z0], [28, 0.5, z1], 33, M.gymWall, { cell: 4, glow: c3(2.4, 1.7, 0.85), k: WALLS && !night ? 1.5 : 1 });
  if (WALLS) {
    const pale = col("#e6dccb"), lift = { dayGlow: c3(0.2, 0.18, 0.15) };
    for (const z of [-104, -80, -56, -32, -8, 2]) slab(27.2, 28, 0.5, 33.4, z - 0.7, z + 0.7, pale, lift);
    slab(27.4, 28, 3.4, 4.4, -104, -56, pale, lift);
    slab(27.4, 28, 3.4, 4.4, -32, 2, pale, lift);
    slab(25.1, 26.4, 3, 17, -53.4, -51.5, pale, lift);
    slab(25.1, 26.4, 3, 17, -36.5, -34.6, pale, lift);
  }
  if (WALLS && !night) {
    // Things apart, not brighter: each tall window in a pale frame, the lamps on behind two of them, a big bill on the plain brick.
    const frame = col("#efe6d2"), lift = { dayGlow: c3(0.34, 0.3, 0.24) };
    for (const [z0, z1] of [[-104, -80], [-80, -56], [-32, -8]] as const)
      for (const x of [58, 232]) {
        const at = (px: number) => z0 + ((z1 - z0) * px) / 400;
        const [a, b] = [at(x - 6), at(x + 116)];
        for (const z of [a, b]) slab(27.5, 28, 9, 22.4, z - 0.25, z + 0.25, frame, lift);
        slab(27.3, 28, 8.6, 9.6, a - 0.5, b + 0.5, frame, lift);
        const arc = (i: number): V3 => [27.6, 22.2 + Math.sin((Math.PI * i) / 8) * 6, (a + b) / 2 - (Math.cos((Math.PI * i) / 8) * (b - a)) / 2];
        for (let i = 0; i < 8; i++) bar(arc(i), arc(i + 1), 0.28, frame);
      }
    for (const [z0, z1, x] of [[-32, -8, 232], [-80, -56, 58]] as const) {
      const at = (px: number) => z0 + ((z1 - z0) * px) / 400;
      G.quad([27.9, 10, at(x)], [27.9, 10, at(x + 110)], [27.9, 22.2, at(x + 110)], [27.9, 22.2, at(x)], k.sub(M.gymWall, x / 400, (x + 110) / 400, 100 / 330, 222 / 330), { flat: c3(1.5, 1.12, 0.66) });
    }
    F.wall([27.85, 5, -6.4], [27.85, 5, 0.4], 9.4, L.posters[5]!, { cell: 5, tint: c3(1.7, 1.55, 1.35) });
    F.wall([27.85, 17, -6.4], [27.85, 17, 0.4], 9.4, L.posters[2]!, { cell: 5, tint: c3(1.7, 1.55, 1.35) });
  }
  await rest();
  wall(g0, -80);
  await rest();
  wall(-80, -56);
  await rest();
  wall(-32, -8);
  await rest();
  F.wall([28, 0.5, -8], [28, 0.5, g1], 33, L.brickPlain, { cell: 4 });
  // The middle stands out a foot and a half and goes higher, to a point.
  const [d0, d1] = [-56, -32];
  await rest();
  F.wall([26.4, 0.5, d0], [26.4, 0.5, d1], 38, L.brickPlain, { cell: 4 });
  await rest();
  F.wall([28, 0.5, d0], [26.4, 0.5, d0], 38, L.brickPlain, { cell: 5 });
  await rest();
  F.wall([26.4, 0.5, d1], [28, 0.5, d1], 38, L.brickPlain, { cell: 5 });
  await rest();
  G.quad([26.2, 3, -51.5], [26.2, 3, -36.5], [26.2, 16, -36.5], [26.2, 16, -51.5], M.gymDoors, { cell: 3, glow: c3(2.5, 1.85, 1.05), ...(WALLS && !night ? { flat: c3(1.25, 1.05, 0.8) } : {}) });
  await rest();
  for (const z of [-52.2, -35.8]) box(25.4, 26.5, 3, 17, z - 0.7, z + 0.7, STONE);
  box(25.2, 26.6, 16.4, 18, -53.4, -34.6, STONE);
  // (Both leaves thrown right back against the wall, each with its long bar.)
  for (const [z, s] of [[-52.8, -1], [-35.2, 1]] as const) {
    box(25.5, 25.9, 3, 15.6, Math.min(z, z + s * 7), Math.max(z, z + s * 7), col("#24506a"));
    slab(25.3, 25.5, 8.4, 9, Math.min(z + s, z + s * 6), Math.max(z + s, z + s * 6), col("#c9cdd2"));
  }
  await rest();
  G.wall([26.1, 20, -55.4], [26.1, 20, -32.6], 4.2, M.gymName, { cell: 6, tint: c3(1.5, 1.4, 1.3), glow: c3(1.6, 1.2, 0.7) });
  ledge([28, 0, g0], [28, 0, g1], 33.4, 35, 0, 1, STONE);
  box(25.6, 29, 38.4, 40, d0 - 0.6, d1 + 0.6, STONE);
  await rest();
  for (let i = 0; i < 5; i++) slab(26.4 - (i + 1) * 1.3, 26.4, 0.5, 3 - i * 0.5, -54, -34, i % 2 ? STONE : col("#d9cdb8"));
  await rest();
  for (const z of [-54.6, -33.4]) {
    bar([20.4, 3.4, z], [25.8, 6, z], 0.12, col("#2b2f36"));
    tube(20.4, z, 0.5, 3.5, 0.12, 0.12, col("#2b2f36"));
  }
  await rest();
  F.wall([72, 0, g0], [28, 0, g0], 34, L.brickPlain, { cell: 8 });
  block({ x0: 26.4, x1: 80, y0: 0, y1: 35, z0: g0, z1: g1 });
  // What is by the door: the stool, the chalk board, bikes against the wall, a lamp over the arch.
  tube(25.4, -20.6, 0.5, 2.9, 0.75, 0.6, wood);
  await rest();
  G.wall([22.6, 0.9, -18.4], [26.4, 0.9, -18.4], 5, M.winner, { cell: 9 });
  bar([26.2, 19, -44], [23, 19.4, -44], 0.12, col("#2b2f36"));
  ball(22.8, 18.9, -44, 0.7, k.paleBulb, { glow: c3(9, 6, 2.6), dayGlow: c3(0.9, 0.88, 0.8) }, 1);
  {
    halos.push({ at: [22.4, 18.8, -44], size: 9, kind: 0, c: c3(1, 0.64, 0.28) }, { at: [24.4, 9, -44], size: 34, kind: 0, c: c3(0.5, 0.31, 0.12) });
    beams.push({ from: [25.6, 11, -44], to: [6, 0.4, -44], r0: 5, r1: 13, c: c3(0.75, 0.48, 0.2) });
  }
  // A low house after it, then nothing but sand.
  F.wall([28, 0.5, -132], [28, 0.5, -110], 14, L.coralPlain, { cell: 5 });
  ledge([28, 0, -132], [28, 0, -110], 14.4, 15.4, 0, 0.8, STONE);
  await rest();
  F.wall([60, 0, -132], [28, 0, -132], 14.5, L.coralPlain, { cell: 6 });
  await rest();
  F.wall([28, 0.5, -110], [60, 0.5, -110], 14, L.coralPlain, { cell: 6 });
  block({ x0: 28, x1: 60, y0: 0, y1: 15, z0: -132, z1: -110 });

  // ── the left side: brick, Shootaround, flats down to the beach ──
  // (Not one brick on every wall: the first house down is painted cream.)
  F.wall([-24, 0.5, 40], [-24, 0.5, -20], 13, WALLS ? L.creamBay[0]! : L.brickPlain, { cell: 4 });
  await rest();
  flats([-24, 0, 40], [-24, 0, -20], 13.5, 2, 10.5, 5, WALLS ? L.creamBay : L.brickBay, 0.5);
  if (WALLS) ledge([-24, 0, 40], [-24, 0, -20], 13.1, 13.8, 0, 0.6, STONE);
  ledge([-24, 0, 40], [-24, 0, -20], 13.1, 13.7, 0, 0.6, STONE);
  ledge([-24, 0, 40], [-24, 0, -20], 34.5, 36, 0, 0.9, STONE);
  await rest();
  F.wall([-24, 0, -20], [-60, 0, -20], 36, L.brickPlain, { cell: 6 });
  block({ x0: -60, x1: -24, y0: 0, y1: 36, z0: -20, z1: 40 });
  await rest();
  for (const [i, z] of [14, 10.6, 7.2, -2, -5.4].entries()) F.wall([-23.75, 3.2, z], [-23.75, 3.2, z - 2.8], 4.1, L.posters[(i + 2) % 6]!, { cell: 9 });
  // Shootaround: low, one wide door rolled up, the floor and the lit basket behind it.
  const [s0, s1] = [-24, -66];
  await rest();
  k.pushed([-24, 0.5, s0], [-24, 0.5, s1], 17, L.coralPlain, [{ u0: 0.2, u1: 0.8, v0: 0.03, v1: 0.68, deep: 2.6 }], { cell: 4, cheek: col("#5d6a72") });
  await rest();
  G.wall([-26.4, 1, s0 - 8.6], [-26.4, 1, s0 - 33.4], 11, M.shoot, { cell: 5, glow: c3(1.9, 1.85, 1.6) });
  box(-26.2, -23.4, 11.9, 13.4, s0 - 33.8, s0 - 8.2, col("#8b98a0"));
  await rest();
  G.wall([-23.6, 13.9, s0 - 8], [-23.6, 13.9, s0 - 34], 3, M.shootName, { cell: 6, glow: c3(1.5, 2.1, 2.1) });
  await rest();
  G.wall([-23.6, 5, s0 - 4], [-23.6, 5, s0 - 7.2], 2.1, M.drying, { cell: 9, tint: c3(1.1, 1.1, 1.1) });
  ledge([-24, 0, s0], [-24, 0, s1], 17.4, 18.6, 0, 0.8, STONE);
  block({ x0: -60, x1: -24, y0: 0, y1: 18.5, z0: s1, z1: s0 });
  await rest();
  F.wall([-24, 0.5, -70], [-24, 0.5, -132], 13, L.coralPlain, { cell: 4 });
  await rest();
  flats([-24, 0, -70], [-24, 0, -132], 13.5, 2, 10.5, 6, L.coralBay, 0.55);
  await rest();
  F.wall([-60, 0, -70], [-24, 0, -70], 34, L.coralPlain, { cell: 6 });
  ledge([-24, 0, -70], [-24, 0, -132], 34.5, 36, 0, 0.9, STONE);
  await rest();
  k.awning([-24, 12.2, -84], [-24, 12.2, -110], [5.4, 0, 0], 2.6, L.awnCoral);
  await rest();
  F.wall([-24, 0, -132], [-60, 0, -132], 34, L.coralPlain, { cell: 6 });
  block({ x0: -60, x1: -24, y0: 0, y1: 36, z0: -132, z1: -70 });

  // ── the end: boards, the Shore's court on the sand, the bay ──
  const [mx, rz] = [16, -196];
  await rest();
  hoop(mx, rz, 1);
  await rest();
  hoop(mx, -152, -1);
  await rest();
  for (const [x, z] of [[-14, -199], [44, -199]] as const) flood(x, z, 26, mx, -174, 17);
  // The rail is the stand.
  for (let x = -70; x <= 86; x += 6) if (x < -6 || x > 6) tube(x, -143, 0.5, 4, 0.13, 0.13, col("#f3e6cc"));
  await rest();
  for (const [a, b] of [[-70, -8], [8, 86]] as const) {
    bar([a, 4, -143], [b, 4, -143], 0.13, col("#f3e6cc"));
    bar([a, 2.3, -143], [b, 2.3, -143], 0.07, col("#f3e6cc"));
  }
  // The tall chair.
  for (const [dx, dz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]] as const) bar([-12 + dx * 1.4, 0, -186 + dz * 1.4], [-12 + dx, 8, -186 + dz], 0.16, col("#f4f4f0"));
  slab(-13.6, -10.4, 8, 8.4, -187.6, -184.4, col("#e8735a"));
  slab(-13.6, -10.4, 8.4, 11, -187.8, -187.4, col("#e8735a"));
  await rest();
  slung([-24, 16, -136], [28, 14, -138], 3.4, 20);
  await rest();
  slung([-14, 24, -199], [44, 24, -199], 4, 20);
  const boats: [number, number, number][] = [[-30, -640, 26], [60, -900, 22], [-90, -1300, 20], [200, -560, 28]];
  await rest();
  for (const [x, z, s] of boats) {
    C.wall([x - s * 0.33, seaY(z), z], [x + s * 0.33, seaY(z), z], s, K.sail, { cell: 99, k: 1.2, sway: [0.05, 0.05] });
    halos.push({ at: [x, seaY(z) + 9, z], size: 3, kind: 2, c: c3(1.0, 0.8, 0.5) });
  }
  ([[22, 34, -150, 3], [34, 40, -190, 2.6], [8, 46, -260, 2.4], [-14, 38, -230, 2.2]] as const).forEach(([x, y, z, s], i) => C.wall([x - s, y, z], [x + s, y, z], s, K.gull[i % 2]!, { cell: 99, flat: c3(1.25, 1.1, 0.95), flatNight: c3(0.03, 0.045, 0.09), sway: [0.25, 0.25] }));
  const hill = (x: number, z: number, w: number, h: number, d: number, c: string) => k.T.add(new THREE.IcosahedronGeometry(1, 2), col(c), new THREE.Matrix4().compose(new THREE.Vector3(x, seaY(z) - 3, z), new THREE.Quaternion(), new THREE.Vector3(w, h, d)));
  await rest();
  hill(1300, -2900, 1500, 200, 400, "#2a4f4a");
  await rest();
  hill(-1900, -3100, 1400, 230, 400, "#2a4f4a");
  await rest();
  hill(-300, -3600, 800, 120, 300, "#3a625c");
  await rest();
  farShore({ night: true, T: k.T, F, X, halos, beams, rnd: k.rnd, farBlock: L.farBlock, tower: L.tower, cloud: K.cloud, bar } as Parameters<typeof farShore>[0], "b");

  // ── the street's own things ──
  gymThings({ slab, bar, ball });
  const glossy = shines() ? new Shine(k.H) : undefined;
  await streetFront({ ...k, S: glossy }, "gym", rest);
  doors(k, k.D, GYM_DOORS, night);
  gymFine(k.U);
  closeStart(k, 26);
  post(-15, 4, 1);
  await rest();
  post(15, -92, -1);
  await rest();
  post(-15, -118, 1);
  await rest();
  palm(16.5, -76, 24, [0.4, 1]);
  await rest();
  palm(-15.5, -74, 34, [3.4, 1.5]);
  await rest();
  palm(16.5, -116, 33, [-2, -3]);
  await rest();
  for (const [x, z] of [[-40, -150], [-58, -170], [58, -150], [72, -176], [-34, -190]] as const) palm(x, z, 25 + (Math.abs(x) % 7), [((Math.abs(x) * 3) % 5) - 2, 1], false);
  await rest();
  slung([-24, 18, -22], [28, 20, -26], 3, 18);
  await rest();
  slung([-24, 16.5, -62], [28, 20, -64], 3, 18, true);
  await rest();
  slung([-24, 18, -100], [28, 18, -98], 3, 18);
  tube(15.6, 10, 0.5, 11, 0.14, 0.14, col("#8a9096"));
  await rest();
  G.wall([11.4, 9.5, 10.2], [15.6, 9.5, 10.2], 1.1, M.streetB, { cell: 9, glow: c3(0.3, 0.3, 0.3) });

  // ── who is about ──
  const folk: (Person & { play?: boolean })[] = [
    who(25.4, 1.4, -20.6, -R + 0.4, "#f4f4f0", "#4a6f9e", 1, 1.0),
    who(-25, 1, -52, -0.6, "#5d6a72", "#27324f", 0, 0.95),
    // Two on their way in, one coming out with a towel.
    who(18.8, 0.5, -59.4, -0.5, "#f08a2c", "#20242c", 0, 1.06),
    who(17.2, 0.5, -62.2, 0.7, "#f4f4f0", "#27324f", 0, 1.02),
    // The Shore: a game of six, and those along the rail.
    ...([[mx - 5, -188, 3.4, 0], [mx + 4, -186, 2.8, 1], [mx - 9, -180, 2.4, 1], [mx + 9, -178, 3.8, 0], [mx, -176, 3.1, 1], [mx + 1, -191, 0.2, 0]] as const).map(([x, z, turn, t], i) => who(x, 0.1, z, turn, t ? "#f4f4f0" : "#1f6fb5", t ? "#27324f" : "#20242c", 0, 1.04 + (i % 3) * 0.04, { play: true, k: 0.6 + (i % 3) * 0.15 })),
    ...[-22, -17, -13, 10, 14.6, 19, 24, 29].map((x, i) => who(x, 0.5, -141.4, Math.PI + 0.12 * (i % 3) - 0.1, ["#e8735a", "#f3e6cc", "#1f8f95", "#f0b84a", "#7a4a8a", "#f4f4f0", "#2e8b57", "#27324f"][i]!, i % 2 ? "#3a3a4a" : "#d8c39a", 0, 0.92 + (i % 3) * 0.05)),
    who(-12, 8.4, -186, Math.PI, "#e8735a", "#e8735a", 1, 0.95),
  ];
  ball(mx + 0.6, 12.4, rz + 3, 0.4, col("#d9722e"), {}, 1);
  const walks: Slab[] = [
    { x0: -24, x1: -14, z0: -140, z1: 44 },
    { x0: 14, x1: 28, z0: -140, z1: 44 },
    { x0: -72, x1: -24, z0: -146, z1: -134 },
    { x0: 28, x1: 88, z0: -146, z1: -134 },
  ];
  const p = await finishPlace(k, {
    ...(glossy ? { more: [glossy.mesh(keep)] } : {}),
    keep,
    aniso: o.aniso,
    live: o.live,
    rest,
    figures: [
      // (By the things that stand about, street-things.ts.)
      ["teen", -22.2, -26, R, 0.5, "sitB"],
      ["hooper", -19.6, -64, -R, 0.5],
      ["student", -20, -12, 0.4, 0.5, "pocket"],
      ["mother", 20.2, -10, -R, 0.5],
      ["runner", 22.2, -18, -R, 0.5, "sitB"],
      ["skater", 21.6, -106, -R, 0.5, "sitB"],
      ["hooper", 6.4, -22, Math.PI - 0.3, 0, "walk"],
      ["twin-a", -19, -100, 0.2, 0.5],
      ["sunhat", -17.4, -98, -0.6, 0.5, "pocket"],
      ["runner", 18.6, -84, Math.PI, 0.5, "walk"],
      ["fisher", -8, -112, 0.1, 0, "carry"],
      ["grandpa", -18, -36, R, 0.5, "fold"],
      ["teen", 19, -66, 0.3, 0.5, "walk"],
      ["big-man", 21, -58.6, -0.4, 0.5],
      ["skater", -6.4, -58, 0.3, 0, "walk"],
      ["shopkeeper", -20.6, -88, R, 0.5],
      // Coming out, arms folded: he sat this one out.
      ["painter", 23, -38.6, -R + 0.4, 2],
      ...FRONT_WHO.gym.map(listed),
    ],
    folk,
    walks,
    scene: SCENES.gym(night),
    paint: {
      road(c, r) {
        // A whole court worn into the road, long after its paint was new.
        c.save();
        c.globalAlpha = 0.88;
        c.strokeStyle = "#f4ead2";
        c.lineWidth = 0.45;
        const [z0, z1] = [-86, -4];
        c.strokeRect(-12.4, z0, 24.8, z1 - z0);
        c.beginPath();
        c.moveTo(-12.4, (z0 + z1) / 2);
        c.lineTo(12.4, (z0 + z1) / 2);
        c.stroke();
        middle(c, 0, (z0 + z1) / 2, 7);
        for (const [z, s] of [[z1, -1], [z0, 1]] as const) {
          c.fillStyle = "rgba(224,122,74,0.55)";
          c.fillRect(-6, Math.min(z, z + s * 19), 12, 19);
          c.strokeRect(-6, Math.min(z, z + s * 19), 12, 19);
          c.beginPath();
          c.ellipse(0, z + s * 19, 6, 6, 0, 0, 7);
          c.stroke();
        }
        c.restore();
        // (Worn through where the tyres and the shoes go.)
        word(c, "GYM ST", 0, -108, 18, 8);
        chalkFront(c, "gym");
        c.fillStyle = "rgba(59,53,51,0.55)";
        for (let i = 0; i < 260; i++) c.fillRect(-13 + r() * 26, -88 + r() * 86, 0.4 + r() * 2.2, 0.3 + r() * 1.6);
        crossing(c, -132);
      },
      top(c, r, kind) {
        const sand = { x0: -72, x1: 88, z0: -246, z1: -146 };
        c.fillStyle = "#d9c7a0";
        c.fillRect(sand.x0, sand.z0, 160, 100);
        kind(85, sand);
        for (let i = 0; i < 500; i++) {
          c.fillStyle = r() < 0.5 ? "rgba(150,124,84,0.35)" : "rgba(250,238,206,0.4)";
          c.beginPath();
          c.ellipse(sand.x0 + r() * 160, sand.z0 + r() * 100, 0.5 + r() * 1.6, 0.2 + r() * 0.5, r() * 3, 0, 7);
          c.fill();
        }
        const court = { x0: mx - 25, x1: mx + 25, z0: rz - 6, z1: -148 };
        // (The colors of the court in the game.)
        courtOn(c, court, "#1f9a94", "#2b5a86", r);
        kind(85, court);
      },
    },
    spills: [
      // (Under each lamp a warm pool, and weaker ones between: from light to light, as on Coral Street.)
      { at: [-9, 4], rx: 15, rz: 13, c: c3(2.2, 1.36, 0.6) },
      { at: [9, -92], rx: 15, rz: 13, c: c3(2.2, 1.36, 0.6) },
      { at: [-9, -118], rx: 15, rz: 13, c: c3(2.0, 1.24, 0.55) },
      { at: [-2, -20], rx: 14, rz: 9, c: c3(1.25, 0.78, 0.34) },
      { at: [-2, -68], rx: 14, rz: 10, c: c3(1.25, 0.78, 0.34) },
      // Yellow out of the doors, right across the street.
      { at: [16, -44], rx: 24, rz: 12, c: c3(2.4, 1.55, 0.66) },
      { at: [22, -44], rx: 10, rz: 10, c: c3(2.0, 1.3, 0.55) },
      { at: [22, -16], rx: 7, rz: 8, c: c3(0.9, 0.6, 0.28) },
      { at: [22, -80], rx: 7, rz: 14, c: c3(0.9, 0.6, 0.28) },
      { at: [-19, -45], rx: 10, rz: 12, c: c3(1.1, 1.2, 1.1) },
      { at: [-19, -97], rx: 9, rz: 13, c: c3(1.3, 0.95, 0.5) },
      { at: [mx, -176], rx: 34, rz: 28, c: c3(1.3, 1.45, 1.8) },
      { at: [0, -139], rx: 30, rz: 8, c: c3(0.9, 0.62, 0.32) },
    ],
    end: -214,
    key: [12, 12, -30],
    spots: {
      // Junie waits by the steps with her ball.
      "city-junie": [15.4, 0.5, -31.6, -R + 0.9],
    },
    looks: {},
    cam: { wide: { fov: 40, from: [-2.4, 6.2, 33], to: [3.4, 7.2, -60], you: [-6.8, 0, 14, Math.PI - 0.5] }, tall: { fov: 64, from: [-2, 5.4, 33], to: [5, 11, -46], you: [-3.2, 0, 14, Math.PI - 0.4] } },
  });
  const moon = new THREE.Vector3(...MOON).normalize();
  p.group.add(bay({ n: p.u.n, t: p.u.t, sun: k.H.sun, sunC: c3(5, 3.4, 1.9), tint: daylight.tint, streaks: [{ at: [moon.x * 6000, moon.z * 6000], wide: 0.022, c: c3(0.2, 0.25, 0.34) }, { at: [14, -1000], wide: 0.007, c: c3(0.75, 0.5, 0.2) },
    // (The bridge's two towers, red, and the lamps along its road.)
    { at: [-60, -1900], wide: 0.008, c: c3(0.5, 0.13, 0.07) }, { at: [560, -1900], wide: 0.008, c: c3(0.5, 0.13, 0.07) }, { at: [120, -1900], wide: 0.03, c: c3(0.2, 0.15, 0.08) }, { at: [380, -1900], wide: 0.03, c: c3(0.2, 0.15, 0.08) }] }, keep));
  // (Moths at the lamp over the arch.)
  p.group.add(whenDark(dots(Array.from({ length: 6 }, () => ({ at: [22 + (k.rnd() - 0.5) * 3, 18 + k.rnd() * 2, -44 + (k.rnd() - 0.5) * 3] as V3, size: 0.22, kind: 2 as const, c: c3(1.4, 1.2, 0.8) })), keep, p.u.t)));
  GYM_ST.parked = parkedOn("gym");
  takeSolids(p.group, GYM_ST);
  await wholes(p.group, keep, o.rest ?? (() => undefined), parkedOn("gym"));
  return p;
}
export const PLACES = { street, gym } as const;
