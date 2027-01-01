import { describe, expect, it } from "vitest";
import { gradeOf, night, ORDINARY, spreadOf } from "./grade";
import { learnedAt } from "./result";

describe("a player from the open builder is marked further apart", () => {
  const pro = (mean: number) => spreadOf(ORDINARY.pro, mean * 65 - 1.75, 60);
  it("an ordinary night is a 62, and good and poor ones are clearly not", () => {
    expect(pro(ORDINARY.pro)).toBe(62);
    expect(pro(0.51)).toBeGreaterThan(69);
    expect(pro(0.36)).toBeLessThan(55);
    const was = (mean: number) => gradeOf(mean * 65 - 1.75, 60);
    expect(pro(0.51) - pro(0.36)).toBeGreaterThan((was(0.51) - was(0.36)) * 1.8);
  });
  it("never leaves 0 to 100, always rises, and somebody's first game isn't thrown away", () => {
    let last = -1;
    for (let m = -1.5; m <= 1.5; m += 0.05) {
      const g = pro(m);
      expect(g).toBeGreaterThanOrEqual(last);
      last = g;
    }
    expect(last).toBeLessThanOrEqual(100);
    expect(pro(-0.2)).toBeGreaterThan(28);
    expect(spreadOf(ORDINARY.pro, 0, 0)).toBe(60);
  });
  it("a good night teaches more than a poor one, within reason", () => {
    expect(learnedAt(66, "hs")).toBe(1);
    expect(learnedAt(54)).toBeLessThan(0.9);
    expect(learnedAt(71)).toBeGreaterThan(1.1);
    expect(learnedAt(100)).toBeLessThan(1.25);
  });
});

describe("results carry the grade", () => {
  it("a huge night is an A whatever the marks said, a good one never under a B", () => {
    expect(night(39, { pts: 42, fga: 22, fta: 5 }, true)).toBeGreaterThanOrEqual(87);
    expect(night(40, { pts: 24, fga: 14, fta: 0 }, false)).toBeGreaterThanOrEqual(69);
  });
  it("many shots for few points stays poor, and an ordinary night is left to the marks", () => {
    expect(night(75, { pts: 15, fga: 25, fta: 0 }, false)).toBeLessThanOrEqual(56);
    expect(night(62, { pts: 7, fga: 6, fta: 0 }, true)).toBe(62);
  });
});
