import { describe, expect, it } from "vitest";
import { depthCredit } from "../src/lib/trade-value";

describe("depthCredit", () => {
  const level = 100; // replacement level in points

  it("gives starters no depth credit (they already have full value)", () => {
    expect(depthCredit(120, level)).toBe(0);
    expect(depthCredit(100, level)).toBe(0);
  });

  it("gives true roster clutter nothing", () => {
    expect(depthCredit(50, level)).toBe(0);
    expect(depthCredit(60, level)).toBe(0);
    expect(depthCredit(0, level)).toBe(0);
  });

  it("ramps up as a bench player approaches starter-worthy", () => {
    const weak = depthCredit(70, level);
    const strong = depthCredit(95, level);
    expect(weak).toBeGreaterThan(0);
    expect(strong).toBeGreaterThan(weak);
    // A near-starter bench piece is worth ~12% of replacement, never starter money.
    expect(depthCredit(99, level)).toBeLessThan(level * 0.15);
  });

  it("handles a zero replacement level safely", () => {
    expect(depthCredit(10, 0)).toBe(0);
  });
});
