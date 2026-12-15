import { describe, expect, it } from "vitest";
import { playoffFinishOrder, rookieOrder, seasonTotals, toiletBowlFinish } from "../src/lib/rookie-order";

const slots = [{ slot: "QB", count: 1 }, { slot: "RB", count: 1 }, { slot: "BN", count: 2 }];

describe("seasonTotals", () => {
  const facts: Record<string, { position: string; pts: Record<number, number>; bye?: number | null }> = {
    qb1: { position: "QB", pts: { 1: 20, 2: 20, 3: 20 } },
    rb1: { position: "RB", pts: { 1: 15, 2: 15, 3: 15 } },
    rb2: { position: "RB", pts: { 1: 5, 2: 5, 3: 5 } },
    rbBye: { position: "RB", pts: { 1: 10, 3: 10 }, bye: 2 },
  };
  const lineup = (t: string, w: number) =>
    t === "tank"
      ? { starters: ["qb1", "rb2"], bench: ["rb1"] } // benches his best back
      : t === "ghost" && w === 2
        ? { starters: ["qb1", "rbBye"], bench: ["rb1"] } // started a player on bye
        : { starters: ["qb1", "rb1"], bench: ["rb2"] };
  const actual = (t: string, w: number) => {
    const lu = lineup(t, w);
    return lu.starters.reduce((a, id) => a + (facts[id!]?.pts[w] ?? 0), 0);
  };
  const totals = seasonTotals({ teams: ["tank", "ghost", "fair"], weeks: [1, 2, 3], fromWeek: 2, slots, actual, lineup, facts: (id) => facts[id] });
  it("max potential points can't be tanked by benching", () => {
    expect(totals.get("tank")!.maxPf).toBe(70);
    expect(totals.get("tank")!.pf).toBe(50);
  });
  it("only counts weeks from the startup draft on", () => {
    expect(totals.get("fair")!.pf).toBe(70);
  });
  it("a week without a full healthy lineup counts as its best possible score", () => {
    expect(totals.get("ghost")!.shortWeeks).toEqual([2]);
    expect(totals.get("ghost")!.adjustedPf).toBe(70);
  });
});

describe("anti-tank safeguards", () => {
  const slots2 = [{ slot: "QB", count: 1 }, { slot: "TE", count: 1 }, { slot: "BN", count: 2 }];
  const repl = { QB: 15, TE: 6 };
  const facts: Record<string, { position: string; pts: Record<number, number>; bye?: number | null }> = {
    qb: { position: "QB", pts: { 1: 20, 2: 20, 3: 20 } },
    // Out from week 2 on and never plays again: the old before/after rule couldn't see it.
    bowers: { position: "TE", pts: { 1: 12 } },
    te2: { position: "TE", pts: { 1: 4, 2: 4, 3: 4 } },
  };
  const lineup = (t: string) =>
    t === "noTe" ? { starters: ["qb", "bowers"], bench: [] } // started the out TE, no other TE
      : t === "hasTe" ? { starters: ["qb", "bowers"], bench: ["te2"] } // had a TE on the bench
        : { starters: ["qb", "te2"], bench: [] };
  const actual = (t: string, w: number) => lineup(t).starters.reduce((a, id) => a + (facts[id]?.pts[w] ?? 0), 0);
  const totals = seasonTotals({
    teams: ["noTe", "hasTe", "fair"], weeks: [1, 2, 3], fromWeek: 1, slots: slots2, actual, lineup: (t) => lineup(t), facts: (id) => facts[id],
    replacement: repl, teamPlayed: () => true,
  });

  it("an empty position counts as a waiver-level player in the best lineup", () => {
    // Week 1: 20 + 12. Weeks 2–3: 20 + waiver TE 6.
    expect(totals.get("noTe")!.maxPf).toBe(32 + 26 + 26);
    expect(totals.get("noTe")!.flags.filter((f) => f.kind === "no_player").map((f) => f.week)).toEqual([2, 3]);
  });
  it("a real TE on the bench is used instead of the waiver level", () => {
    expect(totals.get("hasTe")!.maxPf).toBe(32 + 24 + 24);
    expect(totals.get("hasTe")!.flags.some((f) => f.kind === "no_player")).toBe(false);
  });
  it("uses the schedule to see a starter who's out for good", () => {
    const flags = totals.get("noTe")!.flags.filter((f) => f.kind === "sat");
    expect(flags.map((f) => f.week)).toEqual([2, 3]);
    expect(totals.get("noTe")!.shortWeeks).toEqual([2, 3]);
    expect(totals.get("noTe")!.adjustedPf).toBe(32 + 26 + 26);
    expect(totals.get("fair")!.flags).toEqual([]);
  });
  it("flags empty starting spots", () => {
    const t = seasonTotals({ teams: ["x"], weeks: [1], fromWeek: 1, slots: slots2, actual: () => 20, lineup: () => ({ starters: ["qb", null], bench: ["te2"] }), facts: (id) => facts[id], replacement: repl });
    expect(t.get("x")!.flags).toEqual([{ week: 1, kind: "empty", count: 1 }]);
    expect(t.get("x")!.adjustedPf).toBe(24);
  });
});

