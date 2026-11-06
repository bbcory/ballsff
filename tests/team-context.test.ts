import { describe, expect, it } from "vitest";

import { DEFAULT_SCORING } from "@/lib/league-settings";
import { dstExpected, dstPoints, dstWeeks } from "@/lib/dst-streams";
import { TD_CARRYOVER, emptyScoringAgg, emptyTeamAgg, tdLuck, weatherImpact, xTdChance, type TeamAgg, type TeamContext } from "@/lib/team-context";

describe("expected touchdowns", () => {
  it("scores goal-line chances far above midfield ones", () => {
    expect(xTdChance("rush", 1)).toBeGreaterThan(0.5);
    expect(xTdChance("rush", 50)).toBeLessThan(0.01);
    expect(xTdChance("target", 4)).toBeGreaterThan(xTdChance("rush", 4));
  });

  it("only keeps the fitted share of a gap going forward", () => {
    const due = tdLuck({ ...emptyScoringAgg("LV"), games: 8, xTd: 7, td: 4 })!;
    expect(due.diff).toBe(-3);
    expect(due.ptsPerGame).toBeGreaterThan(0);
    // fair = expected + carryover × (actual − expected)
    expect(due.fairPerGame).toBeCloseTo(7 / 8 + TD_CARRYOVER * (4 / 8 - 7 / 8), 2);
    const hot = tdLuck({ ...emptyScoringAgg("DET"), games: 8, xTd: 4, td: 9 })!;
    expect(hot.ptsPerGame).toBeLessThan(0);
    expect(tdLuck(emptyScoringAgg("X"))).toBeNull();
  });
});

describe("weather impact", () => {
  it("is zero in a dome and negative in wind and rain", () => {
    expect(weatherImpact({ windMph: 30, tempF: 10, precipPct: 100, dome: true })).toEqual({ pass: 0, receiving: 0, rush: 0 });
    const storm = weatherImpact({ windMph: 22, tempF: 38, precipPct: 80, dome: false })!;
    expect(storm.pass).toBeLessThan(-0.2);
    expect(storm.receiving).toBeLessThan(0);
    expect(storm.rush).toBe(0);
    expect(weatherImpact({ windMph: 6, tempF: 70, precipPct: 0, dome: false })!.pass).toBe(0);
  });
});

const T = (o: Partial<TeamAgg>): TeamAgg => ({ ...emptyTeamAgg(), games: 8, plays: 520, sacks: 19, ints: 6, fumLost: 4, pts: 180, yds: 2830, dtd: 1, ...o });
function ctx(): TeamContext {
  const teams = ["AAA", "BBB", "CCC", "DDD"];
  const off = Object.fromEntries(teams.map((t) => [t, T({})]));
  const def = Object.fromEntries(teams.map((t) => [t, T({})]));
  // BBB's QB gets sacked and picked a lot and the offense can't score; CCC is the opposite.
  off.BBB = T({ sacks: 36, ints: 13, fumLost: 8, pts: 120, yds: 2300 });
  off.CCC = T({ sacks: 9, ints: 3, fumLost: 2, pts: 250, yds: 3300 });
  return { off, def };
}
const mild = { indoor: false, tempF: 60, windMph: 6, altitude: false, source: "forecast" as const };

describe("D/ST model", () => {
  it("likes a defense facing a sack-prone, low-scoring offense", () => {
    const c = ctx();
    const soft = dstExpected(c, "AAA", "BBB", { home: true, venue: mild })!;
    const hard = dstExpected(c, "AAA", "CCC", { home: true, venue: mild })!;
    expect(soft.sacks).toBeGreaterThan(hard.sacks);
    expect(soft.pointsAllowed).toBeLessThan(hard.pointsAllowed);
    expect(dstPoints(soft, DEFAULT_SCORING).points).toBeGreaterThan(dstPoints(hard, DEFAULT_SCORING).points);
  });

  it("uses the line when posted and a low implied total helps", () => {
    const c = ctx();
    const low = dstExpected(c, "AAA", "DDD", { home: true, venue: mild, line: 16 })!;
    const high = dstExpected(c, "AAA", "DDD", { home: true, venue: mild, line: 28 })!;
    expect(low.impliedSource).toBe("line");
    expect(low.pointsAllowed).toBeLessThan(high.pointsAllowed);
    expect(dstExpected(c, "AAA", "DDD", { home: true, venue: mild })!.impliedSource).toBe("estimate");
  });

  it("wind lowers points allowed", () => {
    const c = ctx();
    const calm = dstExpected(c, "AAA", "DDD", { home: true, venue: mild })!;
    const windy = dstExpected(c, "AAA", "DDD", { home: true, venue: { ...mild, windMph: 25 } })!;
    expect(windy.pointsAllowed).toBeLessThan(calm.pointsAllowed);
  });

  it("scores with league rules, including points-allowed brackets", () => {
    const e = dstExpected(ctx(), "AAA", "BBB", { home: true, venue: mild })!;
    const base = dstPoints(e, DEFAULT_SCORING).points;
    const richSacks = dstPoints(e, { ...DEFAULT_SCORING, def_sack: 2 }).points;
    expect(richSacks).toBeGreaterThan(base);
  });

  it("builds weeks with byes and this week's line", () => {
    const games = [{ week: 10, home: "AAA", away: "BBB" }, { week: 12, home: "CCC", away: "AAA" }];
    const odds = [{ home: "AAA", away: "BBB", impliedHome: 25, impliedAway: 17 }];
    const cells = dstWeeks(ctx(), "AAA", [10, 11, 12], 10, games, odds, [], DEFAULT_SCORING);
    expect(cells[0]!.expected!.implied).toBe(17);
    expect(cells[1]!.opp).toBeNull();
    expect(cells[2]!.expected!.impliedSource).toBe("estimate");
    expect(cells[2]!.home).toBe(false);
  });

  it("returns null without team data", () => {
    expect(dstExpected(null, "AAA", "BBB", { home: true, venue: mild })).toBeNull();
  });
});
