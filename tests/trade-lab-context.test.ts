import { describe, expect, it } from "vitest";
import { contextSeries, sosMultiplier, talentRate } from "../src/lib/trade-lab";
import { weeklyTradeValue } from "../src/lib/trade-scale";

describe("trade lab context model", () => {
  it("gives a proven player leeway after two bad weeks", () => {
    const r = talentRate({ proj: 0, seasonPpg: 6, games: 2, recentPpg: null, priorPpg: 18, priorGames: 16 });
    expect(r.talent).toBe(15); // (6*18 + 2*6) / 8
    expect(r.leeway).toBe(0.75);
  });

  it("leeway fades once the slump keeps going", () => {
    const early = talentRate({ proj: 0, seasonPpg: 6, games: 2, recentPpg: null, priorPpg: 18, priorGames: 16 });
    const late = talentRate({ proj: 0, seasonPpg: 6, games: 12, recentPpg: 6, priorPpg: 18, priorGames: 16 });
    expect(late.talent).toBeLessThan(early.talent);
    expect(late.leeway).toBeCloseTo(1 / 3, 5);
  });

  it("caps schedule effect at ±12%", () => {
    expect(sosMultiplier(40, 20)).toBe(1.12);
    expect(sosMultiplier(5, 20)).toBe(0.88);
    expect(sosMultiplier(null, 20)).toBe(1);
  });

  it("bye weeks score zero and are never back-filled", () => {
    const s = contextSeries([10, 11, 12], new Map([[10, 15]]), 12, 1, () => 1, (w) => w === 11);
    expect(s).toEqual([15, 0, 12]);
    const v = weeklyTradeValue({ weekly: s, healthyRate: 12, injury: null, replacement: 8, starterLine: 10, playoff: [false, false, false], bye: [false, true, false] });
    expect(v.expectedPoints).toBe(27);
  });
});
