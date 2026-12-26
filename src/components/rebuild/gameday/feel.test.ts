import { describe, expect, it } from "vitest";
import { feelNow, feelOf, LOOKS, nextFeel, pushed, STICKS } from "./feel";

describe("how it feels under the thumb", () => {
  it("is A until somebody chooses, and A changes nothing", () => {
    expect(feelNow()).toBe("A");
    expect(feelOf({})).toBe("A");
    expect(feelOf({ feel: "C" })).toBe("C");
    expect(LOOKS.A).toBeNull();
    expect([nextFeel("A"), nextFeel("B"), nextFeel("C")]).toEqual(["B", "C", "A"]);
  });
  it("runs flat out from two fifths of the way, walks below, and doesn't stutter on the line", () => {
    expect(pushed(0.05, false)).toBe(0);
    expect(pushed(0.4, false)).toBe(1);
    expect(pushed(1, false)).toBe(1);
    expect(pushed(0.3, false)).toBeLessThanOrEqual(STICKS.walk);
    expect(pushed(0.35, true)).toBe(1);
    expect(pushed(0.35, false)).toBeLessThan(0.5);
    for (let r = 0, was = 0; r <= 1; r += 0.01) expect(pushed(r, false)).toBeGreaterThanOrEqual((was = Math.min(was, 1)));
  });
});
