import { describe, expect, it } from "vitest";
import { gradeThree, mergeShadow, ownPrior, ownRole, shadowPlayers, shadowStreak, usageRanks } from "./projection-shadow";
import { projectPlayerWeek } from "./projection-model";

describe("shadow inputs", () => {
  it("uses his own average once he has four games, the preseason number before", () => {
    expect(ownPrior(12, [20, 10, 15])).toBe(12);
    expect(ownPrior(12, [20, 10, 15, 15])).toBe(15);
    expect(ownPrior(-3, [])).toBe(0);
  });

  it("a player who keeps playing keeps his own line, whatever his rank", () => {
    expect(ownRole({ position: "RB", usageRank: 3, playedRecent: 3, recentWeeks: 3 })).toBe(1);
    expect(ownRole({ position: "WR", usageRank: 5, playedRecent: 2, recentWeeks: 3 })).toBeGreaterThan(0.75);
  });

  it("a player who hasn't been on the field is placed by his team's recent work", () => {
    const starter = ownRole({ position: "RB", usageRank: 1, playedRecent: 0, recentWeeks: 3 });
    const third = ownRole({ position: "RB", usageRank: 3, playedRecent: 0, recentWeeks: 3 });
    expect(starter).toBeCloseTo(0.35, 5);
    expect(third).toBeLessThan(starter);
  });

  it("only the starting quarterback plays", () => {
    expect(ownRole({ position: "QB", usageRank: 1, playedRecent: 0, recentWeeks: 3, qbStarter: true })).toBe(1);
    expect(ownRole({ position: "QB", usageRank: 2, playedRecent: 3, recentWeeks: 3 })).toBeLessThan(0.1);
  });

  it("ranks by recent work inside each team and position", () => {
    const ranks = usageRanks([
      { id: "a", unit: "CLE|RB", usage: 10, tiebreak: 1 },
      { id: "b", unit: "CLE|RB", usage: 40, tiebreak: 0 },
      { id: "c", unit: "CLE|WR", usage: 5, tiebreak: 0 },
      { id: "d", unit: "CLE|RB", usage: 10, tiebreak: 5 },
    ]);
    expect([ranks.get("b"), ranks.get("d"), ranks.get("a"), ranks.get("c")]).toEqual([1, 2, 3, 1]);
  });

  it("takes the outside weekly number out and nothing else", () => {
    const [p] = shadowPlayers([{ id: "x", priorPoints: 18, anchorPoints: 18, role: 1, own: { prior: 11, role: 0.8 }, bye: false }]);
    expect(p).toMatchObject({ id: "x", priorPoints: 11, anchorPoints: null, role: 0.8, bye: false });
  });

  it("the model still projects a regular without any outside number", () => {
    const observed = [9, 10, 11, 12].map((week) => ({ week, stats: { rec: 6, rec_tgt: 9, rec_yd: 80, rec_td: 0.5 } }));
    const context = { matchupRatio: 1, impliedTotal: 23, spread: 0, oppImplied: 23, windMph: 0, precipPct: 0, dome: true, bye: false, injuryStatus: "", playProbability: 1 };
    const out = projectPlayerWeek({ position: "WR", priorPoints: 17, observed, throughWeek: 12, context: context as never, anchorPoints: null });
    expect(out.points).toBeGreaterThan(12);
    expect(out.points).toBeLessThan(22);
  });
});

describe("saving the shadow", () => {
  const meta = { season: 2026, week: 13, builtAt: "2026-12-06T18:00:00Z" };
  it("keeps a started game's numbers as they were at kickoff", () => {
    const first = mergeShadow(null, [{ playerId: "a", team: "CLE", points: 12.345 }, { playerId: "b", team: "SF", points: 8 }], new Set(), meta);
    expect(first.rows).toEqual({ a: 12.35, b: 8 });
    const later = mergeShadow(first, [{ playerId: "a", team: "CLE", points: 0 }, { playerId: "b", team: "SF", points: 9 }], new Set(["CLE"]), meta);
    expect(later.rows).toEqual({ a: 12.35, b: 9 });
  });
  it("writes a started team that was never saved", () => {
    const out = mergeShadow(null, [{ playerId: "a", team: "CLE", points: 5 }], new Set(["CLE"]), meta);
    expect(out.rows).toEqual({ a: 5 });
  });
});

describe("grading", () => {
  it("grades all three on the same startable players", () => {
    const actual = new Map([["a", 20], ["b", 2], ["c", 10], ["d", 30]]);
    const shadow = new Map([["a", 18], ["b", 1], ["c", 7]]);
    const app = new Map([["a", 16], ["b", 2], ["c", 9], ["d", 20]]);
    const sleeper = new Map([["a", 15], ["b", 3], ["c", 10], ["d", 22]]);
    const g = gradeThree(shadow, app, sleeper, actual)!;
    // b is under the startable bar for everyone; d has no shadow number.
    expect(g.shadow.sampleSize).toBe(2);
    expect(g.app.sampleSize).toBe(2);
    expect(g.shadow.mae).toBe(2.5);
    expect(g.app.mae).toBe(2.5);
    expect(g.sleeper.mae).toBe(2.5);
    expect(g.shadow.avgBias).toBe(-2.5);
  });
  it("is null with nothing to grade", () => {
    expect(gradeThree(new Map(), new Map(), new Map(), new Map([["a", 5]]))).toBeNull();
  });
  it("counts weeks in a row, newest first, live-saved only", () => {
    const w = (week: number, shadow: number, app: number, replay = false, partial = false) => ({ week, shadow, app, replay, partial });
    expect(shadowStreak([w(13, 5.0, 5.2), w(14, 5.3, 5.25), w(15, 5.1, 5.4)])).toBe(3);
    expect(shadowStreak([w(13, 5.0, 5.2), w(14, 6.0, 5.2), w(15, 5.1, 5.4)])).toBe(1);
    expect(shadowStreak([w(12, 5.0, 5.2, true), w(13, 5.0, 5.2)])).toBe(1);
    expect(shadowStreak([w(13, 5.0, 5.2), w(14, 9, 5, false, true)])).toBe(1);
  });
});