describe("toiletBowlFinish", () => {
  it("winner first, then by how far each team got", () => {
    const pts: Record<string, number[]> = { a: [80, 90], b: [100, 70], c: [90, 120], d: [70, 0] };
    const order = toiletBowlFinish({ fieldBestFirst: ["a", "b", "c", "d"], weeks: [15, 16], score: (t, w) => pts[t]![w - 15]! });
    // Round 1: a(1) v d(4) → a; b(2) v c(3) → b. Final: a 90 v b 70 → a.
    expect(order).toEqual(["a", "b", "d", "c"]);
  });
});

describe("rookieOrder", () => {
  const standings = ["p1", "p2", "p3", "p4", "n1", "n2", "n3"];
  const playoffIds = ["p1", "p2", "p3", "p4"];
  const games = [
    { week: 15, home: { id: "p1", points: 100 }, away: { id: "p4", points: 90 }, final: true },
    { week: 15, home: { id: "p2", points: 80 }, away: { id: "p3", points: 95 }, final: true },
    { week: 16, home: { id: "p1", points: 110 }, away: { id: "p3", points: 100 }, final: true },
  ];
  it("max_pf: lowest max potential first, playoff teams by finish, champion last", () => {
    const totals = new Map([["n1", { pf: 0, maxPf: 900, adjustedPf: 0, shortWeeks: [], flags: [] }], ["n2", { pf: 0, maxPf: 800, adjustedPf: 0, shortWeeks: [], flags: [] }], ["n3", { pf: 0, maxPf: 1000, adjustedPf: 0, shortWeeks: [], flags: [] }]]);
    expect(rookieOrder("max_pf", { standings, playoffIds, totals, games, championId: "p1", runnerUpId: "p3" })).toEqual(["n2", "n1", "n3", "p4", "p2", "p3", "p1"]);
  });
  it("toilet bowl winner gets the 1.01", () => {
    expect(rookieOrder("toilet_bowl", { standings, playoffIds, toiletFinish: ["n1", "n3", "n2"], games, championId: "p1", runnerUpId: "p3" }).slice(0, 3)).toEqual(["n1", "n3", "n2"]);
  });
  it("playoff finish: earlier exits first, worse seed first in a round", () => {
    expect(playoffFinishOrder({ playoffIdsBestFirst: playoffIds, games, championId: "p1", runnerUpId: "p3" })).toEqual(["p4", "p2", "p3", "p1"]);
  });
});

