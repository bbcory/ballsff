import { describe, expect, it } from "vitest";
import { categoryOdds, matchupWinChance } from "../src/lib/category-odds";

const none = {};

describe("category win odds", () => {
  it("a finished category is decided", () => {
    const o = categoryOdds("nhl", ["g"], { now: { g: 10 }, rest: none }, { now: { g: 7 }, rest: none });
    expect(o[0]!.p).toBe(1);
  });
  it("a close counting race with games left is near a toss-up; a big lead isn't", () => {
    const close = categoryOdds("nhl", ["g"], { now: { g: 10 }, rest: { g: 6 } }, { now: { g: 9 }, rest: { g: 6 } })[0]!.p;
    const big = categoryOdds("nhl", ["g"], { now: { g: 25 }, rest: { g: 2 } }, { now: { g: 9 }, rest: { g: 2 } })[0]!.p;
    expect(close).toBeGreaterThan(0.5);
    expect(close).toBeLessThan(0.75);
    expect(big).toBeGreaterThan(0.99);
  });
  it("reads lower-is-better ratio categories the right way", () => {
    const o = categoryOdds("mlb", ["era"], { now: { er: 4, ip: 30 }, rest: { er: 1, ip: 6 } }, { now: { er: 15, ip: 30 }, rest: { er: 1, ip: 6 } });
    expect(o[0]!.p).toBeGreaterThan(0.9);
  });
  it("turns category chances into a matchup chance", () => {
    expect(matchupWinChance([{ key: "a", p: 1 }, { key: "b", p: 1 }, { key: "c", p: 0 }])).toBe(1);
    expect(matchupWinChance([{ key: "a", p: 0.5 }, { key: "b", p: 0.5 }])).toBeCloseTo(0.5);
    // 7-2 lead with everything decided except two toss-ups: a lock.
    const odds = [1, 1, 1, 1, 1, 1, 1, 0, 0].map((p, i) => ({ key: String(i), p }));
    expect(matchupWinChance(odds)).toBe(1);
  });
});

import { winChance } from "../src/lib/win-probability";

describe("win bar in category leagues", () => {
  const side = (actual: number, cat: number, left = 3) => ({ actual, projected: actual, liveProjected: actual, yetToPlay: left, inPlay: 0, categoryWinPct: cat });
  it("uses category odds, not points", () => {
    // Behind on points but way ahead on categories.
    expect(winChance(side(50, 92), side(90, 8)).mine).toBe(92);
  });
  it("a finished category matchup goes to the category winner", () => {
    const c = winChance(side(50, 100, 0), side(90, 0, 0));
    expect(c.mine).toBe(100);
    expect(c.note).toBe("Final — you took it.");
  });
  it("points leagues are unchanged", () => {
    const a = { actual: 90, projected: 90, liveProjected: 90, yetToPlay: 0, inPlay: 0 };
    const b = { actual: 50, projected: 50, liveProjected: 50, yetToPlay: 0, inPlay: 0 };
    expect(winChance(a, b).mine).toBe(100);
  });
});
