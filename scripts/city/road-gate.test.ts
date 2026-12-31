import { expect, it } from "vitest";
import { across, LIFT, lifted } from "./road-gate";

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
