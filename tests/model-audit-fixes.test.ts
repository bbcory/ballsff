import { describe, expect, it } from "vitest";
import { DEFAULT_SCORING } from "../src/lib/league-settings";
import { scoreProjection, scoreStatLine, chanceAtLeast, pointsAllowedPoints } from "../src/lib/scoring";
import { expectedDefenseYardsPoints } from "../src/lib/defense-scoring";
import { blendLines, dropPartialGames, priorLine, projectPlayerWeek, type GameContext } from "../src/lib/projection-model";
import { footballShareLeft, winChance } from "../src/lib/win-probability";
import { dynastyAgeMultiplier } from "../src/lib/dynasty-rank";

const bonusRules = { ...DEFAULT_SCORING, bonus_pass_300: 3, bonus_rush_100: 3 };

describe("projected bonuses are scored by their chance", () => {
  it("a 280-yard passing projection earns part of a 300-yard bonus; actual 280 earns none", () => {
    const line = { pass_yd: 280 };
    const projected = scoreProjection(line, "QB", bonusRules) - scoreProjection(line, "QB", DEFAULT_SCORING);
    expect(projected).toBeGreaterThan(0.6);
    expect(projected).toBeLessThan(1.5);
    expect(scoreStatLine(line, "QB", bonusRules) - scoreStatLine(line, "QB", DEFAULT_SCORING)).toBe(0);
  });
  it("a 102-yard rushing projection is not a sure 100-yard game", () => {
    const p = chanceAtLeast("rush_yd", 102, 100);
    expect(p).toBeGreaterThan(0.45);
    expect(p).toBeLessThan(0.6);
  });
  it("leagues without bonuses score projections exactly as before", () => {
    const line = { pass_yd: 280, pass_td: 2, rush_yd: 20 };
    expect(scoreProjection(line, "QB", DEFAULT_SCORING)).toBe(scoreStatLine(line, "QB", DEFAULT_SCORING));
  });
});

describe("projected D/ST brackets", () => {
  it("weights points-allowed brackets: 17.5 expected is not a flat 14-17 or 18-27 game", () => {
    const ev = pointsAllowedPoints(17.5, DEFAULT_SCORING, true);
    const hi = Math.max(DEFAULT_SCORING.def_pa_14_17, DEFAULT_SCORING.def_pa_18_27, DEFAULT_SCORING.def_pa_7_13);
    const lo = Math.min(DEFAULT_SCORING.def_pa_14_17, DEFAULT_SCORING.def_pa_18_27, DEFAULT_SCORING.def_pa_28_34);
    expect(ev).toBeLessThanOrEqual(hi);
    expect(ev).toBeGreaterThanOrEqual(lo);
    // Fewer expected points allowed is always worth more.
    expect(pointsAllowedPoints(14, DEFAULT_SCORING, true)).toBeGreaterThan(pointsAllowedPoints(24, DEFAULT_SCORING, true));
  });
  it("yards-allowed expectation is between neighbouring brackets", () => {
    const rules = { ...DEFAULT_SCORING, def_ya_300_349: 1, def_ya_350_399: 0, def_ya_200_299: 3 };
    const ev = expectedDefenseYardsPoints(340, rules);
    expect(ev).toBeGreaterThan(0.3);
    expect(ev).toBeLessThan(3);
  });
});

const ctx = (over: Partial<GameContext> = {}): GameContext => ({
  matchupRatio: null, impliedTotal: null, spread: null, windMph: null, precipPct: null, dome: true, bye: false, injuryStatus: "", ...over,
});

