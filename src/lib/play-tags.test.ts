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

import { shotDetail as sd } from "./play-tags";
import { heartbeat, isHot } from "./refresh-gate.server";
describe("shot detail", () => {
  it("reads type and distance", () => {
    expect(sd({ text: "Jalen Brunson makes 8-foot floating jump shot", playType: "Jump Shot", shotDistance: null, scoreValue: 2, shootingPlay: true }).shot).toBe("Floater · 8 ft");
    expect(sd({ text: "Luka makes 26-foot step back three point jumper", playType: "", shotDistance: null, scoreValue: 3, shootingPlay: true }).shot).toBe("Step-back 3 · 26 ft");
  });
  it("names the blocker", () => {
    expect(sd({ text: "Victor Wembanyama blocks Anthony Edwards 's 2-foot layup", playType: "Layup Shot", shotDistance: null, scoreValue: 2, shootingPlay: true }).blockedBy).toBe("Victor Wembanyama");
  });
  it("skips free throws", () => {
    expect(sd({ text: "X makes free throw 1 of 2", playType: "Free Throw", shotDistance: null, scoreValue: 1, shootingPlay: true })).toEqual({});
  });
});
describe("hot games", () => {
  it("caps hot games to most watched", () => {
    const t = 1_000_000;
    heartbeat("a", t); heartbeat("a", t); heartbeat("b", t);
    expect(isHot("a", t, 1)).toBe(true);
    expect(isHot("b", t, 1)).toBe(false);
    expect(isHot("a", t + 30_000, 1)).toBe(false);
  });
});
