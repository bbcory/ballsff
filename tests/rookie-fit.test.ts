import { describe, expect, it } from "vitest";
import { fitBoard, leagueMults, rosterRooms, rulesFromSettings, teamMults, tiers, type FitProspect, type LeagueRules } from "../src/lib/rookie-fit";
import type { Incumbent } from "../src/lib/pro-draft";

const std: LeagueRules = { superflex: false, ppr: 0.5, tePremium: 0, starters: { QB: 1, RB: 2, WR: 2, TE: 1 }, teams: 12 };
const p = (id: string, pos: string, boardRank: number, mockPick: number | null = boardRank, gradeRank: number | null = null): FitProspect => ({ id, name: id, pos, school: "State", boardRank, mockPick, landing: null, gradeRank });
const klass = [p("qb1", "QB", 1), p("wr1", "WR", 3), p("rb1", "RB", 8), p("te1", "TE", 12), p("wr2", "WR", 15), p("ot1", "OT", 2), p("rb2", "RB", 40)];
const inc = (pos: string, posRank: number, age = 25): Incumbent => ({ id: `${pos}${posRank}`, name: `${pos}${posRank}`, pos, posRank, age });

describe("league rules move positions", () => {
  it("a standard half-point league changes nothing", () => {
    const m = leagueMults(std);
    for (const pos of ["QB", "RB", "WR", "TE"] as const) expect(m[pos].mult).toBe(1);
  });
  it("superflex lifts quarterbacks by the same step the rookie score uses", () => {
    expect(leagueMults({ ...std, superflex: true }).QB.mult).toBeCloseTo(1.75, 2);
  });
  it("TE premium lifts tight ends only", () => {
    const m = leagueMults({ ...std, tePremium: 0.5 });
    expect(m.TE.mult).toBeCloseTo(1.18, 2);
    expect(m.WR.mult).toBe(1);
    expect(m.TE.why[0]!.text).toContain("TE premium");
  });
  it("no points per catch leans to running backs", () => {
    const m = leagueMults({ ...std, ppr: 0 });
    expect(m.RB.mult).toBeGreaterThan(1);
    expect(m.WR.mult).toBeLessThan(1);
  });
  it("three starting receivers lifts receivers", () => {
    expect(leagueMults({ ...std, starters: { QB: 1, RB: 2, WR: 3, TE: 1 } }).WR.mult).toBeCloseTo(1.05, 3);
  });
  it("reads rules from lineup slots", () => {
    const r = rulesFromSettings({ slots: [{ slot: "QB", count: 1 }, { slot: "RB", count: 2 }, { slot: "WR", count: 3 }, { slot: "TE", count: 1 }, { slot: "FLEX", count: 2 }, { slot: "SUPERFLEX", count: 1 }, { slot: "BN", count: 10 }], rec: 1, teBonus: 0.5, teams: 12 });
    expect(r).toEqual({ superflex: true, ppr: 1, tePremium: 0.5, starters: { QB: 1, RB: 2, WR: 3, TE: 1 }, teams: 12 });
    expect(rulesFromSettings({ slots: [{ slot: "QB", count: 2 }], rec: 1, teBonus: 0, teams: 10 }).superflex).toBe(true);
  });
});

describe("the board", () => {
  it("leaves linemen out and ranks every view from 1", () => {
    const { rows } = fitBoard(klass, std, null);
    expect(rows.map((r) => r.id)).not.toContain("ot1");
    for (const v of ["overall", "league", "mine"] as const) expect(rows.map((r) => r.rank[v]).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it("superflex moves the top quarterback up the league view", () => {
    const one = fitBoard(klass, std, null).rows.find((r) => r.id === "qb1")!;
    const sf = fitBoard(klass, { ...std, superflex: true }, null).rows.find((r) => r.id === "qb1")!;
    expect(sf.rank.league).toBeLessThan(one.rank.league);
    expect(sf.league).toBeGreaterThan(one.league);
    expect(sf.why.league[0]!.text).toContain("Superflex");
  });
  it("overall does not change with the league's rules", () => {
    const a = fitBoard(klass, std, null).rows.map((r) => [r.id, r.overall]);
    const b = fitBoard(klass, { ...std, superflex: true, tePremium: 1 }, null).rows.map((r) => [r.id, r.overall]);
    expect(new Map(a as [string, number][])).toEqual(new Map(b as [string, number][]));
  });
  it("a better BB grade than board rank lifts a player, capped at 10%", () => {
    const plain = fitBoard([p("a", "WR", 20)], std, null).rows[0]!.overall;
    const liked = fitBoard([p("a", "WR", 20, 20, 5)], std, null).rows[0]!;
    expect(liked.overall).toBeGreaterThan(plain);
    expect(liked.overall).toBeLessThanOrEqual(Math.round(plain * 1.1 * 10) / 10 + 0.1);
    expect(liked.why.overall.some((w) => w.text.includes("BB grade") && w.pct > 0)).toBe(true);
  });
});

describe("my team", () => {
  const roster = [inc("QB", 5), inc("RB", 40), inc("WR", 3), inc("WR", 10), inc("WR", 20), inc("WR", 30), inc("TE", 4, 31)];
  it("reads each room", () => {
    const rooms = rosterRooms(roster, std);
    expect(rooms.RB.state).toBe("thin");
    expect(rooms.WR.state).toBe("full");
    expect(rooms.QB.state).toBe("set");
    expect(rooms.TE.age).toBe(31);
  });
  it("needs go up, full rooms go down, old starters count", () => {
    const m = teamMults(rosterRooms(roster, std));
    expect(m.RB.tag).toBe("Need");
    expect(m.RB.mult).toBeGreaterThan(1);
    expect(m.WR.tag).toBe("Luxury");
    expect(m.WR.mult).toBeLessThan(1);
    expect(m.TE.mult).toBeGreaterThan(1);
  });
  it("a second quarterback is a need in superflex", () => {
    expect(rosterRooms(roster, { ...std, superflex: true }).QB.state).toBe("thin");
  });
  it("moves a needed position up the personal view", () => {
    const { rows } = fitBoard(klass, std, roster);
    const rb = rows.find((r) => r.id === "rb1")!, wr = rows.find((r) => r.id === "wr2")!;
    expect(rb.mine).toBeGreaterThan(rb.league);
    expect(wr.mine).toBeLessThan(wr.league);
    expect(rb.tag).toBe("Need");
  });
});

describe("tiers", () => {
  it("starts a tier at a real drop", () => {
    expect(tiers([100, 97, 95, 80, 78, 77, 60])).toEqual([1, 1, 1, 2, 2, 2, 3]);
  });
  it("a lone top player gets his own tier only on a big drop", () => {
    expect(tiers([100, 85, 84])).toEqual([1, 1, 1]);
    expect(tiers([100, 75, 74])).toEqual([1, 2, 2]);
  });
});
