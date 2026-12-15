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

import { comparePlayers, playerDiffText } from "../src/lib/scoring-check";
import { scoringPlayerView } from "../src/lib/agent-hq";

describe("comparePlayers", () => {
  const idOf = new Map<number, string>([[101, "p1"], [102, "p2"], [-16001, "dst-atl"]]);
  it("matches by ESPN id, flags point gaps and lineup differences, biggest first", () => {
    const espn = [
      { espnId: 101, name: "Same Name", slot: "TE", points: 12.5 },
      { espnId: 102, name: "Exact", slot: "WR", points: 20 },
      { espnId: -16001, name: "Falcons D/ST", slot: "D/ST", points: 7 },
      { espnId: 999, name: "Only ESPN", slot: "RB", points: 4 },
    ];
    const ours = [
      { id: "p1", name: "Same Name", slot: "TE", points: 14.5, parts: [{ label: "Rec", value: "4", points: 6 }] },
      { id: "p2", name: "Exact", slot: "WR", points: 20.05 },
      { id: "dst-atl", name: "Falcons D/ST", slot: "DEF", points: 7 },
      { id: "p9", name: "Only Ours", slot: "FLEX", points: 9 },
    ];
    const d = comparePlayers(espn, ours, idOf);
    expect(d.map((x) => [x.name, x.kind, x.diff])).toEqual([["Only Ours", "ours-only", 9], ["Only ESPN", "espn-only", -4], ["Same Name", "points", 2]]);
    expect(d[2]!.parts?.[0]?.label).toBe("Rec");
    expect(playerDiffText(d[2]!)).toBe("Same Name: 14.5 here vs 12.5 on ESPN");
  });
  it("never matches on name alone", () => {
    const d = comparePlayers([{ espnId: 5, name: "Josh Allen", slot: "QB", points: 20 }], [{ id: "x", name: "Josh Allen", slot: "QB", points: 20 }], new Map());
    expect(d.map((x) => x.kind).sort()).toEqual(["espn-only", "ours-only"]);
  });
  it("feeds Stat Checker a player view and an evidence pack", () => {
    const v = scoringPlayerView({ week: 14, diffs: [{ teamName: "A", ours: 100, espn: 98, diff: 2 }], players: [{ teamName: "A", diffs: [{ name: "Same Name", kind: "points", espn: 12.5, ours: 14.5, diff: 2, parts: [{ label: "Rec", value: "4", points: 6 }] }] }, { teamName: "B", error: "ESPN matchup not found", diffs: [] }] });
    expect(v.players).toBe(1);
    expect(v.pack?.agent).toBe("stat");
    expect(v.pack?.text).toContain("Same Name: 14.5 here vs 12.5 on ESPN");
    expect(v.pack?.text).toContain("could not compare (ESPN matchup not found)");
    expect(scoringPlayerView({ week: 14 }).pack).toBeNull();
  });
});
