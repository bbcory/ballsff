import { describe, expect, it } from "vitest";
import { medianResults, standingsRulesLine, weekMedian, wildcardCount, wildcardOrder } from "../src/lib/standings-rules";

describe("league median", () => {
  it("top half wins with an even number of teams", () => {
    const r = medianResults([{ id: "a", pts: 120 }, { id: "b", pts: 90 }, { id: "c", pts: 101 }, { id: "d", pts: 100 }]);
    expect(weekMedian([120, 90, 101, 100])).toBe(100.5);
    expect([...r.entries()]).toEqual([["a", 1], ["b", -1], ["c", 1], ["d", -1]]);
  });
  it("with an odd number of teams the middle team ties", () => {
    const r = medianResults([{ id: "a", pts: 120 }, { id: "b", pts: 90 }, { id: "c", pts: 100 }]);
    expect(r.get("c")).toBe(0);
    expect(r.get("a")).toBe(1);
    expect(r.get("b")).toBe(-1);
  });
  it("two teams on the median line both tie, and one team alone gets nothing", () => {
    const r = medianResults([{ id: "a", pts: 100 }, { id: "b", pts: 100 }, { id: "c", pts: 80 }, { id: "d", pts: 120 }]);
    expect(r.get("a")).toBe(0);
    expect(r.get("b")).toBe(0);
    expect(medianResults([{ id: "a", pts: 100 }]).size).toBe(0);
  });
});

describe("points wildcard", () => {
  const teams = [
    { id: "a", pf: 1500 }, { id: "b", pf: 1400 }, { id: "c", pf: 1300 }, { id: "d", pf: 1200 },
    { id: "e", pf: 1100 }, { id: "f", pf: 1000 }, { id: "g", pf: 1600 }, { id: "h", pf: 900 },
  ];
  const pf = (t: { pf: number }) => t.pf;
  it("the last spot goes to the most points among teams that missed", () => {
    const { order, wildcardIds } = wildcardOrder(teams, 4, 1, pf);
    expect(order.map((t) => t.id)).toEqual(["a", "b", "c", "g", "d", "e", "f", "h"]);
    expect([...wildcardIds]).toEqual(["g"]);
  });
  it("a team already in on record doesn't use a wildcard; the next best points do", () => {
    const { order } = wildcardOrder(teams, 6, 2, pf);
    expect(order.slice(0, 6).map((t) => t.id)).toEqual(["a", "b", "c", "d", "g", "e"]);
  });
  it("ties on points keep the standings order", () => {
    const tied = [{ id: "a", pf: 1 }, { id: "b", pf: 5 }, { id: "c", pf: 9 }, { id: "d", pf: 9 }];
    expect(wildcardOrder(tied, 2, 1, pf).order.map((t) => t.id)).toEqual(["a", "c", "b", "d"]);
  });
  it("always leaves at least one spot earned on record, and off is off", () => {
    expect(wildcardCount(3, 2, 8)).toBe(1);
    expect(wildcardCount(-2, 6, 8)).toBe(0);
    expect(wildcardOrder(teams, 4, 0, pf).order).toBe(teams);
  });
});

describe("rules line", () => {
  it("reads naturally", () => {
    expect(standingsRulesLine(false, 0)).toBeNull();
    expect(standingsRulesLine(true, 0)).toBe("Every team also plays the league median each week (above it is a win, below it a loss).");
    expect(standingsRulesLine(false, 2)).toBe("The last 2 playoff spots go to the most points among teams that missed on record.");
  });
});
