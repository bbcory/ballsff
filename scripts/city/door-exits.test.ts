import { describe, expect, it } from "vitest";
import { OUT_AT } from "./drip-shop";
import { CAGE_VIEW, HOOPS_ST, walksOn } from "./hoops-walk";
import { CAM, OUT_VIEW, ROOMS, SEAT, STREET, free, walk, type Ground } from "./walk-map";
import { backOf, camOf, type Seat } from "./you-walk";

/** Where a point lands in the picture of a phone lying down (874 x 402, 38 degrees high): -1..1 is inside. */
function seen(c: { from: number[]; to: number[] }, p: number[]) {
  const sub = (a: number[], b: number[]) => [a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!];
  const dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
  const unit = (a: number[]) => a.map((n) => n / Math.hypot(...a));
  const f = unit(sub(c.to, c.from)), r = unit([-f[2]!, 0, f[0]!]), up = [r[1]! * f[2]! - r[2]! * f[1]!, r[2]! * f[0]! - r[0]! * f[2]!, r[0]! * f[1]! - r[1]! * f[0]!];
  const d = sub(p, c.from), z = dot(d, f), t = Math.tan((19 * Math.PI) / 180);
  return { u: dot(d, r) / (z * t * (874 / 402)), v: dot(d, up) / (z * t), z };
}
/** A second after he comes out: the camera has eased to where it stands. His head and feet are in, and nothing solid is between. */
function whole(x: number, z: number, yaw: number, seat: Seat) {
  const back = CAM.back + (backOf(x, z, yaw, seat) - CAM.back) * (1 - Math.exp(-7));
  const c = camOf(x, 0, z, yaw, 0, back, seat);
  for (const y of [0, 6.4]) {
    const s = seen(c, [x, y, z]);
    expect(s.z).toBeGreaterThan(3);
    expect(Math.abs(s.u)).toBeLessThan(0.9);
    expect(Math.abs(s.v)).toBeLessThan(0.97);
  }
  for (let k = 0; k < 0.9; k += 0.03) expect(seat.tall(c.from[0]! + (x - c.from[0]!) * k, c.from[2]! + (z - c.from[2]!) * k), `solid ${k.toFixed(2)} of the way`).toBe(false);
}

/** Five feet and more from where he was put: straight away from the door, and along its front (one way may end at the street's edge). */
function leaves(x: number, z: number, way: number, g: Ground) {
  const [away, left, right] = [0, Math.PI / 2, -Math.PI / 2].map((turn) => {
    const [ex, ez] = walk(x, z, Math.sin(way + turn) * 7, Math.cos(way + turn) * 7, [], { side: 0 }, g);
    return Math.hypot(ex - x, ez - z);
  });
  expect(away).toBeGreaterThanOrEqual(5);
  expect(Math.max(left!, right!)).toBeGreaterThanOrEqual(5);
  expect(Math.min(left!, right!)).toBeGreaterThanOrEqual(4);
}

describe("out of every door", () => {
  const doors = { "DRIP SHOP": OUT_AT, ...ROOMS } as Record<string, readonly [number, number, number]>;
  for (const [name, [x, z]] of Object.entries(doors))
    it(`${name}: he stands free, can walk off, and is whole in the picture`, () => {
      expect(free(x, z)).toBe(true);
      expect([0, 1, 2, 3, 4, 5, 6, 7].filter((i) => free(x + Math.sin((i * Math.PI) / 4) * 0.8, z + Math.cos((i * Math.PI) / 4) * 0.8)).length).toBeGreaterThanOrEqual(5);
      whole(x, z, OUT_VIEW, SEAT);
    });
  for (const [name, [x, z, way]] of Object.entries(doors))
    it(`${name}: five feet away and nothing holds him`, () => leaves(x, z, way, STREET));
  it("THE CAGE: whole in the picture, the fence not between", () => {
    const map = walksOn(HOOPS_ST);
    whole(HOOPS_ST.doors[0]!.x, HOOPS_ST.doors[0]!.z, CAGE_VIEW, map.seat);
  });
});
