import { expect, it } from "vitest";
import { HOOPS_ST, walksOn } from "./hoops-walk";
import { across, beside, LIFT, lifted } from "./road-gate";
import { press, pressing, waited } from "./walk-map";

it("the barrier comes up in its time and stays up, and down again where the street is gone", () => {
  let up = 0;
  for (let i = 0; i < 30; i++) up = lifted(up, true, LIFT / 20);
  expect(up).toBe(1);
  expect(lifted(up, false, LIFT)).toBe(0);
  expect(lifted(0, false, 1)).toBe(0);
});

it("it spans all of the line where somebody can stand, so nobody walks round it", () => {
  const way = { axis: "z" as const, at: 31, side: 1 as const };
  const [a, b] = across((x, z) => z < 31 && x >= -20 && x <= 24, way);
  expect(a).toBeLessThan(-20);
  expect(b).toBeGreaterThan(24);
  expect(across(() => false, way)).toEqual([-12, 12]);
});

it("one who waited at the line with the thumb down walks on the moment it opens", () => {
  const w = walksOn(HOOPS_ST), step = (x: number, z: number, dx: number, dz: number, keep: { side: number; clear?: number }) => w.walk(x, z, dx, dz, [], keep);
  let [x, z] = [2, 27];
  const k = pressing();
  for (let i = 0; i < 300; i++) {
    [x, z] = press(k, x, z, 0, 17, 1 / 30, step);
    if (z > 31) (z = 31), waited(k);
  }
  expect(z).toBeCloseTo(31, 1);
  for (let i = 0; i < 30; i++) [x, z] = press(k, x, z, 0, 17, 1 / 30, step);
  expect(z).toBeGreaterThan(31.5);
});

it("the worker stands a step to the side of him, never before him, and stays on the barrier", () => {
  for (const at of [-20, -3, 0, 7, 19]) {
    expect(Math.abs(beside(at, 21) - at)).toBeCloseTo(2.8);
    expect(beside(at, 21)).toBeLessThanOrEqual(20);
  }
});
