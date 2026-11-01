import { describe, expect, it } from "vitest";
import { insuranceValue, rosterSpotCost, toTradePoints, tradeValueGrade, weekValue, weeklyTradeValue } from "../src/lib/trade-scale";

const base = { replacement: 10, starterLine: 14, playoff: [false, false, false, false, false, false, false, false] };

describe("weeklyTradeValue", () => {
  it("values a one-week fill-in starter above a deep backup", () => {
    const fillIn = weeklyTradeValue({ ...base, weekly: [15, 6, 6, 6, 6, 6, 6, 6], healthyRate: 6, injury: "" });
    const deep = weeklyTradeValue({ ...base, weekly: [5, 5, 5, 5, 5, 5, 5, 5], healthyRate: 5, injury: "" });
    expect(fillIn.thisWeek).toBeGreaterThan(0);
    expect(fillIn.total).toBeGreaterThan(deep.total);
  });

  it("never zeroes an IR player for the season", () => {
    const ir = weeklyTradeValue({ ...base, weekly: [0, 0, 0, 0, 0, 0, 0, 0], healthyRate: 13, injury: "IR" });
    expect(ir.thisWeek).toBe(0);
    expect(ir.returnIndex).toBe(4);
    expect(ir.later).toBeGreaterThan(0);
  });

  it("gives injured weeks no value", () => {
    const out = weeklyTradeValue({ ...base, weekly: [14], playoff: [false], healthyRate: 14, injury: "Out" });
    expect(out.total).toBe(0);
  });
});

describe("weekValue", () => {
  it("keeps a bench piece below a marginal starter", () => {
    expect(weekValue(9.9, 10, 14)).toBeLessThan(weekValue(11, 10, 14));
    expect(weekValue(9, 10, 14)).toBeGreaterThan(0);
    expect(weekValue(6, 10, 14)).toBe(0);
  });
});

describe("insuranceValue", () => {
  it("gives the RB2 handcuff more than a WR backup and more when the lead is hurt", () => {
    expect(insuranceValue("RB", 2, 100, false, 50)).toBeGreaterThan(insuranceValue("WR", 2, 100, false, 50));
    expect(insuranceValue("RB", 2, 100, true, 50)).toBeGreaterThan(insuranceValue("RB", 2, 100, false, 50));
    expect(insuranceValue("RB", 1, 100, false, 50)).toBe(0);
    expect(insuranceValue("RB", 2, 1000, true, 50)).toBe(50);
  });
});

describe("scale and roster cost", () => {
  it("maps the top asset near 10,000 and keeps bench values visible", () => {
    expect(toTradePoints(100, 100)).toBe(10000);
    expect(toTradePoints(2, 100)).toBeGreaterThan(100);
    expect(toTradePoints(0, 100)).toBe(0);
  });

  it("maps internal values onto a bounded, monotonic 1–99 Value Grade", () => {
    expect(tradeValueGrade(10000)).toBe(99);
    expect(tradeValueGrade(0)).toBe(1);
    expect(tradeValueGrade(5000)).toBeGreaterThan(tradeValueGrade(2500));
    expect(tradeValueGrade(20000)).toBe(99);
  });

  it("grades solid starters as starters, not cuts", () => {
    // Half the league-best value is a starter (70s), not a red 30-something.
    expect(tradeValueGrade(5000)).toBeGreaterThanOrEqual(68);
    expect(tradeValueGrade(2500)).toBeGreaterThanOrEqual(45);
    expect(tradeValueGrade(2500)).toBeLessThan(68);
    expect(tradeValueGrade(9000)).toBeGreaterThanOrEqual(90);
  });

  it("charges the lowest-valued drops when over the limit", () => {
    expect(rosterSpotCost([100, 50, 5, 2], 3)).toBe(2);
    expect(rosterSpotCost([100, 50], 3)).toBe(0);
  });
});

describe("weeklyTradeValue playoff weeks", () => {
  const playoff = [false, false, false, false, false, false, true, true];
  it("credits the fantasy playoff weeks with real value", () => {
    const v = weeklyTradeValue({ weekly: [12, 12, 12, 12, 12, 12, 12, 12], healthyRate: 12, injury: "", replacement: 8, starterLine: 10, playoff });
    expect(v.playoff).toBeGreaterThan(0);
    expect(v.playoff).toBeLessThan(v.total);
    // The playoff boost has to outweigh the weekly decay, or the playoffs are free.
    expect(v.playoff / v.total).toBeGreaterThan(2 / 8);
  });
  it("keeps a questionable starter worth value when the feed stops after one week", () => {
    const v = weeklyTradeValue({ weekly: [11.9, 11.4, 11.4, 11.4, 11.4, 11.4, 11.4], healthyRate: 11.4, injury: "Questionable", replacement: 8.4, starterLine: 10.2, playoff: [false, false, false, false, false, false, false] });
    expect(v.expectedPoints).toBeGreaterThan(70);
    expect(v.total).toBeGreaterThan(0);
  });
});
