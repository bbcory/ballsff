import { describe, expect, it } from "vitest";
import { powerScores } from "../src/lib/power-score";

describe("power score", () => {
  it("is not decided by record alone: a stacked 2-3 team outranks a thin 3-2 team", () => {
    const order = powerScores([
      { id: "lucky", winPct: 0.6, ppg: 100, recent: 98, strength: 95 },
      { id: "stacked", winPct: 0.4, ppg: 118, recent: 125, strength: 130 },
      { id: "mid", winPct: 0.5, ppg: 108, recent: 108, strength: 110 },
    ]).map((s) => s.id);
    expect(order[0]).toBe("stacked");
  });

  it("record still matters when everything else is equal", () => {
    const order = powerScores([
      { id: "a", winPct: 0.2, ppg: 110, recent: 110, strength: 110 },
      { id: "b", winPct: 0.8, ppg: 110, recent: 110, strength: 110 },
    ]).map((s) => s.id);
    expect(order).toEqual(["b", "a"]);
  });
});

describe("record weight", () => {
  it("record is the single biggest factor; record + all-play = 40%", async () => {
    const { POWER_WEIGHTS } = await import("../src/lib/power-score");
    expect(POWER_WEIGHTS.winPct + POWER_WEIGHTS.allPlay).toBeCloseTo(0.4);
    expect(Math.max(...Object.values(POWER_WEIGHTS))).toBe(POWER_WEIGHTS.winPct);
  });
});

describe("strength of schedule", () => {
  it("same record and points: the team with the tougher past schedule ranks higher", async () => {
    const { powerScores } = await import("../src/lib/power-score");
    const base = { winPct: 0.5, ppg: 100, recent: 100, strength: 100, allPlay: 0.5, sosFuture: 100 };
    const r = powerScores([{ id: "easy", ...base, sosPast: 90 }, { id: "hard", ...base, sosPast: 120 }, { id: "mid", ...base, sosPast: 105 }]);
    expect(r[0]!.id).toBe("hard");
  });
  it("a tougher upcoming schedule lowers the score", async () => {
    const { powerScores } = await import("../src/lib/power-score");
    const base = { winPct: 0.5, ppg: 100, recent: 100, strength: 100, allPlay: 0.5, sosPast: 100 };
    const r = powerScores([{ id: "tough", ...base, sosFuture: 130 }, { id: "soft", ...base, sosFuture: 80 }, { id: "mid", ...base, sosFuture: 100 }]);
    expect(r[0]!.id).toBe("soft");
  });
  it("all-play counts every team outscored", async () => {
    const { scheduleMetrics } = await import("../src/lib/power-score");
    const s: Record<string, number> = { a: 120, b: 100, c: 80 };
    const m = scheduleMetrics(["a", "b", "c"], [{ week: 1, a: "a", b: "b" }], (t) => s[t]!, () => 0, 1, 2);
    expect(m.get("a")!.allPlay).toBe(1);
    expect(m.get("c")!.allPlay).toBe(0);
    expect(m.get("a")!.sosPast).toBe(100);
  });
});
