import { describe, expect, it } from "vitest";
import { capProblem, capRules, capUsed, deadMoney, resignPrice, rookieSalary, tagPrice, valuePrices, waiverSalary, yearsForAge } from "../src/lib/contracts";

const r = capRules({ capTotal: 200, maxContractYears: 4, deadCapPct: 50 });

describe("rules", () => {
  it("fills sensible defaults", () => {
    expect(r).toEqual({ cap: 200, minSalary: 1, maxYears: 4, rookieYears: 3, deadCapPct: 50, resignPremiumPct: 10, franchiseTag: true });
  });
});

describe("value prices", () => {
  // A 12-team league of 25 players each with a realistic spread of values.
  const values = Array.from({ length: 300 }, (_, i) => ({ id: `p${i}`, value: Math.round(10000 * Math.exp(-i / 60)) }));
  const prices = valuePrices(values, r, 12);
  it("the league's prices fill about 85% of all teams' cap", () => {
    const total = [...prices.values()].reduce((s, x) => s + x, 0);
    expect(total).toBeGreaterThan(0.8 * 200 * 12);
    expect(total).toBeLessThan(0.95 * 200 * 12);
  });
  it("stars cost a lot more than role players, but no one tops 30% of the cap", () => {
    expect(prices.get("p0")!).toBeLessThanOrEqual(60);
    expect(prices.get("p0")!).toBeGreaterThan(prices.get("p30")! * 1.5);
    expect(prices.get("p299")!).toBe(1);
  });
});

describe("rookies, waivers and years", () => {
  it("rookie scale slides from 5% of the cap at 1.01 to the minimum after round 2", () => {
    expect(rookieSalary(1, 12, r)).toBe(10);
    expect(rookieSalary(12, 12, r)).toBe(4);
    expect(rookieSalary(24, 12, r)).toBe(1);
    expect(rookieSalary(40, 12, r)).toBe(1);
  });
  it("a waiver salary is the bid, at least the minimum", () => {
    expect(waiverSalary(17, r)).toBe(17);
    expect(waiverSalary(0, r)).toBe(1);
  });
  it("first contracts run longer for young players, within the max", () => {
    expect(yearsForAge(22, r)).toBe(4);
    expect(yearsForAge(26, r)).toBe(3);
    expect(yearsForAge(29, r)).toBe(2);
    expect(yearsForAge(32, r)).toBe(1);
    expect(yearsForAge(22, capRules({ capTotal: 200, maxContractYears: 2, deadCapPct: 50 }))).toBe(2);
  });
});

describe("re-signing and tags", () => {
  it("re-sign follows his value now, so a player who slipped gets cheaper", () => {
    expect(resignPrice(30, r)).toBe(33);
    expect(resignPrice(8, r)).toBe(9);
    expect(resignPrice(0, r)).toBe(1);
  });
  it("the tag is the top-5 average at his position, never below his re-sign price", () => {
    expect(tagPrice([50, 40, 30, 20, 10, 5], 12, r)).toBe(30);
    expect(tagPrice([50, 40, 30, 20, 10], 45, r)).toBe(45);
  });
});

describe("the cap", () => {
  it("dead money is the league's share of what's left", () => {
    expect(deadMoney(20, 3, r)).toBe(30);
    expect(deadMoney(20, 0, r)).toBe(0);
  });
  it("counts active deals and dead money; expiring deals are free until re-signed", () => {
    expect(capUsed([{ salary: 50, years: 2, status: "active" }, { salary: 30, years: 0, status: "expiring" }], 12)).toEqual({ salaries: 50, dead: 12, used: 62 });
  });
  it("hard cap: refuses a move that ends over, allows one that cuts salary while over", () => {
    expect(capProblem("You", 190, 205, r)).toBe("That puts you $5 over the $200 salary cap. Cut or trade salary first (you have $10 of room).");
    expect(capProblem("Rylee", 190, 205, r, false)).toBe("That puts Rylee $5 over the $200 salary cap.");
    expect(capProblem("You", 230, 220, r)).toBeNull();
    expect(capProblem("You", 150, 200, r)).toBeNull();
  });
});
