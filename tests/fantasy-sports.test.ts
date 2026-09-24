import { describe, expect, it } from "vitest";
import { canFill, compareCategories, fantasyPoints, FANTASY_SPORTS, sumStats } from "../src/lib/fantasy-sports";

describe("basketball fantasy", () => {
  it("checks slot eligibility", () => {
    expect(canFill("nba", "G", ["PG"])).toBe(true);
    expect(canFill("nba", "F", ["PG"])).toBe(false);
    expect(canFill("nba", "UTIL", ["C"])).toBe(true);
  });

  it("scores points leagues", () => {
    expect(fantasyPoints({ pts: 20, reb: 10, to: 2 }, FANTASY_SPORTS.nba.defaultPoints)).toBe(30);
  });

  it("computes percentages from totals and flips turnovers", () => {
    const a = sumStats([{ fgm: 1, fga: 1, to: 5 }, { fgm: 0, fga: 9, to: 0 }]);
    const b = { fgm: 5, fga: 10, to: 3 };
    const r = compareCategories("nba", ["fgpct", "to"], a, b);
    expect(r.results.find((x) => x.key === "fgpct")?.winner).toBe("b");
    expect(r.results.find((x) => x.key === "to")?.winner).toBe("b");
    expect(r.losses).toBe(2);
  });
});
