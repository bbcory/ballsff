import { describe, expect, it } from "vitest";
import { bestLineup, dynastyTradeView, projectValue, teamOutlook, windowReason, type OutlookPlayer } from "@/lib/dynasty-outlook";

const SLOTS = [
  { slot: "QB", count: 1 }, { slot: "RB", count: 2 }, { slot: "WR", count: 2 }, { slot: "TE", count: 1 },
  { slot: "FLEX", count: 2 }, { slot: "SUPERFLEX", count: 1 }, { slot: "BN", count: 10 }, { slot: "TAXI", count: 3 }, { slot: "IR", count: 2 },
];
const P = (id: string, position: string, age: number, value: number): OutlookPlayer => ({ id, name: id, position, age, value });

describe("projectValue", () => {
  it("vets fall, prime holds, young players rise a little", () => {
    expect(projectValue(6000, "RB", 29, 2)).toBeLessThan(4500);
    expect(projectValue(6000, "QB", 27, 2)).toBe(6000);
    const young = projectValue(6000, "WR", 21, 2);
    expect(young).toBeGreaterThan(6000);
    expect(young).toBeLessThan(7500);
  });
});

describe("bestLineup", () => {
  it("fills superflex with a second QB and flex with RB/WR/TE", () => {
    const players = [P("q1", "QB", 27, 8000), P("q2", "QB", 30, 5000), P("r1", "RB", 23, 7000), P("r2", "RB", 24, 4000), P("r3", "RB", 25, 3000), P("w1", "WR", 25, 7500), P("w2", "WR", 26, 6000), P("w3", "WR", 22, 3500), P("t1", "TE", 26, 3000), P("k", "K", 30, 100)];
    const lineup = bestLineup(players, SLOTS).map((p) => p.id);
    expect(lineup).toHaveLength(9);
    expect(lineup).toContain("q2");
    expect(lineup).not.toContain("k");
  });
});

describe("teamOutlook", () => {
  const old = [P("q1", "QB", 34, 6000), P("q2", "QB", 36, 3000), P("r1", "RB", 28, 6000), P("r2", "RB", 29, 5000), P("w1", "WR", 30, 6000), P("w2", "WR", 31, 5000), P("t1", "TE", 31, 4000), P("w3", "WR", 30, 3000), P("r3", "RB", 27, 2500)];
  const young = [P("q1", "QB", 23, 6000), P("q2", "QB", 24, 3000), P("r1", "RB", 22, 6000), P("r2", "RB", 22, 5000), P("w1", "WR", 22, 6000), P("w2", "WR", 23, 5000), P("t1", "TE", 24, 4000), P("w3", "WR", 21, 3000), P("r3", "RB", 21, 2500)];
  it("same value today, very different futures", () => {
    const o = teamOutlook(old, [], SLOTS, 2027), y = teamOutlook(young, [], SLOTS, 2027);
    expect(Math.abs(o.nowValue - y.nowValue)).toBeLessThan(10);
    expect(y.futureScore).toBeGreaterThan(o.futureScore * 1.2);
    expect(y.value2028).toBeGreaterThan(o.value2028);
    expect(o.aging.length).toBeGreaterThan(0);
    expect(y.ageGroups[0]!.pct).toBe(100);
    expect(o.avgStarterAge).toBeGreaterThan(y.avgStarterAge!);
  });
  it("picks add to the future, not to now", () => {
    const base = teamOutlook(old, [], SLOTS, 2027);
    const withPicks = teamOutlook(old, [{ season: 2027, round: 1, value: 5000 }], SLOTS, 2027);
    expect(withPicks.nowValue).toBe(base.nowValue);
    expect(withPicks.futureScore).toBeGreaterThan(base.futureScore);
    expect(withPicks.pickValue).toBe(5000);
  });
});

describe("windowReason", () => {
  it("reads like a sentence", () => {
    expect(windowReason({ window: "contend", nowRank: 1, futureRank: 7, teams: 12, firsts: 0, avgStarterAge: 28.4, youngPct: 20 })).toBe("Built to win now: 1st now, 7th in two years, starters average 28.4, no first-round picks.");
  });
});

describe("dynastyTradeView", () => {
  it("vet for a young player + a first: one side wins now, the other builds", () => {
    const vet = { id: "v", name: "Vet RB", position: "RB", age: 28, value: 6000 };
    const kid = { id: "k", name: "Young WR", position: "WR", age: 21, value: 3500 };
    const first = { id: "p", name: "2027 1st", position: "PICK", age: null, value: 3000, pick: { season: 2027 } };
    const v = dynastyTradeView([vet], [kid, first], 2027); // A gives the vet
    expect(v.a.verdict).toBe("builds-later");
    expect(v.b.verdict).toBe("wins-now");
    expect(v.a.share + v.b.share).toBe(100);
  });
  it("an even swap reads even", () => {
    const x = { id: "x", name: "X", position: "WR", age: 25, value: 5000 };
    const y = { id: "y", name: "Y", position: "WR", age: 25, value: 5100 };
    expect(dynastyTradeView([x], [y], 2027).a.verdict).toBe("even");
  });
});

import { reportHeadline } from "@/lib/dynasty-outlook.server";

describe("weekly dynasty report headline", () => {
  const base = { teamId: "t", days: 7, risers: [], fallers: [], aging: [], promote: [], window: null, nowRank: null, futureRank: null };
  it("stays quiet when nothing moved", () => {
    expect(reportHeadline(base)).toBeNull();
  });
  it("sums up the biggest moves", () => {
    const line = reportHeadline({
      ...base,
      risers: [{ id: "a", name: "Bijan Robinson", position: "RB", from: 7000, to: 7800, pct: 11 }],
      aging: [{ id: "b", name: "Derrick Henry", position: "RB", age: 32, value: 2000, note: "" }],
    });
    expect(line).toBe("Bijan Robinson +11% · Derrick Henry is in his sell window");
  });
});
