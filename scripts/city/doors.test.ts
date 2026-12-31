import { describe, expect, it } from "vitest";
import { atGate, FIELD_GROUND, goesInLot, LOT_AT } from "./football-map";
import { goesIn } from "./drip-shop";
import { GYM_ST, HOOPS_ST, walksOn, type StreetMap } from "./hoops-walk";
import { free, roomAt, STREET, walk, type Ground } from "./walk-map";

/** Every door of the four streets takes him in from five sides. (The Cage's did not from straight south: its open gate held him 6.5 ft off.) */

type Spot = readonly [x0: number, x1: number, z0: number, z1: number];
const boxes = (spots: readonly Spot[]) => spots.map(([x0, x1, z0, z1]) => ({ name: "built", x0, x1, z0, z1 }));
type Step = (x: number, z: number, dx: number, dz: number, keep: { side: number }) => [number, number];

/** What the scenes build in front of a door, beyond what the maps say (read off the built City, window.MADE, on 28 Dec 2026). */
const CAGE_GATE: readonly Spot[] = [[20, 21, -96, -95.5], [20.5, 23, -95.5, -95], [23, 25, -95, -94.5], [22.5, 23, -99, -95.5], [22, 23.5, -95.5, -95], [22.5, 23, -95, -93]];
const CORAL: readonly Spot[] = [
  [-27, -20, -64.9, -64.4], [-21.5, -20.5, -64.4, -63.9], [-24, -23, -65.9, -64.9], [-27, -23.5, -59.4, -58.9], [-28, -23.5, -58.4, -53.4],
  [-28, -23.5, -46.9, -43.4], [-24, -22.5, -42.4, -41.4], [-25.5, -23.5, -37.9, -37.4], [-27.5, -23.5, -36.9, -26.9],
  [-24, -23.5, -26.9, -17.9], [-26.5, -23.5, -16.9, -4.9], [-26.5, -22, -4.9, -2.4], [-22.5, -22, -2.4, -1.9], [-24, -22, 5.1, 5.6], [-26.5, -22, 5.6, 7.6],
  [-17.5, -14, 5.9, 7.2], [-18.5, -17, -74.9, -74.4],
];
const LOT_GATE: readonly Spot[] = [[23.5, 25.5, -115, -114], [23.5, 27, -114, -113.5], [23.5, 25.5, -113.5, -113], [23.5, 25.5, -103, -102.5], [23.5, 27, -102.5, -102], [23.5, 25.5, -102, -101]];

/** Walks from 11 ft off (nearer where something stands there; toward `from`) at the spot (tx, tz): does he get in on the way? */
function getsIn(step: Step, ok: (x: number, z: number) => boolean, tx: number, tz: number, from: readonly [number, number], inHere: (x: number, z: number, way: number) => boolean): boolean {
  const l = Math.hypot(...from);
  const off = [11, 10, 9, 8, 7].find((d) => ok(tx + (from[0] / l) * d, tz + (from[1] / l) * d));
  expect(off, `somewhere free to start from, toward ${from}`).toBeDefined();
  let [x, z] = [tx + (from[0] / l) * off!, tz + (from[1] / l) * off!];
  const keep = { side: 0 };
  for (let i = 0; i < 200; i++) {
    const [dx, dz] = [tx - x, tz - z], d = Math.hypot(dx, dz) || 1;
    if (inHere(x, z, Math.atan2(dx, dz))) return true;
    [x, z] = step(x, z, (dx / d) * 0.3, (dz / d) * 0.3, keep);
  }
  return false;
}

describe("Hoops Street's and Gym Street's doors", () => {
  const AROUND: Record<string, readonly (readonly [number, number])[]> = {
    cage: [[0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]],
    gym: [[0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]],
    shore: [[-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0]],
    sole: [[1, 0], [1, -1], [1, 1], [0, 1], [0, -1]],
  };
  const streets: readonly (readonly [StreetMap, readonly Spot[]])[] = [[HOOPS_ST, CAGE_GATE], [GYM_ST, []]];
  for (const [map, built] of streets)
    for (const door of map.doors)
      it(`${door.name} takes him in from five sides`, () => {
        const on = walksOn({ ...map, boxes: [...map.boxes, ...boxes(built)] });
        for (const from of AROUND[door.id]!)
          expect(getsIn((x, z, dx, dz, k) => on.walk(x, z, dx, dz, [], k), on.free, door.x, door.z, from, (x, z) => on.door(x, z)?.id === door.id), `${door.id} from ${from}`).toBe(true);
      });
});

describe("Coral Street's doors", () => {
  const g: Ground = { ...STREET, boxes: [...STREET.boxes, ...boxes(CORAL)] };
  const step: Step = (x, z, dx, dz, k) => walk(x, z, dx, dz, [], k, g);
  const ok = (x: number, z: number) => free(x, z, [], g);
  const FRONT: readonly (readonly [number, number])[] = [[1, 0], [1, 0.4], [1, -0.4], [1, 0.8], [1, -0.8]];
  const fronts = [["THE SHOE WALL", 1.85], ["DRIP SHOP", -39.35], ["FRESH CUTS", -61.9], ["YOUR PLACE", -22.3]] as const;
  for (const [name, z0] of fronts)
    it(`${name} takes him in from five sides`, () => {
      const inHere = (x: number, z: number, way: number) => (name === "DRIP SHOP" ? goesIn(x, z, way, true) : roomAt(x, z, way, true) === name);
      for (const from of FRONT) expect(getsIn(step, ok, -24, z0, from, inHere), `${name} from ${from}`).toBe(true);
    });
  it("PACK DAY takes him in from five sides", () => {
    for (const from of [[0, 1], [0.4, 1], [-0.4, 1], [0.8, 1], [-0.8, 1]] as const)
      expect(getsIn(step, ok, -14, STREET.bounds.z0, from, (x, z) => roomAt(x, z, Math.PI, true) === "PACK DAY"), `from ${from}`).toBe(true);
  });
});

describe("Field Street's gate", () => {
  const g: Ground = { ...FIELD_GROUND, boxes: [...FIELD_GROUND.boxes, ...boxes(LOT_GATE)] };
  it("the Lot takes him in from five sides", () => {
    for (const from of [[-1, 0], [-1, 0.4], [-1, -0.4], [-1, 0.8], [-1, -0.8]] as const)
      expect(
        getsIn((x, z, dx, dz, k) => walk(x, z, dx, dz, [], k, g), (x, z) => free(x, z, [], g), LOT_AT.fence + 4, (LOT_AT.gate[0] + LOT_AT.gate[1]) / 2, from, (x, z, way) => atGate(x, z) || goesInLot(x, z, way, true)),
        `from ${from}`,
      ).toBe(true);
  });
});
