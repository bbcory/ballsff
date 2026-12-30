/**
 * City · Hoops Street, what one sees INTO and what stands where the street used to stop. The Cage: at eye height it has a low painted wall
 * instead of wire, so the court, the game and the people on the steps behind it are there from the street; the wire starts over their heads.
 * And the two sides of the far end, and the back of the street, get houses, trees and roofs. All from the street's own pictures. Feet.
 */
import * as THREE from "three";
import { another } from "./cast";
import type { Spot } from "./figures";
import { FIGURES, type FigurePose } from "./people";
import { col } from "@/components/park/courts/kit";
import { tree as leafyTree } from "./gym-front";
import { c3, type Tools } from "./hoops-tools";

type V3 = [number, number, number];

/** A side of the Cage: posts, a low wall of painted boards with a rail to lean on, open to `eye`, wire over that. */
export function openSide(k: Tools, a: V3, b: V3, tall: number, eye = 11): void {
  const { slab, bar, tube, fence, steel } = k;
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(long / 9)), alongX = Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]);
  const at = (u: number): [number, number] => [a[0] + (b[0] - a[0]) * u, a[2] + (b[2] - a[2]) * u];
  // (The sun is behind them: painted boards keep their colour in the shade.)
  const day = (c: THREE.Color) => ({ dayGlow: c.clone().multiplyScalar(0.78) });
  const colors = [col("#1f8f95"), col("#e8633a"), col("#f3e6cc")];
  for (let i = 0; i < n; i++) {
    const [p, q] = [at(i / n), at((i + 1) / n)], [x0, x1] = [Math.min(p[0], q[0]), Math.max(p[0], q[0])], [z0, z1] = [Math.min(p[1], q[1]), Math.max(p[1], q[1])], d = 0.16;
    const wall = (y0: number, y1: number, c: THREE.Color, t = d) => (alongX ? slab(x0, x1, y0, y1, z0 - t, z0 + t, c, day(c)) : slab(x0 - t, x0 + t, y0, y1, z0, z1, c, day(c)));
    wall(0.5, 3.5, colors[i % 3]!);
    wall(2.3, 2.7, colors[(i + 2) % 3]!, d + 0.04);
    wall(3.5, 3.75, col("#23302f"), 0.34);
  }
  for (let i = 0; i <= n; i++) tube(...at(i / n), 0.3, tall + 0.7, 0.16, 0.16, steel);
  bar([a[0], eye, a[2]], [b[0], eye, b[2]], 0.12, steel);
  fence([a[0], eye, a[2]], [b[0], eye, b[2]], tall - eye);
}

const CROWD = ["hooper", "runner", "student", "teen", "nurse", "skater", "mother", "big-man", "painter", "shopkeeper"] as const;
/** One on the steps behind the court, facing it: seated (the seat at `sy`), or every fifth standing on it with both arms up. */
export const onSeat = (i: number, x: number, sy: number, z: number): Spot => {
  const look = another(FIGURES.find((f) => f.id === CROWD[i % CROWD.length])!, 300 + i), up = i % 5 === 2;
  return { look, x: x - 0.2, y: up ? sy : sy - 1.4, z, turn: -Math.PI / 2 + ((i % 3) - 1) * 0.22, pose: (up ? "cheer" : "sitB") as FigurePose, still: true };
};

/** A basketball: round, with its seams. `spin`: which way the seams lie, so a row of them isn't one ball ten times. */
export function basketball(k: Pick<Tools, "T">, x: number, y: number, z: number, r: number, spin: number): void {
  const at = new THREE.Vector3(x, y, z), one = new THREE.Vector3(1, 1, 1), turn = (ax: number, ay: number) => new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(new THREE.Euler(ax, ay, 0)), one);
  k.T.add(new THREE.IcosahedronGeometry(r, 2), col("#e0762a"), turn(0, 0));
  for (const [ax, ay] of [[0, spin], [0, spin + Math.PI / 2], [Math.PI / 2, 0]] as const) k.T.add(new THREE.TorusGeometry(r * 0.99, r * 0.05, 3, 18), col("#2a1a14"), turn(ax, ay));
}

