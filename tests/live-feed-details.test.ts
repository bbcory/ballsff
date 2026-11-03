import { describe, expect, it } from "vitest";
import { basketballFeedChips, footballPlayAthletes, unresolvedPlay, isFoulRibbon } from "../src/lib/live-feed-details";
import type { LivePlay } from "../src/components/live/play-row";

const play = (sequence: number, overrides: Partial<LivePlay> = {}): LivePlay => ({ sequence, period: 1, periodLabel: "Q1", clock: "8:00", team: "SAC", text: "Player makes jumper", playType: "Jump Shot", isScoring: true, isTurnover: false, homeScore: sequence * 2, awayScore: 0, shootingPlay: true, shotMade: true, scoreValue: 2, ...overrides });

describe("confirmed play evidence", () => {
  it("credits three consecutive made field goals on the triggering shot, not a free throw", () => {
    const rows = [play(1), play(2), play(3, { text: "makes free throw", playType: "Free Throw" }), play(4)];
    const chips = basketballFeedChips("nba", rows);
    expect(chips.get(3)?.some(c => c.kind === "shots") ?? false).toBe(false);
    expect(chips.get(4)).toContainEqual({ kind: "shots", label: "3-straight made FG" });
  });
  it("resets made-shot streaks after a miss", () => {
    expect(basketballFeedChips("wnba", [play(1), play(2), play(3, { shotMade: false, isScoring: false }), play(4)]).get(4)?.some(c => c.kind === "shots") ?? false).toBe(false);
  });
  it("shows six unanswered points and resets after the opponent scores", () => {
    const rows = [play(0), play(1), play(2), play(3), play(4, { team: "DAL", homeScore: 6, awayScore: 2 }), play(5, { homeScore: 8, awayScore: 2 })];
    expect(basketballFeedChips("nba", rows).get(3)).toContainEqual({ kind: "run", label: "6-straight for SAC" });
    expect(basketballFeedChips("nba", rows).get(5)?.some(c => c.kind === "run") ?? false).toBe(false);
  });
  it("anchors the 15th turnover to team totals, even with a partial play feed", () => {
    const rows = [play(4, { isScoring: false, isTurnover: true, text: "Turnover", playType: "Turnover", shootingPlay: false })];
    expect(basketballFeedChips("nba", rows, new Map([["SAC", 15]])).get(4)).toContainEqual({ kind: "turnovers", label: "15th team turnover" });
    expect(basketballFeedChips("nba", rows).get(4)).toBeUndefined();
  });
  it("never calls a missing-yardage completion in progress", () => {
    expect(unresolvedPlay(play(1, { text: "Pass complete" }), true, true)).toBe(false);
    expect(unresolvedPlay(play(1, { text: "Play under review" }), true, true)).toBe(true);
    expect(unresolvedPlay(play(1, { text: "Play under review, ruling confirmed" }), true, true)).toBe(false);
    expect(unresolvedPlay(play(1, { text: "Play under review" }), false, true)).toBe(false);
  });
  it("uses compact fouls only for basketball non-scoring events", () => {
    const foul = play(1, { text: "Personal foul on N. Marshall", isScoring: false });
    expect(isFoulRibbon("nba", foul)).toBe(true);
    expect(isFoulRibbon("nfl", foul)).toBe(false);
  });
  it("resolves passer by offensive team and role, never the tackler", () => {
    const tables = [
      { team: "SEA", title: "passing", rows: [{ athleteId: "qb", name: "S. Darnold", detail: "QB" }] },
      { team: "CHI", title: "defensive", rows: [{ athleteId: "db", name: "S. Darnold", detail: "DB" }] },
    ];
    const result = footballPlayAthletes("nfl", play(1, { team: "SEA", text: "S.Darnold pass short left to T.Horton for 9 yards (S.Darnold).", athleteId: "wr", athleteName: "T. Horton", athleteRole: "receiver" }), tables);
    expect(result.map(a => a.id)).toEqual(["wr", "qb"]);
    expect(result[1]?.role).toBe("passer");
  });
  it("puts the named penalized defender on the penalty, not the offensive play lead", () => {
    const row = play(1, { team: "SEA", playType: "Penalty", text: "Penalty on K.Gordon, Defensive Holding, 5 yards, accepted.", athleteId: "wr", athleteName: "T. Horton" });
    expect(footballPlayAthletes("nfl", row, [{ team: "CHI", title: "defensive", rows: [{ athleteId: "db", name: "K. Gordon" }] }])).toEqual([{ id: "db", name: "K. Gordon", role: "penalty", team: "CHI" }]);
  });
});