describe("best lineup, spot by spot", () => {
  it("names who fills each spot and marks waiver fills", async () => {
    const { bestLineupDetail } = await import("../src/lib/rookie-order");
    const r = bestLineupDetail(
      [
        { id: "qb", position: "QB", pts: 20 },
        { id: "rb1", position: "RB", pts: 15 },
        { id: "wr1", position: "WR", pts: 9 },
        { id: "wr2", position: "WR", pts: 12 },
        { id: "te", position: "TE", pts: undefined },
      ],
      [{ slot: "QB", count: 1 }, { slot: "RB", count: 1 }, { slot: "WR", count: 1 }, { slot: "TE", count: 1 }, { slot: "FLEX", count: 1 }],
      { TE: 6.5, RB: 8, WR: 8, QB: 12 },
    );
    expect(r.picks.find((p) => p.slot === "TE")).toMatchObject({ playerId: null, waiver: true, pts: 6.5 });
    expect(r.picks.find((p) => p.slot === "WR")?.playerId).toBe("wr2");
    expect(r.picks.find((p) => p.slot === "FLEX")?.playerId).toBe("wr1");
    expect(r.total).toBe(62.5);
  });
});

import { liveWeekEstimate, type LiveSeat } from "../src/lib/rookie-order";
describe("live week estimate for the first-pick race", () => {
  const slots = [{ slot: "QB", count: 1 }, { slot: "RB", count: 2 }, { slot: "WR", count: 2 }, { slot: "TE", count: 1 }] as never;
  const rep = { QB: 15, RB: 8, WR: 8, TE: 6, K: 7, DEF: 6 };
  const s = (id: string, position: string, points: number, projected: number, gameStatus: string, injury = ""): LiveSeat => ({ id, position, points, projected, gameStatus, injury });
  it("adds waiver level for spots nobody can fill, before the week is final", () => {
    const seats = [s("qb", "QB", 18, 16, "post"), s("rb1", "RB", 0, 0, "pre", "IR"), s("wr1", "WR", 6, 12, "in"), s("wr2", "WR", 0, 9, "pre"), s("te", "TE", 0, 0, "bye")];
    const e = liveWeekEstimate(seats, slots, rep);
    expect(e.now).toBe(24); // 18 + 6 scored so far
    expect(e.fill).toBe(8 + 8 + 6); // two RB spots and the TE spot
    expect(e.fillSpots.sort()).toEqual(["RB", "RB", "TE"]);
    expect(e.final).toBe(18 + 12 + 9 + 22);
  });
  it("a healthy bench player fills the spot instead of waiver level", () => {
    const seats = [s("rb1", "RB", 0, 0, "pre", "Out"), s("rb2", "RB", 0, 11, "pre"), s("rb3", "RB", 4, 4, "post")];
    const e = liveWeekEstimate(seats, [{ slot: "RB", count: 2 }] as never, rep);
    expect(e.fill).toBe(0);
    expect(e.final).toBe(15);
  });
  it("a player who played and scored nothing counts as having played", () => {
    const e = liveWeekEstimate([s("rb1", "RB", 0, 9, "post")], [{ slot: "RB", count: 1 }] as never, rep);
    expect(e.fill).toBe(0);
    expect(e.final).toBe(0);
  });
  it("an injured starter whose game ended with nothing is filled", () => {
    const e = liveWeekEstimate([s("rb1", "RB", 0, 0, "post", "Out")], [{ slot: "RB", count: 1 }] as never, rep);
    expect(e.fill).toBe(8);
  });
});

import { recordedStat, statRuleApplies } from "@/lib/rookie-order";

