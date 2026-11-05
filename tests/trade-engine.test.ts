import { describe, expect, it } from "vitest";
import { acceptChance, dealVerdict, packageValue, readDeal } from "../src/lib/trade-engine";
import { anchorPoolToMarket, checkTrade, packageValue as labPackage, tradeVerdict } from "../src/lib/lab";
import { labVerdict } from "../src/lib/trade-lab";

describe("one trade engine", () => {
  it("a star is worth more than two pieces that only add up to him", () => {
    expect(packageValue([5000, 5000], 10000)).toBeLessThan(10000);
    // Three bench pieces for a star is not fair just because the numbers add up.
    const deal = readDeal([10000], [3400, 3300, 3300]);
    expect(deal.verdict).not.toBe("Fair");
    expect(deal.favors).toBe("b");
  });
  it("two real starters for one star can be fair", () => {
    const deal = readDeal([10000], [6200, 6000]);
    expect(["Fair", "Slight edge"]).toContain(deal.verdict);
  });
  it("the best piece on each side always counts in full", () => {
    expect(packageValue([7000])).toBe(7000);
    expect(packageValue([7000, 0, -3])).toBe(7000);
  });
  it("a forced drop comes off what the receiving team gets", () => {
    const without = readDeal([6000], [3000, 3000]);
    const withCost = readDeal([6000], [3000, 3000], { costA: 800 });
    expect(withCost.sentB).toBeLessThan(without.sentB);
  });
  it("shares always total 100 and fair means no winner", () => {
    const d = readDeal([5000], [5050]);
    expect(d.share.a + d.share.b).toBe(100);
    expect(d.verdict).toBe("Fair");
    expect(d.favors).toBeNull();
  });
  it("every calculator uses the same verdict thresholds", () => {
    for (const g of [0, 0.04, 0.07, 0.15, 0.3]) {
      expect(tradeVerdict(g)).toBe(dealVerdict(g));
      expect(labVerdict(g)).toBe(dealVerdict(g));
    }
  });
  it("the Lab calculator packages the same way", () => {
    expect(labPackage([{ vor: 10 }, { vor: 4 }])).toBe(packageValue([10, 4]));
  });
  it("Lab checkTrade agrees with the shared engine", () => {
    const p = (id: string, pos: string, vor: number) => ({ id, name: id, pos, team: "X", perWeek: vor, playoffTotal: vor * 3, vor, value: 50, injury: "" }) as never;
    const r = checkTrade([p("a", "RB", 12), p("b", "WR", 6)], [p("a", "RB", 12)], [p("c", "WR", 7), p("d", "WR", 6)], ["QB", "RB", "WR", "TE", "FLEX"], 8);
    const d = readDeal([12], [7, 6]);
    expect(r.verdict).toBe(d.verdict);
    expect(r.myShare).toBe(d.share.a);
  });
});

describe("accept chance", () => {
  it("rises with value and lineup help", () => {
    const low = acceptChance({ theirShare: 40, theirLineupDelta: -2 });
    const even = acceptChance({ theirShare: 50, theirLineupDelta: 0 });
    const high = acceptChance({ theirShare: 60, theirLineupDelta: 3 });
    expect(low).toBeLessThan(even);
    expect(even).toBeLessThan(high);
    expect(high).toBeLessThanOrEqual(100);
  });
});

describe("Lab market anchor", () => {
  it("keeps the model within ±25% of the market on the model's own scale", () => {
    const players = Array.from({ length: 30 }, (_, i) => ({ id: `p${i}`, pos: "WR", vor: 10, value: 50 }));
    players[0]!.vor = 40; // model way above the market
    const market = new Map(players.map((p) => [p.id, 1000]));
    anchorPoolToMarket(players, market, { rec: 1, tePrem: 0, passTd: 4, teams: 12, superflex: false } as never);
    expect(players[0]!.vor).toBeCloseTo(12.5, 1);
    expect(players[1]!.vor).toBe(10);
  });
});

import { retroTrade, type RetroPlayerFacts } from "../src/lib/trade-retro";

describe("trade history re-grade", () => {
  const weeks = (from: number, to: number, v: number) => Object.fromEntries(Array.from({ length: to - from + 1 }, (_, i) => [from + i, v]));
  const f = (id: string, pos: string, proj: Record<number, number>, pts: Record<number, number>, injury: string | null = null): RetroPlayerFacts => ({ id, name: id, position: pos, nflTeam: null, headshot: null, injury, bye: null, proj, pts });
  const run = (loveInjury: string | null) => {
    const facts = new Map<string, RetroPlayerFacts>([
      ["star", f("star", "WR", weeks(1, 10, 14), weeks(8, 9, 14))],
      ["hurt", f("hurt", "RB", { ...weeks(1, 7, 13), 8: 0, 9: 0, 10: 0 }, {}, loveInjury)],
      ["d1", f("d1", "WR", weeks(1, 10, 11), weeks(8, 9, 11))],
      ["d2", f("d2", "WR", weeks(1, 10, 10.5), weeks(8, 9, 10.5))],
      ["d3", f("d3", "WR", weeks(1, 10, 9.5), weeks(8, 9, 9.5))],
    ]);
    return retroTrade({ id: "t", date: "", effectiveWeek: 8, teamA: "me", teamB: "them", items: [
      { playerId: "star", from: "them", to: "me" }, { playerId: "hurt", from: "them", to: "me" },
      { playerId: "d1", from: "me", to: "them" }, { playerId: "d2", from: "me", to: "them" }, { playerId: "d3", from: "me", to: "them" },
    ] }, facts, { lastFinal: 9, currentWeek: 10, finalWeek: 17 });
  };
  it("a hurt player keeps his healthy value after his expected return", () => {
    const hurt = run("IR").sides[0].receives.find((p) => p.id === "hurt")!;
    expect(hurt.rosNow).toBeGreaterThan(0);
  });
  it("the best player for three depth pieces is not graded as a loss", () => {
    const me = run("IR").sides[0];
    expect(me.nowIn).toBeGreaterThan(me.nowOut);
    expect(["F", "D", "C-", "C"]).not.toContain(me.letterNow);
  });
});
