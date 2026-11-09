import { describe, expect, it } from "vitest";

import { groupLivePlays, isFirstDownPlay, mlbPitchCounts, playDown, playSummary, playDetailItems, resultHeadline, splitBasketballSubstitutions, type LivePlay } from "../src/components/live/play-row";
import { textLeadAthlete, type BoxscoreAthlete } from "../src/lib/sports-scores.server";

const play = (sequence: number, text: string, made: boolean): LivePlay => ({
  sequence,
  period: 4,
  periodLabel: "Q4",
  clock: "1:12",
  team: "CLE",
  playType: "Free Throw",
  text,
  isScoring: made,
  isTurnover: false,
  homeScore: 98,
  awayScore: 96,
  athleteId: "1",
  athleteName: "Test Player",
  shootingPlay: true,
  shotMade: made,
  scoreValue: 1,
});

describe("live play grouping", () => {
  it("keeps every free throw as its own card (plays are never merged)", () => {
    const rows = groupLivePlays("nba", [play(12, "makes free throw 2 of 2", true), play(11, "misses free throw 1 of 2", false)]);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.groupedSequences).toEqual([12]);
    expect(rows[1]?.groupedSequences).toEqual([11]);
    expect(rows[0]?.text).toBe("makes free throw 2 of 2");
  });

  it("returns the same row object for an unchanged play so memoized rows skip re-rendering", () => {
    const a = play(5, "makes free throw 1 of 1", true);
    const first = groupLivePlays("nba", [a]);
    const second = groupLivePlays("nba", [play(6, "jumper", true), a]);
    expect(second[1]).toBe(first[0]);
  });

  it("keeps baseball plate appearances untouched", () => {
    const row = { ...play(3, "Pitches: Foul · Ball · In play"), playType: "Single" };
    const rows = groupLivePlays("mlb", [row]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.groupedSequences).toEqual([3]);
    expect(rows[0]?.text).toBe(row.text);
  });

  it("separates basketball substitutions from action without affecting other sports", () => {
    const substitution = { ...play(9, "J. Allen enters the game for E. Mobley", false), playType: "Substitution" };
    const shot = { ...play(8, "D. Mitchell makes 20-foot jumper", true), playType: "Jump Shot" };
    expect(splitBasketballSubstitutions("nba", [substitution, shot])).toEqual({ substitutions: [substitution], action: [shot] });
    expect(splitBasketballSubstitutions("soccer", [substitution])).toEqual({ substitutions: [], action: [substitution] });
  });

  it("recognizes basketball check-ins even when the feed does not label them as substitutions", () => {
    const checkIn = { ...play(7, "Sam Hauser checks in for Jayson Tatum", false), playType: "Roster Change" };
    expect(splitBasketballSubstitutions("nba", [checkIn]).substitutions).toEqual([checkIn]);
  });
});

