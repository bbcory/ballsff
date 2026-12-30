import { expect, it } from "vitest";
import { clears, letGo, NET } from "./off-net";

it("brings a hand in the net out on his own side, and leaves one that is clear alone", () => {
  const s = clears(0.1, 0.2, 0.7, 0, 1);
  expect(Math.hypot(0.1, 0.2 + s)).toBeGreaterThan(NET.end + NET.off);
  expect(clears(0, 1.6, 0.7, 0, 1)).toBe(0);
  expect(clears(0, 0, -0.4, 0, 1)).toBe(0);
  expect(clears(0, 0, 2.4, 0, 1)).toBe(0);
});
it("without a jump on the way down", () => {
  let was = clears(0.2, 0.3, -0.3, 0, 1);
  for (let d = -0.3; d < 2.4; d += 0.05) {
    const now = clears(0.2, 0.3, d, 0, 1);
    expect(Math.abs(now - was)).toBeLessThan(0.3);
    was = now;
  }
  expect([letGo(0), letGo(1)]).toEqual([0, 1]);
});
