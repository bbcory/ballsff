import { describe, expect, it } from "vitest";
import { compareTeamScores } from "../src/lib/scoring-check";

describe("compareTeamScores", () => {
  it("flags only real differences, biggest first", () => {
    const teamOf = new Map([[1, { id: "a", name: "A" }], [2, { id: "b", name: "B" }], [3, { id: "c", name: "C" }]]);
    const ours = new Map([["a", 120.4], ["b", 98.0], ["c", 101.55]]);
    const diffs = compareTeamScores([{ espnTeamId: 1, score: 120.4 }, { espnTeamId: 2, score: 102.0 }, { espnTeamId: 3, score: 101.5 }, { espnTeamId: 9, score: 50 }], ours, teamOf);
    expect(diffs.map((d) => d.teamId)).toEqual(["b"]);
    expect(diffs[0]!.diff).toBe(-4);
  });
});
