import { describe, expect, it } from "vitest";
import { beginsAt } from "./town-clock";

const at = (h: number, m = 0) => new Date(2026, 11, 27, h, m);
describe("the hour the town begins at", () => {
  it("is the phone's own, to the minute", () => {
    expect(beginsAt(null, at(18, 30))).toBe(18.5);
    expect(beginsAt(null, at(0, 15))).toBe(0.25);
  });
  it("goes on where he left it within an hour, and not after", () => {
    const left = { hour: 3.2, at: at(12).getTime() };
    expect(beginsAt(left, at(12, 59))).toBe(3.2);
    expect(beginsAt(left, at(13, 1))).toBeCloseTo(13 + 1 / 60);
  });
  it("does not trust a clock that was put back, or a number that is none of the day's", () => {
    expect(beginsAt({ hour: 3, at: at(14).getTime() }, at(12))).toBe(12);
    expect(beginsAt({ hour: 99, at: at(12).getTime() }, at(12, 5))).toBeCloseTo(12 + 5 / 60);
  });
});
