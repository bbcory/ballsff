import { describe, expect, it } from "vitest";
import { tagPlays, type TaggablePlay } from "./play-tags";

const base = { periodLabel: "", playType: "", text: "", isTurnover: false, isScoring: false } as const;
const p = (o: Partial<TaggablePlay> & { sequence: number; homeScore: number; awayScore: number }): TaggablePlay => ({ ...base, period: 1, clock: "", team: "", ...o });

describe("play tags", () => {
  it("names a game-tying then lead-taking score", () => {
    const m = tagPlays("nba", [
      p({ sequence: 1, homeScore: 0, awayScore: 2, isScoring: true }),
      p({ sequence: 2, homeScore: 2, awayScore: 2, isScoring: true }),
      p({ sequence: 3, homeScore: 4, awayScore: 2, isScoring: true }),
    ], { home: "H", away: "A", final: false });
    expect(m.get(2)?.tags.map((t) => t.label)).toContain("Game-tying");
    expect(m.get(3)?.tags.map((t) => t.label)).toContain("Lead-taking");
  });
  it("marks a walk-off only for a home go-ahead run in the bottom of the 9th or later", () => {
    const m = tagPlays("mlb", [
      p({ sequence: 1, homeScore: 3, awayScore: 3, period: 9, periodLabel: "Top 9" }),
      p({ sequence: 2, homeScore: 4, awayScore: 3, period: 9, periodLabel: "Bot 9", isScoring: true }),
    ], { home: "H", away: "A", final: true });
    expect(m.get(2)?.tags.map((t) => t.label)).toContain("Walk-off");
    expect(m.get(2)?.tags.map((t) => t.label)).toContain("Game-winning");
  });
  it("counts straight points by one player and never tags without data", () => {
    const plays = [2, 4, 6].map((h, i) => p({ sequence: i + 1, homeScore: h, awayScore: 0, isScoring: true, athleteId: "x" }));
    const m = tagPlays("nba", plays, { home: "H", away: "A", final: false });
    expect(m.get(3)?.context).toBe("6 straight H points");
    expect(tagPlays("nba", [p({ sequence: 1, homeScore: 0, awayScore: 0 })], { home: "H", away: "A", final: false }).size).toBe(0);
  });
});
