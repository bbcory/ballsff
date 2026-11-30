import { describe, expect, it } from "vitest";
import { biggestMisses, fitTdCalibration, gradeByPosition } from "@/lib/projection-shadow";

describe("version 2 diagnostics", () => {
  it("grades each position on the same players as the season line", () => {
    const actual = new Map([["q", 20], ["w", 10], ["t", 4], ["x", 2]]);
    const v2 = new Map([["q", 15], ["w", 12], ["t", 3], ["x", 1]]);
    const sl = new Map([["q", 18], ["w", 11], ["t", 6], ["x", 1]]);
    const pos = new Map([["q", "QB"], ["w", "WR"], ["t", "TE"], ["x", "WR"]]);
    const g = gradeByPosition({ v2, sleeper: sl }, actual, pos);
    expect(g["QB"]!.v2).toMatchObject({ sampleSize: 1, mae: 5, avgBias: -5 });
    expect(g["WR"]!.v2.sampleSize).toBe(1); // x is below the startable bar for both
    expect(g["TE"]!.sleeper.avgBias).toBe(2);
  });

  it("lists the biggest misses first", () => {
    const m = biggestMisses(new Map([["a", 0], ["b", 10], ["c", 12]]), new Map([["a", 18], ["b", 11], ["c", 3]]), new Map([["a", 15]]));
    expect(m.map((x) => x.id)).toEqual(["a", "c", "b"]);
    expect(m[0]).toMatchObject({ projected: 0, actual: 18, other: 15 });
  });

  it("learns a correction that lifts a model running low, and stays put on a small sample", () => {
    // A model that projects everyone at 80% of what they score.
    const pairs = Array.from({ length: 400 }, (_, i) => { const real = 4 + (i % 20); return { projected: real * 0.8, actual: real }; });
    const cal = fitTdCalibration(pairs);
    expect(cal.stretch).toBeGreaterThan(1.1);
    const lifted = 8 + cal.stretch * (pairs[50]!.projected - 8) + cal.bias;
    expect(Math.abs(lifted - pairs[50]!.actual)).toBeLessThan(Math.abs(pairs[50]!.projected - pairs[50]!.actual));
    expect(fitTdCalibration(pairs.slice(0, 20))).toEqual({ stretch: 1, bias: 0, n: 20 });
  });
});
