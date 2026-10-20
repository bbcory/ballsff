import { describe, expect, it } from "vitest";
import { calibrated, combine, expectedPpr, gradeCall, percentile, tierFor, type Signal } from "./breakout-model";

const s = (key: Signal["key"], score: number | null): Signal => ({ key, label: key, score, detail: null });

describe("breakout model", () => {
  it("skips missing signals and needs at least three", () => {
    expect(combine([s("growth", 80), s("volume", null), s("gap", 60)], "ros")).toBeNull();
    const v = combine([s("growth", 80), s("volume", null), s("gap", 60), s("xgap", 70)], "ros");
    expect(v).toBeGreaterThan(60);
    expect(v).toBeLessThan(80);
  });
  it("tiers: safe at 60%+, bold 35–60, long below", () => {
    expect(tierFor(90, 90, false).tier).toBe("safe");
    expect(tierFor(55, 50, false).tier).toBe("bold");
    expect(tierFor(30, 20, false).tier).toBe("long");
  });
  it("a pick that depends on an injury ahead of him is always a long shot under 35%", () => {
    const t = tierFor(99, 99, true);
    expect(t.tier).toBe("long");
    expect(t.confidence).toBeLessThan(35);
  });
  it("expected points from usage: 8 targets + 1 red-zone look for a WR", () => {
    expect(Math.round(expectedPpr("WR", 8, 0, 1) * 10) / 10).toBe(14.5);
  });
  it("percentile needs four peers and ignores nulls", () => {
    expect(percentile(5, [1, 2, null])).toBeNull();
    expect(percentile(4, [1, 2, 3, 4])).toBe(88);
  });
  it("grades: hit at +20% per game, pending without games", () => {
    expect(gradeCall(10, 16, 12)).toBe("hit");
    expect(gradeCall(10, 16, 11)).toBe("miss");
    expect(gradeCall(10, 16, null)).toBe("pending");
  });
  it("football chance follows the backtest: higher score never means lower chance", () => {
    let prev = -1;
    for (let sc = 0; sc <= 100; sc += 5) { const c = calibrated(sc, "ros"); expect(c).toBeGreaterThanOrEqual(prev); prev = c; }
    expect(Math.round(calibrated(65, "ros"))).toBe(31);
  });
  it("backtested tiers: 30%+ safe, 18–30 bold, dependent calls are long shots", () => {
    expect(tierFor(75, null, false, "ros").tier).toBe("safe");
    expect(tierFor(55, null, false, "ros").tier).toBe("bold");
    expect(tierFor(75, null, true, "ros").tier).toBe("long");
  });
});
