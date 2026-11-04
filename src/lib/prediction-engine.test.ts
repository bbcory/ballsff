import { describe, expect, it } from "vitest";
import { clearsForecastDepth, forecastBoard, forecastPullDepth, percentile, RELEVANCE_FLOORS, scriptFit, slope, type Forecast } from "./prediction-engine";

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

describe("player pull-depth recommendations", () => {
  const candidate = (pos: string, points: number, expected: number | null = null) => ({ pos, player: { perWeek: points }, metrics: { expected } }) as Forecast;
  it("separates starter, deeper and sleeper bands at every skill position", () => {
    expect(RELEVANCE_FLOORS.starter).toEqual({ QB: 18, RB: 12, WR: 12, TE: 9 });
    expect(RELEVANCE_FLOORS.deeper).toEqual({ QB: 15, RB: 9, WR: 9, TE: 7 });
    expect(RELEVANCE_FLOORS.sleeper).toEqual({ QB: 12, RB: 6, WR: 6, TE: 4 });
    for (const pos of ["QB", "RB", "WR", "TE"]) {
      const player = candidate(pos, RELEVANCE_FLOORS.deeper[pos] ?? 0);
      expect(clearsForecastDepth(player, "buy_low", "deeper")).toBe(true);
      expect(clearsForecastDepth(player, "buy_low", "starter")).toBe(false);
      expect(clearsForecastDepth(player, "buy_low", "sleeper")).toBe(false);
      expect(forecastPullDepth(candidate(pos, RELEVANCE_FLOORS.starter[pos] ?? 0))).toBe("starter");
      expect(forecastPullDepth(candidate(pos, (RELEVANCE_FLOORS.deeper[pos] ?? 0) - 0.1))).toBe("sleeper");
    }
  });
  it("breakouts can qualify through workload but sells need existing projection value", () => {
    const player = candidate("RB", 4, 12);
    expect(clearsForecastDepth(player, "breakout", "sleeper")).toBe(true);
    expect(clearsForecastDepth(player, "breakout", "starter")).toBe(false);
    expect(clearsForecastDepth(player, "sell_high", "sleeper")).toBe(false);
    expect(clearsForecastDepth(candidate("RB", 4), "breakout", "sleeper")).toBe(false);
    expect(clearsForecastDepth(candidate("K", 12), "breakout", "starter")).toBe(false);
  });
  it("filters before taking the top picks and keeps rating order", () => {
    const rows = [10, 13, 15].map((points, i) => ({ ...candidate("WR", points), id: String(i), scores: { buy_low: 90 - i, breakout: 90 - i, sell_high: 90 - i }, confidence: 80 }));
    expect(forecastBoard(rows, "buy_low", "ALL", 1, "starter").map(f => f.id)).toEqual(["1"]);
    expect(forecastBoard(rows, "buy_low", "ALL", 3, "deeper").map(f => f.id)).toEqual(["0"]);
    expect(forecastBoard(rows, "buy_low", "ALL", 3, "starter").map(f => f.id)).toEqual(["1", "2"]);
  });
});
