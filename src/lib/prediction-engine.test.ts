import { describe, expect, it } from "vitest";
import { percentile, scriptFit, slope } from "./prediction-engine";

describe("prediction engine math", () => {
  it("slope is positive for rising usage and needs 3 points", () => {
    expect(slope([10, 15, 20])).toBe(5);
    expect(slope([10, 12])).toBeNull();
  });
  it("percentile skips thin samples", () => {
    expect(percentile(5, [1, 2, 3])).toBeNull();
    expect(percentile(10, [1, 2, 3, 4, 5])).toBe(100);
    expect(percentile(null, [1, 2, 3, 4, 5])).toBeNull();
  });
  it("trailing script helps WRs and hurts RBs; no line means no signal", () => {
    const trailing = { week: 9, opp: "KC", home: false, ease: null, implied: 20, spread: 7, total: 44, script: "trailing" as const };
    expect(scriptFit("WR", trailing)!).toBeGreaterThan(scriptFit("RB", trailing)!);
    expect(scriptFit("WR", { ...trailing, script: null })).toBeNull();
  });
});

import { pickTier } from "./prediction-engine";
describe("pick tiers", () => {
  it("80+ is best of the best, 70+ strong, else solid", () => {
    expect(pickTier(80)).toBe("Best of the best");
    expect(pickTier(79)).toBe("Strong");
    expect(pickTier(69)).toBe("Solid");
  });
});

import { hasStarterValue } from "./prediction-engine";
describe("sell-high starter requirement", () => {
  it("never sells a backup/handcuff, even a productive one", () => {
    expect(hasStarterValue({ pos: "RB", perWeek: 10 }, { role: "backup" }, 30, 40)).toBe(false);
  });
  it("needs a starter's weekly points and rank", () => {
    expect(hasStarterValue({ pos: "RB", perWeek: 8.9 }, { role: "lead" }, 20, 40)).toBe(false);
    expect(hasStarterValue({ pos: "RB", perWeek: 12 }, { role: "lead" }, 41, 40)).toBe(false);
    expect(hasStarterValue({ pos: "RB", perWeek: 12 }, { role: "lead" }, 20, 40)).toBe(true);
  });
});
