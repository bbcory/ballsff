import { describe, expect, it } from "vitest";

import { BB_CURVES, computeBBScore, curveToScore } from "../src/lib/bb-score";

describe("bb score curve", () => {
  it("rises with impact and tops out just under 100", () => {
    for (const sport of ["nfl", "ncaaf", "nba", "mlb", "nhl"] as const) {
      const anchors = BB_CURVES[sport].anchors;
      const top = anchors[anchors.length - 1]!;
      let previous = -1;
      for (const [impact] of anchors) {
        const score = curveToScore(sport, impact);
        expect(score).toBeGreaterThanOrEqual(previous);
        previous = score;
      }
      expect(curveToScore(sport, top[0])).toBeGreaterThan(96);
      expect(curveToScore(sport, top[0] * 3)).toBeLessThan(100);
    }
  });

  it("keeps the top of the curve brutally hard", () => {
    const top = BB_CURVES["nba"].anchors.at(-1)![0];
    expect(curveToScore("nba", top * 2) - curveToScore("nba", top)).toBeLessThan(2.5);
  });
});

describe("bb score performances", () => {
  it("grades a 73-point night as an all-timer", () => {
    const luka = computeBBScore(
      "nba",
      { pts: 73, reb: 10, ast: 7, fga: 38, fta: 22, tov: 3, fg3m: 8 },
      { won: true },
    );
    expect(luka.score).toBeGreaterThan(95);
  });

  it("grades an ordinary starter line in the middle", () => {
    const line = computeBBScore("nba", { pts: 16, reb: 5, ast: 3, fga: 13, fta: 3, tov: 2 }, { won: true });
    expect(line.score).toBeGreaterThan(30);
    expect(line.score).toBeLessThan(62);
  });

  it("grades a five-touchdown passing day near the top in football", () => {
    const qb = computeBBScore(
      "nfl",
      { pass_yd: 400, pass_td: 5, pass_cmp: 28, pass_att: 38, pass_int: 0 },
      { won: true },
    );
    expect(qb.score).toBeGreaterThan(90);
  });

  it("punishes turnovers", () => {
    const clean = computeBBScore("nfl", { pass_yd: 280, pass_td: 2, pass_cmp: 24, pass_att: 34 }, { won: true });
    const messy = computeBBScore(
      "nfl",
      { pass_yd: 280, pass_td: 2, pass_cmp: 24, pass_att: 34, pass_int: 3 },
      { won: false, margin: -21 },
    );
    expect(messy.score).toBeLessThan(clean.score - 15);
  });

  it("grades a three-homer game and a dominant start highly", () => {
    const slugger = computeBBScore("mlb", { h: 3, hr: 3, extra_bases: 9, rbi: 6, r: 3, ab: 4 }, { won: true });
    expect(slugger.score).toBeGreaterThan(90);
    const ace = computeBBScore("mlb", { ip: 8, k: 15, er: 0, bb_allowed: 1, h_allowed: 2, win: 1 }, { won: true });
    expect(ace.score).toBeGreaterThan(88);
  });

  it("grades a hat trick and a big goalie night highly", () => {
    const skater = computeBBScore("nhl", { g: 3, a: 2, sog: 6, plus_minus: 3 }, { won: true });
    expect(skater.score).toBeGreaterThan(92);
    const goalie = computeBBScore(
      "nhl",
      { saves: 45, shots_against: 45, goals_against: 0, shutout: 1 },
      { won: true },
    );
    expect(goalie.score).toBeGreaterThan(85);
  });

  it("gives a nothing line a low grade", () => {
    expect(computeBBScore("nba", { pts: 2, reb: 1, fga: 5, tov: 2 }, { won: false, margin: -24 }).score).toBeLessThan(20);
  });
});