describe("did he play? (one stat counts, Dec 13, 2026)", () => {
  it("one sneak, one target or one kick is a recorded stat; snaps, games played and point totals are not", () => {
    expect(recordedStat({ rush_att: 1 })).toBe(true);
    expect(recordedStat({ rec_tgt: 1 })).toBe(true);
    expect(recordedStat({ xpa: 1 })).toBe(true);
    expect(recordedStat({ rush_yd: -2 })).toBe(true);
    expect(recordedStat({ gp: 1, off_snp: 12, tm_off_snp: 60, pts_ppr: 0, pos_rank_ppr: 88 })).toBe(false);
    // Returns don't count (Dec 14, 2026): Trevor Etienne's Week 14 line, 5 kick returns and 2 punt returns.
    expect(recordedStat({ gms_active: 1, gp: 1, kr: 5, kr_lng: 25, kr_yd: 109, kr_ypa: 21.8, pr: 2, pr_lng: 8, pr_yd: 8, pr_ypa: 4, st_snp: 10, tm_def_snp: 56, tm_off_snp: 76, tm_st_snp: 35, pos_rank_ppr: 999 })).toBe(false);
    expect(recordedStat({ kr: 3, rec_tgt: 1 })).toBe(true);
    expect(recordedStat({})).toBe(false);
    expect(recordedStat(null)).toBe(false);
  });
  it("starts in Week 14 of 2026 and stays on after", () => {
    expect(statRuleApplies(2026, 13)).toBe(false);
    expect(statRuleApplies(2026, 14)).toBe(true);
    expect(statRuleApplies(2027, 1)).toBe(true);
  });
  const slots = [{ slot: "QB", count: 1 }, { slot: "BN", count: 3 }] as never;
  const qb = (o: Partial<Parameters<typeof liveWeekEstimate>[0][number]>) => ({ id: "qb", position: "QB", points: 0, projected: 15, gameStatus: "post", injury: "", ...o });
  it("a QB who came in for one sneak counts at his 0 points and is not replaced", () => {
    const r = liveWeekEstimate([qb({ recorded: true, injury: "D" })], slots, { QB: 14 });
    expect(r.final).toBe(0);
    expect(r.fillSpots).toEqual([]);
  });
  it("a QB whose game is over with nothing recorded is replaced by a waiver-level QB", () => {
    const r = liveWeekEstimate([qb({ recorded: false })], slots, { QB: 14 });
    expect(r.final).toBe(14);
    expect(r.fillSpots).toEqual(["QB"]);
  });
  it("a player still to play is counted at his projection", () => {
    expect(liveWeekEstimate([qb({ gameStatus: "pre", recorded: false })], slots, { QB: 14 }).final).toBe(15);
  });
});

describe("waiver level locked per week", () => {
  it("each week fills an empty spot with its own set", () => {
    const slots = [{ slot: "QB", count: 1 }, { slot: "BN", count: 1 }] as never;
    const totals = seasonTotals({
      teams: ["t"], weeks: [13, 14], fromWeek: 1, slots,
      actual: () => 0,
      lineup: () => ({ starters: ["qb"], bench: [] }),
      facts: () => ({ position: "QB", pts: {} }),
      replacement: (w) => (w === 13 ? { QB: 12 } : { QB: 15 }),
    });
    expect(totals.get("t")!.weeks!.map((w) => w.best)).toEqual([12, 15]);
    expect(totals.get("t")!.maxPf).toBe(27);
  });
});

import { startingPositions } from "@/lib/rookie-order";
describe("positions a league starts", () => {
  it("leaves out kicker and defense when the league has no spot for them, and expands flex spots", () => {
    expect(startingPositions([{ slot: "QB", count: 1 }, { slot: "RB", count: 2 }, { slot: "WR", count: 2 }, { slot: "TE", count: 1 }, { slot: "FLEX", count: 1 }, { slot: "SUPERFLEX", count: 1 }, { slot: "BN", count: 6 }]).sort()).toEqual(["QB", "RB", "TE", "WR"]);
    expect(startingPositions([{ slot: "QB", count: 1 }, { slot: "K", count: 1 }, { slot: "DEF", count: 1 }, { slot: "K", count: 0 }]).sort()).toEqual(["DEF", "K", "QB"]);
  });
});

describe("cantFill (Dec 14, 2026: the team sheet put IR players into empty spots)", () => {
  it("a player ruled out on IR can't fill a spot, so the spot gets waiver level", async () => {
    const { cantFill, bestLineupDetail } = await import("@/lib/rookie-order");
    const love = { id: "love", position: "RB", points: 0, projected: 0, gameStatus: "post", recorded: false, injury: "IR" };
    expect(cantFill(love)).toBe(true);
    expect(cantFill({ ...love, gameStatus: "pre" })).toBe(true);
    const r = bestLineupDetail([{ id: "love", position: "RB", pts: cantFill(love) ? undefined : 0 }], [{ slot: "RB", count: 1 }] as never, { RB: 6.4 });
    expect(r.picks[0]).toMatchObject({ playerId: null, waiver: true, pts: 6.4 });
  });
});
