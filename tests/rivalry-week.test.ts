import { describe, expect, it } from "vitest";
import { normalizeRivalryWeek, validateRivalryPairs } from "../src/lib/rivalry-week";

describe("rivalry week", () => {
  const teams = ["a", "b", "c", "d"];
  it("accepts complete pairings", () => expect(validateRivalryPairs(teams, [
    { homeTeamId: "a", awayTeamId: "b" },
    { homeTeamId: "c", awayTeamId: "d" },
  ])).toBeNull());
  it("rejects duplicates and self matchups", () => {
    expect(validateRivalryPairs(teams, [{ homeTeamId: "a", awayTeamId: "a" }, { homeTeamId: "c", awayTeamId: "d" }])).toMatch(/itself/);
    expect(validateRivalryPairs(teams, [{ homeTeamId: "a", awayTeamId: "b" }, { homeTeamId: "a", awayTeamId: "d" }])).toMatch(/exactly once/);
  });
  it("rejects odd-team leagues", () => expect(validateRivalryPairs(["a", "b", "c"], [])).toMatch(/even/));
  it("normalizes legacy and out-of-range settings", () => expect(normalizeRivalryWeek({ enabled: true, week: 99, name: "" }, 14)).toEqual({ enabled: true, week: 14, name: "Rivalry Week" }));
});