/** What is inside: steps with people's places on them, a board with the score, the back wall in the court's colors. */
export async function insideCage(k: Tools, rest: () => Promise<void> | void, c: { x0: number; x1: number; z0: number; z1: number }): Promise<void> {
  const { slab, bar, ball, halos } = k;
  const seats: [number, number, number][] = [];
  const x = c.x1 - 9;
  for (let i = 0; i < 4; i++) {
    slab(x + i * 2.1, c.x1 - 0.4, 0.1 + i * 1.5, 1.6 + i * 1.5, c.z0 + 8, c.z1 - 12, col(i % 2 ? "#e2d5bc" : "#cbbda3"));
    slab(x + i * 2.1 - 0.05, x + i * 2.1 + 0.3, 1.45 + i * 1.5, 1.66 + i * 1.5, c.z0 + 8, c.z1 - 12, col(i % 2 ? "#e8633a" : "#1f8f95"));
    for (let j = 0; j < 5; j++) if ((i * 3 + j * 5) % 4 !== 1) seats.push([x + i * 2.1 + 1.1, 1.6 + i * 1.5, c.z1 - 15 - j * 7.6 - ((i * 2.7) % 4)]);
  }
  // Who sits there: the street's own far people, faces and all, in the same draw as everybody by that lamp. Every fifth is on their feet, cheering.
  seats.forEach(([sx, sy, sz], i) => k.extra.push(onSeat(i, sx, sy, sz)));
  await rest();
  // The house behind it, painted as high as one can reach with a ladder.
  slab(c.x1 + 2.7, c.x1 + 2.9, 0, 12.5, -124, -41, col("#1b7f86"));
  slab(c.x1 + 2.6, c.x1 + 2.85, 12.5, 13.3, -124, -41, col("#f3e6cc"));
  slab(c.x1 + 2.6, c.x1 + 2.85, 9.4, 11, -124, -41, col("#e8633a"));
  // The score, in lamps: seven bars a figure.
  const [bx, bz, by] = [c.x1 + 1.6, (c.z0 + c.z1) / 2, 15.2];
  slab(bx, bx + 1, by, by + 8.6, bz - 11, bz + 11, col("#141a28"));
  for (const [y0, y1, z0, z1] of [[by + 8.6, by + 9.1, bz - 11.4, bz + 11.4], [by - 0.5, by, bz - 11.4, bz + 11.4], [by, by + 8.6, bz - 11.4, bz - 11], [by, by + 8.6, bz + 11, bz + 11.4]] as const) slab(bx - 0.2, bx + 1.1, y0, y1, z0, z1, col("#e8633a"), { glow: c3(1.6, 0.5, 0.2) });
  const SEG: Record<string, string> = { "0": "abcdef", "1": "bc", "2": "abged", "7": "abc", "8": "abcdefg", "9": "abcdfg" };
  const digit = (d: string, z: number, y: number, h: number, on: THREE.Color, glow: THREE.Color) => {
    const w = h * 0.52, t = h * 0.12, m = { glow, dayGlow: on };
    // (One reads it looking toward +x, so its right is +z.)
    const box = (dz0: number, dz1: number, y0: number, y1: number) => slab(bx - 0.12, bx, y + y0, y + y1, z + dz0, z + dz1, on, m);
    for (const s of SEG[d] ?? "") {
      if (s === "a") box(0, w, h - t, h);
      if (s === "g") box(0, w, h / 2 - t / 2, h / 2 + t / 2);
      if (s === "d") box(0, w, 0, t);
      if (s === "b") box(w - t, w, h / 2, h);
      if (s === "c") box(w - t, w, 0, h / 2);
      if (s === "f") box(0, t, h / 2, h);
      if (s === "e") box(0, t, 0, h / 2);
    }
  };
  const [amber, white] = [c3(1.25, 0.72, 0.2), c3(1.1, 1.1, 1.05)];
  for (const [d, z] of [["1", bz - 8.6], ["9", bz - 5.4], ["1", bz + 2.4], ["7", bz + 5.6]] as const) digit(d, z, by + 2, 5, z < bz ? amber : white, z < bz ? c3(6, 3.1, 0.7) : c3(4.4, 4.4, 4.2));
  for (const y of [by + 3.4, by + 5.6]) ball(bx - 0.1, y, bz, 0.42, amber, { glow: c3(5, 2.6, 0.6), dayGlow: amber }, 0);
  halos.push({ at: [bx - 2, by + 4.4, bz], size: 30, kind: 0, c: c3(0.3, 0.15, 0.05) });
  // A rack of balls by the near basket.
  const [rx, rz] = [c.x0 + 9, c.z1 - 3.4];
  for (const dz of [-0.5, 0.5]) for (const y of [1.2, 2.6]) bar([rx - 2.6, y, rz + dz], [rx + 2.6, y, rz + dz], 0.07, k.steel);
  for (const y of [1.65, 3.05]) for (let i = 0; i < 5; i++) basketball(k, rx - 2 + i, y, rz, 0.45, i * 1.3 + y);
  await rest();
}

