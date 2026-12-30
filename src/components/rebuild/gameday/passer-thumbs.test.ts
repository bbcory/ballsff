import { expect, it } from "vitest";
import { pushOf, thumbAt } from "./passer-thumbs";

it("the left half moves him, the right half throws", () => {
  expect([0, 200, 421, 422, 700].map((x) => thumbAt(x, 844))).toEqual(["move", "move", "move", "throw", "throw"]);
});
it("a thumb that lies still doesn't move him, and a long push is never more than all of it", () => {
  expect(pushOf(3, -4)).toEqual([0, 0]);
  expect(pushOf(0, -90)).toEqual([0, -1]);
  expect(Math.hypot(...pushOf(20, 10))).toBeCloseTo(Math.hypot(20, 10) / 45);
});
