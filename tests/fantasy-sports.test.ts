import { describe, expect, it } from "vitest";
import { canFill, categoryValue, rotoTable, compareCategories, fantasyPoints, formatCategory, FANTASY_SPORTS, sportNoun, sumStats } from "../src/lib/fantasy-sports";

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

const cat = (sport: "mlb" | "nhl", key: string) => FANTASY_SPORTS[sport].categories.find((c) => c.key === key)!;

describe("baseball categories", () => {
  it("computes ERA and WHIP from the week's innings (they used to always tie)", () => {
    const a = { er: 3, ip: 6, ha: 5, pbb: 1 };
    const b = { er: 6, ip: 9, ha: 4, pbb: 2 };
    expect(categoryValue(cat("mlb", "era"), a)).toBeCloseTo(4.5);
    expect(categoryValue(cat("mlb", "era"), b)).toBeCloseTo(6);
    expect(categoryValue(cat("mlb", "whip"), a)).toBeCloseTo(1);
    const r = compareCategories("mlb", ["era", "whip"], a, b);
    expect(r.results.find((x) => x.key === "era")?.winner).toBe("a");
    expect(r.results.find((x) => x.key === "whip")?.winner).toBe("b");
  });
  it("no innings means no ERA, so the side that pitched wins it", () => {
    const r = compareCategories("mlb", ["era"], { er: 0, ip: 0 }, { er: 4, ip: 5 });
    expect(r.results[0]?.a).toBeNull();
    expect(r.results[0]?.winner).toBe("b");
  });
  it("builds OBP, SLG, K/9 and Saves+Holds from box-score stats", () => {
    const t = { h: 3, bb: 1, ab: 9, b1: 1, b2: 1, b3: 0, hr: 1, pk: 9, ip: 6, sv: 2, hld: 3 };
    expect(categoryValue(cat("mlb", "obp"), t)).toBeCloseTo(0.4);
    expect(categoryValue(cat("mlb", "slg"), t)).toBeCloseTo(7 / 9);
    expect(categoryValue(cat("mlb", "k9"), t)).toBeCloseTo(13.5);
    expect(categoryValue(cat("mlb", "svhd"), t)).toBe(5);
  });
  it("formats like a box score", () => {
    expect(formatCategory(cat("mlb", "avg"), 0.2871)).toBe(".287");
    expect(formatCategory(cat("mlb", "era"), 3.456)).toBe("3.46");
    expect(formatCategory(cat("mlb", "hr"), 4)).toBe("4");
    expect(formatCategory(cat("mlb", "era"), null)).toBe("—");
  });
});

describe("hockey categories", () => {
  it("computes save percentage and GAA from goalie minutes only", () => {
    const t = { sv: 58, sa: 62, ga: 4, gmin: 120, min: 900 };
    expect(categoryValue(cat("nhl", "svpct"), t)).toBeCloseTo(58 / 62);
    expect(categoryValue(cat("nhl", "gaa"), t)).toBeCloseTo(2);
    const r = compareCategories("nhl", ["gaa"], t, { ga: 3, gmin: 60 });
    expect(r.results[0]?.winner).toBe("a");
  });
});

describe("sport nouns", () => {
  it("names college football", () => {
    expect(sportNoun("ncaaf")).toBe("college football");
    expect(sportNoun("nhl")).toBe("hockey");
  });
});

describe("roto", () => {
  it("ranks every category on season totals and adds the points", () => {
    const totals = new Map([
      ["a", { hr: 30, er: 60, ip: 200 }],
      ["b", { hr: 20, er: 40, ip: 200 }],
      ["c", { hr: 20, er: 0, ip: 0 }],
    ]);
    const t = rotoTable("mlb", ["hr", "era"], totals);
    const by = new Map(t.map((r) => [r.teamId, r]));
    // HR: a 3, b and c tie for 2nd/3rd → 1.5 each. ERA: b 3 (1.80), a 2 (2.70), c no innings → 0.
    expect(by.get("a")!.cats["hr"]!.points).toBe(3);
    expect(by.get("b")!.cats["hr"]!.points).toBe(1.5);
    expect(by.get("c")!.cats["hr"]!.points).toBe(1.5);
    expect(by.get("b")!.cats["era"]!.points).toBe(3);
    expect(by.get("a")!.cats["era"]!.points).toBe(2);
    expect(by.get("c")!.cats["era"]!.points).toBe(0);
    expect(t[0]!.teamId).toBe("a");
    expect(by.get("a")!.points).toBe(5);
    expect(by.get("b")!.points).toBe(4.5);
  });
});
