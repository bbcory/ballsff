import { describe, expect, it } from "vitest";
import { CALIBRATION_TARGETS, calibrateCurve, computeBBScore, overtimeFactor, positionGroup, scoreFor, setBBCurves } from "../src/lib/bb-score";
import { regradedXp } from "../src/lib/bb-upgrade.server";

describe("BB Score v2", () => {
  it("groups positions", () => {
    expect(positionGroup("nfl", { pass_att: 30 })).toBe("QB");
    expect(positionGroup("nfl", { sacks: 2, tackles: 5 })).toBe("DEF");
    expect(positionGroup("nfl", { fgm: 3 })).toBe("K");
    expect(positionGroup("nfl", { rush_att: 18, rec: 2 })).toBe("RB");
    expect(positionGroup("nfl", { rec: 6, rec_yd: 80 })).toBe("WR");
    expect(positionGroup("nba", { pts: 20 }, "C")).toBe("C");
    expect(positionGroup("nba", { pts: 20 }, "PG")).toBe("G");
    expect(positionGroup("nhl", { saves: 30 })).toBe("G");
    expect(positionGroup("mlb", { ip: 6 })).toBe("P");
  });
  it("an elite pass-rush day now beats a routine QB day", () => {
    setBBCurves({});
    const qb = computeBBScore("nfl", { pass_cmp: 25, pass_att: 35, pass_yd: 300, pass_td: 2, pass_sacked: 2 }, { won: true, margin: 7 });
    const edge = computeBBScore("nfl", { sacks: 3, tfl: 2, tackles: 6, forced_fum: 1 }, { won: true, margin: 7 });
    expect(edge.score).toBeGreaterThan(qb.score);
  });
  it("scales overtime back toward regulation", () => {
    expect(overtimeFactor("nba", 4)).toBe(1);
    expect(overtimeFactor("nba", 5)).toBeLessThan(1);
    expect(overtimeFactor("nba", 6)).toBeLessThan(overtimeFactor("nba", 5));
    expect(overtimeFactor("mlb", 12)).toBe(1);
  });
  it("blowout wins get no win bonus; blowout losses are trimmed less than v1", () => {
    const line = { pts: 40, fga: 25, fta: 10, reb: 6, ast: 5 };
    const close = computeBBScore("nba", line, { won: true, margin: 4 }).impact;
    const blow = computeBBScore("nba", line, { won: true, margin: 30 }).impact;
    const lossBlow = computeBBScore("nba", line, { won: false, margin: -25 }).impact;
    expect(close).toBeGreaterThan(blow);
    expect(lossBlow / blow).toBeCloseTo(0.95, 2);
  });
  it("rewards receivers who catch what's thrown to them", () => {
    const efficient = computeBBScore("nfl", { rec: 8, rec_yd: 110, rec_tgt: 9 });
    const wasteful = computeBBScore("nfl", { rec: 8, rec_yd: 110, rec_tgt: 16 });
    expect(efficient.impact).toBeGreaterThan(wasteful.impact);
  });
  it("clutch and opponent move the impact, within caps", () => {
    const line = { pts: 30, fga: 20, fta: 6 };
    const base = computeBBScore("nba", line).impact;
    expect(computeBBScore("nba", line, { leverage: 1 }).impact).toBeCloseTo(base * 1.08, 1);
    expect(computeBBScore("nba", line, { opponent: 1.5 }).impact).toBeCloseTo(base * 1.06, 1);
  });
  it("calibrates a curve so each score is a fixed rarity", () => {
    const xs = Array.from({ length: 10000 }, (_, i) => (i + 1) / 100);
    const curve = calibrateCurve(xs)!;
    expect(curve[0]).toEqual([0, 0]);
    for (let i = 1; i < curve.length; i++) expect(curve[i]![0]).toBeGreaterThan(curve[i - 1]![0]);
    const at = (q: number) => xs[Math.floor(q * (xs.length - 1))]!;
    for (const [q, score] of CALIBRATION_TARGETS) expect(Math.abs(scoreFor("nba", "G", at(q), { "nba:G": curve }) - score)).toBeLessThan(1);
    expect(calibrateCurve(xs.slice(0, 100))).toBeNull();
  });
  it("re-grades logged XP keeping boosts and Multiplier bonus", () => {
    // NFL, primetime ×1.25, no multiplier: (60*1.25)*1 = 75 → new bb 70 → 87.5
    expect(regradedXp("nfl", 60, 70, 75, ["primetime"])).toBe(87.5);
    // NBA with a Multiplier bonus of 10 XP on top.
    const plain = 80 * (17 / 82);
    expect(regradedXp("nba", 80, 70, plain + 10, ["multiplier"])).toBeCloseTo(70 * (17 / 82) + 10, 1);
  });
});
