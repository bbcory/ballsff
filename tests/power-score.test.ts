import { describe, expect, it } from "vitest";
import { powerScores, powerWeights, scheduleMetrics, type PowerInput } from "../src/lib/power-score";

const t = (id: string, o: Partial<PowerInput>): PowerInput => ({ id, winPct: 0.5, ppg: 110, recent: 110, strength: 110, rating: 110, allPlay: 0.5, projWinPct: 0.5, ...o });

describe("power score (v2)", () => {
  it("is not decided by record alone: a stacked 2-3 team outranks a thin 3-2 team", () => {
    const order = powerScores([
      t("lucky", { winPct: 0.6, ppg: 100, recent: 98, rating: 99, allPlay: 0.35, projWinPct: 0.52 }),
      t("stacked", { winPct: 0.4, ppg: 118, recent: 125, rating: 124, allPlay: 0.7, projWinPct: 0.55 }),
      t("mid", { winPct: 0.5, ppg: 108, recent: 108, rating: 108 }),
    ], 5).map((s) => s.id);
    expect(order[0]).toBe("stacked");
  });

  it("record still matters when everything else is equal", () => {
    const order = powerScores([t("a", { winPct: 0.2 }), t("b", { winPct: 0.8 })], 8).map((s) => s.id);
    expect(order).toEqual(["b", "a"]);
  });

  it("same record: the team that outscored more of the league each week (all-play) ranks higher", () => {
    const r = powerScores([t("soft", { allPlay: 0.4 }), t("hard", { allPlay: 0.65 }), t("mid", {})], 8);
    expect(r[0]!.id).toBe("hard");
  });

  it("a tougher rest-of-season schedule (lower projected finish) lowers the score", () => {
    const r = powerScores([t("tough", { projWinPct: 0.4 }), t("soft", { projWinPct: 0.62 }), t("mid", {})], 8);
    expect(r[0]!.id).toBe("soft");
  });

  it("late in the season the record side (résumé + outlook) carries more than half", () => {
    const w = powerWeights(1);
    expect(w.resume + w.outlook).toBeGreaterThan(0.5);
  });

  it("all-play counts every team outscored", () => {
    const s: Record<string, number> = { a: 120, b: 100, c: 80 };
    const m = scheduleMetrics({ ids: ["a", "b", "c"], games: [{ week: 1, a: "a", b: "b" }], scoreOf: (x) => s[x]!, ratingOf: () => 0, last: 1, week: 2, regularWeeks: 14 });
    expect(m.get("a")!.allPlay).toBe(1);
    expect(m.get("c")!.allPlay).toBe(0);
    expect(m.get("a")!.oppPpg).toBe(100);
  });
});
