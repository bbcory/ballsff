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
    const totals = new Map([["n1", { pf: 0, maxPf: 900, adjustedPf: 0, shortWeeks: [] }], ["n2", { pf: 0, maxPf: 800, adjustedPf: 0, shortWeeks: [] }], ["n3", { pf: 0, maxPf: 1000, adjustedPf: 0, shortWeeks: [] }]]);
    expect(rookieOrder("max_pf", { standings, playoffIds, totals, games, championId: "p1", runnerUpId: "p3" })).toEqual(["n2", "n1", "n3", "p4", "p2", "p3", "p1"]);
  });
  it("toilet bowl winner gets the 1.01", () => {
    expect(rookieOrder("toilet_bowl", { standings, playoffIds, toiletFinish: ["n1", "n3", "n2"], games, championId: "p1", runnerUpId: "p3" }).slice(0, 3)).toEqual(["n1", "n3", "n2"]);
  });
  it("playoff finish: earlier exits first, worse seed first in a round", () => {
    expect(playoffFinishOrder({ playoffIdsBestFirst: playoffIds, games, championId: "p1", runnerUpId: "p3" })).toEqual(["p4", "p2", "p3", "p1"]);
  });
});
