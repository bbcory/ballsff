import { describe, expect, it } from "vitest";
import { clearsForecastDepth, forecastBoard, percentile, RELEVANCE_FLOORS, scriptFit, slope, type Forecast } from "./prediction-engine";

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

describe("league-depth recommendations", () => {
  const candidate = (pos: string, points: number, expected: number | null = null) => ({ pos, player: { perWeek: points }, metrics: { expected } }) as Forecast;
  it("10-team floors are stricter than 12-team floors at every skill position", () => {
    expect(RELEVANCE_FLOORS[10]).toEqual({ QB: 18, RB: 12, WR: 12, TE: 9 });
    expect(RELEVANCE_FLOORS[12]).toEqual({ QB: 15, RB: 9, WR: 9, TE: 7 });
    for (const pos of ["QB", "RB", "WR", "TE"]) {
      const player = candidate(pos, RELEVANCE_FLOORS[12][pos] ?? 0);
      expect(clearsForecastDepth(player, "buy_low", 12)).toBe(true);
      expect(clearsForecastDepth(player, "buy_low", 10)).toBe(false);
    }
  });
  it("breakouts can qualify through workload but sells need existing projection value", () => {
    const player = candidate("RB", 8, 12);
    expect(clearsForecastDepth(player, "breakout", 10)).toBe(true);
    expect(clearsForecastDepth(player, "sell_high", 10)).toBe(false);
    expect(clearsForecastDepth(candidate("RB", 8), "breakout", 12)).toBe(false);
  });
  it("filters before taking the top picks and keeps rating order", () => {
    const rows = [10, 13, 15].map((points, i) => ({ ...candidate("WR", points), id: String(i), scores: { buy_low: 90 - i, breakout: 90 - i, sell_high: 90 - i }, confidence: 80 }));
    expect(forecastBoard(rows, "buy_low", "ALL", 1, 10).map(f => f.id)).toEqual(["1"]);
    expect(forecastBoard(rows, "buy_low", "ALL", 3, 12).map(f => f.id)).toEqual(["0", "1", "2"]);
  });
});
