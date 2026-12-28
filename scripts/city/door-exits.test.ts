import { describe, expect, it } from "vitest";
import { goesIn, OUT_AT } from "./drip-shop";
import { CAGE_VIEW, HOOPS_ST, walksOn } from "./hoops-walk";
import { BODY, CAM, outView, putAt, ROOMS, roomAt, SEAT, STICK, STREET, free, goes, press, pressing, QUEUE, turnTo, walk, type Ground } from "./walk-map";
import { across, comesOut, MEET } from "./town";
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
      whole(x, z, outView(name), SEAT);
    });
  for (const [name, [x, z, way]] of Object.entries(doors))
    it(`${name}: five feet away and nothing holds him`, () => leaves(x, z, way, STREET));
  /** The thumb up for a second, as the picture looks from there. */
  const up = (x: number, z: number, yaw: number) => {
    const way = goes({ x: 0, y: 1 }, camOf(x, 0, z, yaw, 0, backOf(x, z, yaw, SEAT), SEAT).seen), k = pressing();
    let [ex, ez] = [x, z], inn = false;
    for (let i = 0; i < 60; i++) {
      [ex, ez] = press(k, ex, ez, way, STICK.run, 1 / 60, (a, b, dx, dz, keep) => walk(a, b, dx, dz, [], keep));
      inn ||= Math.hypot(ex - x, ez - z) < 8 && (goesIn(ex, ez, way, true) || roomAt(ex, ez, way, true) !== null);
    }
    return { far: Math.hypot(ex - x, ez - z), inn };
  };
  for (const [name, [x, z, way]] of Object.entries(doors))
    it(`${name}: the first push up leads him away, not back in or into the wall`, () => {
      const a = up(x, z, outView(name));
      expect(a.inn).toBe(false);
      expect(a.far).toBeGreaterThan(9);
      // (He faces the street, and the picture looks no more than a right angle off that.)
      expect(Math.sin(way)).toBeGreaterThan(0.6);
      expect(Math.abs(turnTo(way, outView(name)))).toBeLessThan(Math.PI / 2);
    });
  it("back from the other parts: free, and off at once, wherever he crossed", () => {
    for (const from of ["hoops", "field"] as const)
      for (let x = -20; x <= 20; x += 1) {
        const at = across(comesOut(from, "coral", x));
        expect(free(at, MEET.coral.into), `${from} ${x}`).toBe(true);
        expect(up(at, MEET.coral.into, Math.PI).far, `${from} ${x}`).toBeGreaterThan(9);
      }
  });
  it("back from Hoops Street after dark: straight on, past the queue at Lou's, wherever he crossed", () => {
    const who = Object.entries(QUEUE).map(([name, [x, z]]) => ({ name, x, z, r: 1.1 }));
    // (Lou's stand as its meshes lie on the ground.)
    const g: Ground = { ...STREET, boxes: [...STREET.boxes.filter((b) => b.name !== "Lou's stand"), { name: "Lou's stand", x0: 14.5, x1: 27.5, z0: -5.2, z1: 6.6 }] };
    for (let x = 3; x <= 11; x += 0.5) {
      const k = pressing();
      let [px, pz] = [x, MEET.coral.into as number];
      for (let i = 0; i < 240; i++) [px, pz] = press(k, px, pz, Math.PI, STICK.run, 1 / 60, (a, b, dx, dz, keep) => walk(a, b, dx, dz, who, keep, g));
      expect(pz, `from ${x}`).toBeLessThan(-10);
    }
  });
  it("somebody standing right where he comes out: he is put beside them", () => {
    for (const [name, [x, z]] of Object.entries(doors)) {
      const who = [{ name: "somebody", x: x + 0.3, z, r: 1.1 }], [px, pz] = putAt(x, z, who);
      expect(free(x, z, who)).toBe(false);
      expect(free(px, pz, who), name).toBe(true);
      expect(Math.hypot(px - x, pz - z), name).toBeLessThan(2 * BODY + 1.5);
      expect(putAt(x, z)).toEqual([x, z]);
    }
  });
  it("THE CAGE: whole in the picture, the fence not between", () => {
    const map = walksOn(HOOPS_ST);
    whole(HOOPS_ST.doors[0]!.x, HOOPS_ST.doors[0]!.z, CAGE_VIEW, map.seat);
  });
});
