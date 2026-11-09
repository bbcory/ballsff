import { describe, expect, it } from "vitest";
import { clockSeconds, earnedFirstDown, inOvertime, inRedZone, isCloseLate, leadChanged, periodEndTitle, soccerMinute } from "../src/lib/game-alert-rules";

const g = (o: Partial<Parameters<typeof isCloseLate>[0]>) => ({ sport: "nfl", status: "in", period: 4, clock: "1:30", status_detail: "", home_score: 20, away_score: 17, ...o });

describe("isCloseLate", () => {
  it("only fires in the last two minutes of football and basketball", () => {
    expect(isCloseLate(g({}))).toBe(true);
    expect(isCloseLate(g({ period: 1, clock: "15:00", home_score: 0, away_score: 0 }))).toBe(false); // the old bug: start of every quarter
    expect(isCloseLate(g({ period: 2, clock: "1:00" }))).toBe(false);
    expect(isCloseLate(g({ clock: "5:00" }))).toBe(false);
    expect(isCloseLate(g({ home_score: 30, away_score: 17 }))).toBe(false);
    expect(isCloseLate(g({ sport: "nba", home_score: 101, away_score: 98, clock: "0:45" }))).toBe(true);
    expect(isCloseLate(g({ sport: "nba", home_score: 110, away_score: 98, clock: "0:45" }))).toBe(false);
    expect(isCloseLate(g({ sport: "ncaam", period: 2, clock: "1:10", home_score: 60, away_score: 58 }))).toBe(true);
    expect(isCloseLate(g({ sport: "ncaam", period: 1, clock: "1:10", home_score: 30, away_score: 28 }))).toBe(false);
  });
  it("handles hockey, baseball, soccer and overtime", () => {
    expect(isCloseLate(g({ sport: "nhl", period: 3, clock: "4:12", home_score: 2, away_score: 1 }))).toBe(true);
    expect(isCloseLate(g({ sport: "nhl", period: 2, clock: "4:12", home_score: 2, away_score: 1 }))).toBe(false);
    expect(isCloseLate(g({ sport: "mlb", period: 8, clock: "", home_score: 3, away_score: 3 }))).toBe(true);
    expect(isCloseLate(g({ sport: "mlb", period: 6, clock: "", home_score: 3, away_score: 3 }))).toBe(false);
    expect(isCloseLate(g({ sport: "soccer", period: 2, clock: "84'", home_score: 1, away_score: 1 }))).toBe(true);
    expect(isCloseLate(g({ sport: "soccer", period: 2, clock: "60'", home_score: 1, away_score: 1 }))).toBe(false);
    expect(isCloseLate(g({ period: 5, clock: "8:00", home_score: 20, away_score: 20 }))).toBe(true);
    expect(isCloseLate(g({ status: "post" }))).toBe(false);
  });
});

describe("helpers", () => {
  it("parses clocks", () => {
    expect(clockSeconds("1:42")).toBe(102);
    expect(clockSeconds("0:08.4")).toBe(8);
    expect(clockSeconds("82'")).toBeNull();
    expect(soccerMinute("90'+3'", "")).toBe(90);
  });
  it("detects overtime", () => {
    expect(inOvertime(g({ period: 5 }))).toBe(true);
    expect(inOvertime(g({ period: 4 }))).toBe(false);
    expect(inOvertime(g({ sport: "mlb", period: 10 }))).toBe(true);
    expect(inOvertime(g({ sport: "soccer", period: 2, status_detail: "Extra Time" }))).toBe(true);
  });
  it("only counts the play that earned the first down", () => {
    expect(earnedFirstDown({ text: "J.Allen pass short right to K.Coleman for 12 yards. FIRST DOWN" })).toBe(true);
    expect(earnedFirstDown({ text: "J.Cook up the middle for 2 yards" })).toBe(false);
    expect(earnedFirstDown({ text: "Pass for 14 yards, 1st down. PENALTY on BUF, Holding, offsetting. No Play." })).toBe(false);
    expect(earnedFirstDown({ play_type: "Kickoff", text: "Kickoff to the 1st down marker" })).toBe(false);
    expect(earnedFirstDown({ text: "Touchdown, first down", is_scoring: true })).toBe(false);
  });
  it("finds red-zone snaps on the opponent's side only", () => {
    expect(inRedZone("MIA 18", "BUF")).toBe(true);
    expect(inRedZone("BUF 18", "BUF")).toBe(false);
    expect(inRedZone("MIA 35", "BUF")).toBe(false);
    expect(inRedZone("", "BUF")).toBe(false);
  });
  it("spots lead changes, not ties", () => {
    expect(leadChanged({ home: 10, away: 12 }, { home: 13, away: 12 })).toBe(true);
    expect(leadChanged({ home: 10, away: 12 }, { home: 12, away: 12 })).toBe(false);
    expect(leadChanged({ home: 12, away: 12 }, { home: 14, away: 12 })).toBe(false);
    expect(leadChanged(null, { home: 2, away: 0 })).toBe(false);
  });
  it("words period ends and skips most baseball innings", () => {
    expect(periodEndTitle("nfl", 1)).toBe("End of the 1st quarter");
    expect(periodEndTitle("nfl", 2)).toBe("Halftime");
    expect(periodEndTitle("nhl", 2)).toBe("End of the 2nd period");
    expect(periodEndTitle("mlb", 3)).toBeNull();
    expect(periodEndTitle("mlb", 7)).toBe("End of the 7th");
    expect(periodEndTitle("soccer", 1)).toBe("Halftime");
    expect(periodEndTitle("ncaam", 1)).toBe("Halftime");
  });
});
