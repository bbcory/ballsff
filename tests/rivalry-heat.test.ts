import { describe, expect, it } from "vitest";
import { buildSeries, heatLabel, rivalryHeat, rivalryOfWeek, type SeriesGame } from "../src/lib/rivalry-series";

const g = (season: number, week: number, homeId: string, awayId: string, homePts: number, awayPts: number, playoff = false): SeriesGame =>
  ({ season, week, homeId, awayId, homePts, awayPts, playoff });

describe("rivalryHeat", () => {
  it("scores an even, close, long series with playoff meetings high", () => {
    const [s] = buildSeries([
      g(2023, 3, "a", "b", 110, 104), g(2023, 15, "a", "b", 98, 101, true), g(2024, 5, "b", "a", 120, 117),
      g(2024, 12, "a", "b", 130, 90), g(2025, 2, "a", "b", 101, 99), g(2025, 16, "b", "a", 115, 108, true),
    ]);
    const h = rivalryHeat(s!, 2025);
    expect(h.score).toBeGreaterThanOrEqual(70);
    expect(h.reasons).toContain("Series tied 3–3");
    expect(h.reasons).toContain("Met 2 times in the playoffs");
    expect(heatLabel(h.score)).not.toBe("Early days");
  });
  it("keeps a single blowout low", () => {
    const [s] = buildSeries([g(2025, 1, "a", "b", 150, 80)]);
    expect(rivalryHeat(s!, 2025).score).toBeLessThan(30);
  });
  it("cools off pairs that haven't met lately", () => {
    const games = [g(2019, 1, "a", "b", 100, 99), g(2019, 8, "b", "a", 100, 99), g(2020, 4, "a", "b", 100, 98), g(2020, 9, "b", "a", 101, 97)];
    const [s] = buildSeries(games);
    expect(rivalryHeat(s!, 2026).score).toBeLessThan(rivalryHeat(s!, 2020).score);
  });
});

describe("rivalryOfWeek", () => {
  it("picks this week's hottest pairing", () => {
    const series = buildSeries([
      g(2025, 1, "a", "b", 100, 99), g(2025, 8, "b", "a", 100, 99), g(2025, 12, "a", "b", 100, 98), g(2025, 15, "a", "b", 90, 95, true),
      g(2025, 2, "c", "d", 150, 60), g(2025, 9, "c", "d", 140, 70),
    ]);
    const pick = rivalryOfWeek(series, [{ homeId: "d", awayId: "c" }, { homeId: "b", awayId: "a" }], 2025);
    expect(pick?.pair).toEqual({ homeId: "b", awayId: "a" });
  });
  it("returns null when nobody has met", () => {
    expect(rivalryOfWeek([], [{ homeId: "a", awayId: "b" }])).toBeNull();
  });
});