describe("sport-specific broadcast details", () => {
  it("recognizes confirmed first downs in NFL and college football", () => {
    const row = { ...play(1, "Pass complete for 18 yards, FIRST DOWN"), playType: "Pass Reception" };
    expect(isFirstDownPlay("nfl", row)).toBe(true);
    expect(isFirstDownPlay("ncaaf", { ...row, text: "Run for 12 yards, 1st down" })).toBe(true);
    expect(isFirstDownPlay("nba", row)).toBe(false);
  });

  it("does not mistake pre-play downs or nullified results for first downs", () => {
    const row = { ...play(1, "Run for 3 yards"), playType: "Rush", downDistance: "1st & 10" };
    expect(isFirstDownPlay("nfl", row)).toBe(false);
    for (const text of ["First down. No play", "Short of the first down", "Not a first down", "First down overturned"]) {
      expect(isFirstDownPlay("nfl", { ...row, text })).toBe(false);
    }
    expect(isFirstDownPlay("nfl", { ...row, text: "FIRST DOWN", isTurnover: true })).toBe(false);
    expect(isFirstDownPlay("nfl", { ...row, text: "FIRST DOWN, touchdown", isScoring: true })).toBe(false);
  });

  it("makes a football touchdown the headline instead of the yardage", () => {
    const touchdown = {
      ...play(1, "Joe Burrow pass complete to Ja'Marr Chase for 12 yards, TOUCHDOWN", true),
      playType: "Pass Reception",
    };
    expect(resultHeadline("nfl", touchdown, { label: "Touchdown" })).toBe("Touchdown");
    expect(playSummary("nfl", touchdown)).toContain("Touchdown");
  });

  it("shows football situation without baseball labels", () => {
    const details = playDetailItems("nfl", { ...play(1, "Pass complete for 18 yards"), yardLine: "ATL 24" }, "+18 yds", "3rd & 6");
    expect(details).toEqual([
      { label: "Spot", value: "ATL 24" },
      { label: "Gain", value: "+18 yds" },
    ]);
  });

  it("reads the down and distance a football feed carries for each snap", () => {
    const snap = { ...play(1, "Run for 3 yards"), playType: "Rush", downDistance: "3rd & 7" };
    expect(playDown("nfl", snap)).toEqual({ down: 3, distance: "7", label: "3rd & 7", tone: "third" });
    expect(playDown("ncaaf", { ...snap, downDistance: "1st & 10 at UGA 38" })).toEqual({ down: 1, distance: "10", label: "1st & 10", tone: "first" });
    expect(playDown("nfl", { ...snap, downDistance: "4th & 1" })?.tone).toBe("fourth");
    expect(playDown("nfl", { ...snap, downDistance: "2nd & Goal" })?.tone).toBe("goal");
    expect(playDown("nba", snap)).toBeNull();
    expect(playDown("nfl", { ...snap, downDistance: "" })).toBeNull();
    expect(playDown("nfl", { ...snap, playType: "Kickoff", text: "Kickoff for 65 yards" })).toBeNull();
  });

  it("shows basketball shot facts", () => {
    const details = playDetailItems("nba", { ...play(2, "makes 25-foot three point jumper"), shotDistance: 25, scoreValue: 3, assistName: "D. Mitchell" }, "25 ft", "");
    expect(details).toEqual([
      { label: "Distance", value: "25 ft" },
      { label: "Value", value: "3 pts" },
      { label: "Assist", value: "D. Mitchell" },
    ]);
  });

  it("shows baseball pitch facts", () => {
    const details = playDetailItems("mlb", { ...play(3, "Four-Seam Fastball 96.3 mph - 1-2 count") }, "", "");
    expect(details).toEqual([
      { label: "Velocity", value: "96.3 mph" },
      { label: "Count", value: "1–2" },
      { label: "Pitch", value: "Four-Seam" },
    ]);
  });

  it("shows the pitcher's running pitch count", () => {
    const text = "Judge strikes out swinging. — Pitches: 1 Ball 97 mph · 2 Foul · 3 Swinging Strike — Pitcher: Tanner Houck (42 pitches)";
    expect(mlbPitchCounts(text)).toEqual({ atBat: 3, pitcherName: "Tanner Houck", pitcherTotal: 42 });
    expect(playSummary("mlb", { ...play(4, text), playType: "Strikeout" })).toBe("Strikeout · 3 pitches · PC 42");
  });
});

describe("football play athlete matching", () => {
  const athletes: BoxscoreAthlete[] = [
    { id: "queen", name: "Patrick Queen", shortName: "P. Queen", teamCode: "PIT", statGroup: "defensive" },
    { id: "watson", name: "Deshaun Watson", shortName: "D. Watson", teamCode: "CLE", statGroup: "passing" },
    { id: "concepcion", name: "KC Concepcion", shortName: "K. Concepcion", teamCode: "CLE", statGroup: "receiving" },
    { id: "judkins", name: "Quinshon Judkins", shortName: "Q. Judkins", teamCode: "CLE", statGroup: "rushing" },
  ];

  it("uses the receiver instead of a defender named in parentheses", () => {
    const result = textLeadAthlete(
      "D.Watson pass short left to K.Concepcion pushed ob at PIT 9 for 5 yards (P.Queen).",
      athletes,
      { sport: "nfl", teamCode: "CLE", playType: "Pass Reception" },
    );
    expect(result?.id).toBe("concepcion");
  });

  it("uses the rusher instead of the tackler", () => {
    const result = textLeadAthlete(
      "(Shotgun) Q.Judkins right guard to CLV 23 for 2 yards (P.Queen).",
      athletes,
      { sport: "nfl", teamCode: "CLE", playType: "Rush" },
    );
    expect(result?.id).toBe("judkins");
  });
});
