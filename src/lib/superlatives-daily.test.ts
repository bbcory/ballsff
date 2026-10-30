import { describe, expect, it } from "vitest";
import { computeSuperlatives, computeWeekAwards, type SuperlativesInput } from "./superlatives";

describe("score-only superlatives (non-football leagues)", () => {
  it("builds awards from scores alone without lineups or player facts", () => {
    const sc: Record<string, number> = { "a:1": 120, "b:1": 80, "a:2": 90, "b:2": 95 };
    const input: SuperlativesInput = {
      teams: [{ id: "a", name: "A" }, { id: "b", name: "B" }], weeks: [1, 2],
      games: [{ week: 1, home: "a", away: "b" }, { week: 2, home: "a", away: "b" }],
      score: (t, w) => (sc[`${t}:${w}`] != null ? { actual: sc[`${t}:${w}`]!, projected: sc[`${t}:${w}`]! } : null),
      lineup: () => null, facts: new Map(), slots: [], draft: [], trades: [], acquisitions: [], whatIf: [],
    };
    expect(() => computeSuperlatives(input)).not.toThrow();
    expect(() => computeWeekAwards(input, 1)).not.toThrow();
  });
});
