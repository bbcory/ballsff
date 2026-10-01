import { describe, expect, it } from "vitest";
import { depthCredit, tradeValueShare } from "../src/lib/trade-value";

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

describe("tradeValueShare", () => {
  it("credits each team with the package it receives", () => {
    expect(tradeValueShare(40, 60)).toEqual({ a: 60, b: 40 });
  });

  it("always totals 100 and safely handles empty value", () => {
    const split = tradeValueShare(17, 18);
    expect(split.a + split.b).toBe(100);
    expect(tradeValueShare(0, 0)).toEqual({ a: 50, b: 50 });
  });
});
