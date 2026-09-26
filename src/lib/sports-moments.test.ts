import { describe, expect, it } from "vitest";
import { evaluatePlayMoments, evaluateStatMoments, type PlayerStatSnapshot } from "./sports-moments";

const stat = (sport: PlayerStatSnapshot["sport"], stats: Record<string, number>): PlayerStatSnapshot => ({ sport, gameId: "g1", gameDate: "2026-09-26", season: 2026, athleteId: "p1", athleteName: "Test Player", teamCode: "AAA", opponentCode: "BBB", position: "", stats, headline: "", isFinal: false });

describe("sports moments", () => {
  it("recognizes football touchdown and yardage tiers", () => {
    const moments = evaluateStatMoments(stat("nfl", { pass_td: 3, pass_yd: 405 }));
    expect(moments.map((m) => m.ruleId)).toEqual(expect.arrayContaining(["football-multi-td", "football-pass-yards"]));
    expect(moments.find((m) => m.ruleId === "football-pass-yards")?.importance).toBe(3);
  });
  it("promotes a triple-double above a double-double", () => {
    const moments = evaluateStatMoments(stat("nba", { pts: 21, reb: 12, ast: 11 }));
    expect(moments.some((m) => m.ruleId === "basketball-triple-double")).toBe(true);
    expect(moments.some((m) => m.ruleId === "basketball-double-double")).toBe(false);
  });
  it("recognizes baseball and hockey signature games", () => {
    expect(evaluateStatMoments(stat("mlb", { hr: 3 })).some((m) => m.importance === 3)).toBe(true);
    expect(evaluateStatMoments(stat("nhl", { g: 3 })).some((m) => m.ruleId === "hockey-hat-trick")).toBe(true);
  });
  it("recognizes rare play-level moments", () => {
    const moments = evaluatePlayMoments({ sport: "mlb", gameId: "g", gameDate: "2026-09-26", season: 2026, sequence: 7, period: 9, periodLabel: "9th", clock: "", teamCode: "AAA", athleteId: "p", athleteName: "Slugger", playType: "Home Run", text: "Walk-off grand slam to left", isScoring: true, isTurnover: false, homeScore: 5, awayScore: 2 });
    expect(moments[0]?.ruleId).toBe("baseball-grand-slam");
  });
});