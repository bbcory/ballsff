import { describe, expect, it } from "vitest";

import { computePlayScore, stakesFromNote } from "../src/lib/play-score";

const base = { period: 2, clock: "8:00", homeScore: 40, awayScore: 30 };

describe("play score", () => {
  it("keeps routine plays low and big plays higher", () => {
    const ft = computePlayScore({ sport: "nba", text: "makes free throw 1 of 2", isScoring: true, scoreValue: 1, ...base }).score;
    const three = computePlayScore({ sport: "nba", text: "makes 26-foot three point jumper", isScoring: true, scoreValue: 3, ...base }).score;
    expect(ft).toBeLessThan(1);
    expect(three).toBeGreaterThan(ft);
    const td = computePlayScore({ sport: "nfl", text: "pass complete for 45 yards, TOUCHDOWN", isScoring: true, ...base }).score;
    expect(td).toBeGreaterThan(5);
  });

  it("rewards clutch go-ahead plays in the Finals, capped at 10", () => {
    const stakes = stakesFromNote("NBA Finals - Game 7", true);
    expect(stakes.level).toBe(3);
    expect(stakes.elimination).toBe(true);
    const r = computePlayScore({ sport: "nba", text: "makes 24-foot three point jumper", isScoring: true, scoreValue: 3, period: 4, clock: "0:08", prevHome: 100, prevAway: 101, homeScore: 103, awayScore: 101, wpSwing: 0.45, stakes, gameWinner: true });
    expect(r.score).toBe(10);
    expect(r.tags).toContain("lead change");
    expect(r.tags).toContain("game-winner");
  });

  it("does not call a blowout late play clutch", () => {
    const r = computePlayScore({ sport: "nba", text: "makes dunk", isScoring: true, scoreValue: 2, period: 4, clock: "1:00", prevHome: 120, prevAway: 90, homeScore: 122, awayScore: 90 });
    expect(r.tags).not.toContain("clutch");
    expect(r.score).toBeLessThan(3);
  });

  it("stays within 0-10 for every sport", () => {
    for (const sport of ["nfl", "ncaaf", "nba", "ncaam", "ncaaw", "mlb", "nhl", "soccer", "ufc"] as const) {
      const r = computePlayScore({ sport, text: "grand slam touchdown goal knockout", isScoring: true, scoreValue: 6, period: 9, clock: "0:01", prevHome: 0, prevAway: 1, homeScore: 6, awayScore: 1, wpSwing: 1, stakes: { level: 3, elimination: true }, gameWinner: true });
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(10);
    }
  });
});