describe("projection model", () => {
  it("D/ST points allowed follow the opponent's implied total; the market still sets the total", () => {
    const soft = projectPlayerWeek({ position: "DEF", priorPoints: 7, observed: [], throughWeek: 5, anchorPoints: 7, context: ctx({ oppImplied: 16 }) });
    const tough = projectPlayerWeek({ position: "DEF", priorPoints: 7, observed: [], throughWeek: 5, anchorPoints: 7, context: ctx({ oppImplied: 28 }) });
    expect(soft.stats["pts_allow"]!).toBeLessThan(tough.stats["pts_allow"]!);
    expect(soft.stats["yds_allow"]!).toBeLessThan(tough.stats["yds_allow"]!);
    expect(Math.abs(soft.points - tough.points)).toBeLessThan(1.5);
  });
  it("a D/ST on bye has no stat line at all (no free points-allowed bracket)", () => {
    const bye = projectPlayerWeek({ position: "DEF", priorPoints: 7, observed: [], throughWeek: 5, anchorPoints: 7, context: ctx({ bye: true }) });
    expect(bye.points).toBe(0);
    expect(Object.keys(bye.stats)).toHaveLength(0);
  });
  it("templates carry fumbles and first downs so those leagues aren't shrunk toward zero", () => {
    const rb = priorLine("RB", 12);
    expect(rb["rush_fd"]).toBeGreaterThan(0);
    expect(rb["fum_lost"]).toBeGreaterThan(0);
  });
  it("touchdowns earn trust slower than targets", () => {
    const out = blendLines({ rec_tgt: 5, rec_td: 0.3 }, { rec_tgt: 9, rec_td: 1.5 }, 3, 3.5);
    const tgtMove = (out["rec_tgt"]! - 5) / (9 - 5);
    const tdMove = (out["rec_td"]! - 0.3) / (1.5 - 0.3);
    expect(tgtMove).toBeGreaterThan(tdMove);
  });
  it("drops a game he left hurt early", () => {
    const full = { rush_att: 18, rec_tgt: 4, rush_yd: 80, rec: 3, rec_yd: 20, rush_td: 1 };
    const weeks = [1, 2, 3, 4].map((w) => ({ week: w, stats: full }));
    weeks.push({ week: 5, stats: { rush_att: 2, rush_yd: 4 } as typeof full });
    expect(dropPartialGames(weeks, "RB").map((w) => w.week)).toEqual([1, 2, 3, 4]);
  });
});

describe("live win chance", () => {
  it("reads the clock", () => {
    expect(footballShareLeft(1, "15:00")).toBe(1);
    expect(footballShareLeft(3, "15:00")).toBe(0.5);
    expect(footballShareLeft(4, "2:00")).toBeCloseTo(120 / 3600, 3);
  });
  it("a late lead is nearly locked once the clock is known", () => {
    const share = footballShareLeft(4, "2:00");
    const mine = { actual: 108, projected: 110, liveProjected: 109, yetToPlay: 0, inPlay: 2, inPlayShare: share };
    const them = { actual: 100, projected: 110, liveProjected: 101, yetToPlay: 0, inPlay: 2, inPlayShare: share };
    expect(winChance(mine, them).mine).toBeGreaterThanOrEqual(97);
  });
  it("without clock info it behaves as before", () => {
    const mine = { actual: 108, projected: 110, liveProjected: 109, yetToPlay: 0, inPlay: 2 };
    const them = { actual: 100, projected: 110, liveProjected: 101, yetToPlay: 0, inPlay: 2 };
    expect(winChance(mine, them).mine).toBe(80);
  });
});

describe("dynasty age", () => {
  it("measures the future from today: a productive 30-year-old RB keeps far more than a quarter of his value", () => {
    expect(dynastyAgeMultiplier("RB", 30)).toBeGreaterThan(0.4);
    expect(dynastyAgeMultiplier("RB", 22)).toBeGreaterThan(dynastyAgeMultiplier("RB", 30));
    expect(dynastyAgeMultiplier("WR", 22)).toBeGreaterThan(1);
  });
});

describe("market says the role is gone", () => {
  const qbGames = [6, 7, 8, 9].map((week) => ({ week, stats: { pass_att: 34, pass_cmp: 22, pass_yd: 260, pass_td: 2, rush_att: 4, rush_yd: 20 } }));
  const ctx = (o: Partial<GameContext> = {}): GameContext => ({ matchupRatio: null, impliedTotal: null, spread: null, windMph: null, precipPct: null, dome: false, bye: false, injuryStatus: "", ...o });
  it("a QB who started recently but is the backup again follows the market, not 40% of a starter", () => {
    const starter = projectPlayerWeek({ position: "QB", priorPoints: 17, observed: qbGames, throughWeek: 10, context: ctx() });
    const benched = projectPlayerWeek({ position: "QB", priorPoints: 17, observed: qbGames, throughWeek: 10, anchorPoints: 1, context: ctx() });
    expect(starter.points).toBeGreaterThan(12);
    expect(benched.points).toBeLessThan(2.5);
  });
  it("a normal market disagreement still blends", () => {
    const ours = projectPlayerWeek({ position: "QB", priorPoints: 17, observed: qbGames, throughWeek: 10, context: ctx() });
    const blended = projectPlayerWeek({ position: "QB", priorPoints: 17, observed: qbGames, throughWeek: 10, anchorPoints: ours.points * 0.8, context: ctx() });
    expect(blended.points).toBeGreaterThan(ours.points * 0.75);
    expect(blended.points).toBeLessThan(ours.points);
  });
});
