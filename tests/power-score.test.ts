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
  it("record is the single biggest factor (40%)", async () => {
    const { POWER_WEIGHTS } = await import("../src/lib/power-score");
    expect(POWER_WEIGHTS.winPct).toBe(0.4);
    expect(Math.max(...Object.values(POWER_WEIGHTS))).toBe(POWER_WEIGHTS.winPct);
  });
});
