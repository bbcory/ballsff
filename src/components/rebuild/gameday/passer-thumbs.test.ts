import { expect, it } from "vitest";
import { pullOf, pushOf, thumbAt, type PullState } from "./passer-thumbs";

it("the left half moves him, the right half throws", () => {
  expect([0, 200, 421, 422, 700].map((x) => thumbAt(x, 844))).toEqual(["move", "move", "move", "throw", "throw"]);
});
it("a thumb that lies still doesn't move him, and a long push is never more than all of it", () => {
  expect(pushOf(3, -4)).toEqual([0, 0]);
  expect(pushOf(0, -90)).toEqual([0, -1]);
  expect(Math.hypot(...pushOf(20, 10))).toBeCloseTo(Math.hypot(20, 10) / 45);
});
it("a wobble is no throw, a pull that comes back to where it began is called off, and a short one stays a throw", () => {
  const go = (...far: number[]) => far.reduce<PullState>((s, x) => pullOf(s, x), "none");
  expect([go(5, 14, 23, 9), go(10, 30, 60), go(40, 80, 6), go(40, 8, 50), go(40, 16)]).toEqual(["none", "pull", "off", "pull", "pull"]);
});
