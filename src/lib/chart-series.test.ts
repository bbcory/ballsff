import { describe, expect, it } from "vitest";
import { cellNumber, mean, trendTakeaway, windowed } from "./chart-series";

describe("chart-series", () => {
  it("parses cells and leaves blanks empty", () => {
    expect(cellNumber("7-12")).toBe(7);
    expect(cellNumber("45.5%")).toBe(45.5);
    expect(cellNumber("—")).toBeNull();
    expect(cellNumber("")).toBeNull();
  });
  it("windows the latest games", () => {
    expect(windowed([1, 2, 3, 4, 5, 6, 7], "l5")).toEqual([3, 4, 5, 6, 7]);
  });
  it("skips missing games in averages", () => {
    expect(mean([10, null, 20])).toBe(15);
  });
  it("describes a rise", () => {
    expect(trendTakeaway([10, 10, 10, 20, 20, 20], "Points")).toBe("Points up 100% last 3 (20 vs 10)");
    expect(trendTakeaway([1, 2], "Points")).toBeNull();
  });
});