/** Houses where there was only ground and sky: over the lot on the right, across the side street on the left, and round the street's back. */
export async function farHouses(k: Tools, rest: () => Promise<void> | void): Promise<void> {
  const { F, L, flats, ledge, slab, tube, awning, T } = k;
  const stone = col("#e6dccb");
  /** `a` to `b`: left to right as one faces it. */
  const house = async (a: V3, b: V3, floors: number, plain: typeof L.brickPlain, bays: typeof L.brickBay, cloth?: typeof L.awnTeal, out: V3 = [0, 0, 0]) => {
    const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 11)), top = 13.5 + floors * 10.5;
    F.wall([a[0], 0, a[2]], [b[0], 0, b[2]], 13.5, plain, { cell: 8 });
    flats(a, b, 13.5, floors, 10.5, n, bays, 0.5, 7);
    ledge(a, b, 13, 13.7, 0, 0.7, stone);
    ledge(a, b, top, top + 1.6, 0, 1.1, stone);
    if (cloth) awning([a[0], 11.6, a[2]], [b[0], 11.6, b[2]], out, 2.6, cloth);
    await rest();
  };
  const tree = (x: number, z: number, s = 1) => leafyTree(k, x, z, 9 * s, 5.6 * s);
  const tank = (x: number, y: number, z: number) => {
    for (const [dx, dz] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]] as const) tube(x + dx, z + dz, y, y + 7, 0.25, 0.25, col("#3a3f48"));
    tube(x, z, y + 7, y + 14, 4, 4, col("#8a5a44"));
    T.add(new THREE.ConeGeometry(4.5, 2.8, 10), col("#6d4a35"), new THREE.Matrix4().makeTranslation(x, y + 15.4, z));
  };
  // Right of the far end: a row behind the lot, trees along its fence.
  await house([118, 0, -226], [118, 0, -192], 3, L.brickPlain, L.brickBay, L.awnTeal, [-5, 0, 0]);
  await house([116, 0, -192], [116, 0, -160], 2, L.coralPlain, L.coralBay);
  await house([118, 0, -160], [118, 0, -127], 3, L.creamBay[0]!, L.creamBay, L.awnTeal, [-5, 0, 0]);
  tank(130, 36, -176);
  for (const [x, z, s] of [[88, -138, 1.1], [90, -164, 1.25], [87, -188, 1], [98, -208, 1.3]] as const) tree(x, z, s);
  slab(84, 118, 0, 0.35, -240, -120, col("#a99a80"));
  await rest();
  // Left: Gym Street's houses go on past the corner, and one stands across the end of the block.
  await house([-116, 0, -84], [-116, 0, -118], 2, L.coralPlain, L.coralBay, L.awnTeal, [5, 0, 0]);
  await house([-118, 0, -118], [-118, 0, -152], 3, L.brickPlain, L.brickBay);
  tank(-128, 47, -134);
  for (const [x, z, s] of [[-92, -102, 1.2], [-96, -126, 1.05]] as const) tree(x, z, s);
  slab(-116, -70, 0.02, 0.4, -152, -128, col("#cdbfa6"));
}

/** At the corner of Gym Street: the Old Gym's name over the pavement with an arrow of lamps, and lights across the street's mouth. */
export function gymThisWay(k: Tools): void {
  const { G, M, slab, bar, ball, halos, slung, paleBulb } = k;
  const [z0, z1, y] = [-134.5, -156, 14.2], frame = col("#e8633a");
  slab(-24, -23.1, y - 0.4, y + 4.8, z1 - 0.4, z0 + 0.4, col("#141a28"));
  G.wall([-23.02, y + 0.1, z0], [-23.02, y + 0.1, z1], 4.2, M.gymName, { cell: 6, tint: c3(1.5, 1.4, 1.3), glow: c3(2.2, 1.7, 1.0) });
  for (const [a, b] of [[y - 0.6, y - 0.3], [y + 4.7, y + 5]] as const) slab(-24, -22.95, a, b, z1 - 0.5, z0 + 0.5, frame, { glow: c3(2.4, 0.8, 0.3) });
  // (The arrow stands on the corner itself, out from the wall, and points round it.)
  const [ax, ay, az] = [-22.4, 17, -131.2], on = { glow: c3(6, 3.6, 1.2), dayGlow: c3(1.15, 0.72, 0.3) };
  bar([ax + 4.4, ay, az], [ax - 1.6, ay, az], 0.34, frame, 0.34, c3(2.2, 0.8, 0.3));
  for (const s of [-1, 1]) bar([ax - 1.8, ay, az], [ax + 0.4, ay + s * 2, az], 0.34, frame, 0.34, c3(2.2, 0.8, 0.3));
  for (let i = 0; i < 6; i++) ball(ax + 4 - i * 1.05, ay, az + 0.4, 0.2, paleBulb, on, 0);
  for (const s of [-1, 1]) for (const u of [0.35, 0.8]) ball(ax - 1.8 + 2.2 * u, ay + s * 2 * u, az + 0.4, 0.2, paleBulb, on, 0);
  halos.push({ at: [ax + 1, ay, az + 1], size: 13, kind: 0, c: c3(0.45, 0.2, 0.07) });
  slung([-24.2, 17, -98.5], [-24.2, 17, -131.8], 2.4, 9);
}
/** The rail that stands where the map ends (solids.ts) ran across Gym Street's mouth: it looked shut, and he is round the corner long before it. */
export function gymStaysOpen(root: THREE.Object3D): void {
  const rail = root.getObjectByName("edge rail") as THREE.InstancedMesh | undefined;
  if (!rail) return;
  const m = new THREE.Matrix4();
  let n = 0;
  for (let i = 0; i < rail.count; i++) {
    rail.getMatrixAt(i, m);
    if (m.elements[12]! > -30) rail.setMatrixAt(n++, m);
  }
  rail.count = n;
  rail.instanceMatrix.needsUpdate = true;
}
