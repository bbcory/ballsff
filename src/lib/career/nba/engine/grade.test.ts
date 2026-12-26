import { describe, expect, it } from "vitest";
import { gradeOf, ORDINARY, spreadOf } from "./grade";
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
