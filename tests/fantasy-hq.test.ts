import { describe, expect, it } from "vitest";
import { faabRange, letter, matchupFactor, matchupScore, tiers } from "../src/lib/fantasy-hq";

describe("fantasy HQ math", () => {
  it("letter grades", () => {
    expect(letter(95)).toBe("A+");
    expect(letter(50)).toBe("C");
    expect(letter(5)).toBe("F");
  });
  it("easy matchups boost, hard ones cut", () => {
    expect(matchupScore(1)).toBe(100);
    expect(matchupScore(10)).toBe(0);
    expect(matchupFactor(1)).toBeGreaterThan(1.1);
    expect(matchupFactor(10)).toBeLessThan(0.9);
    expect(matchupFactor(null)).toBe(1);
  });
  it("FAAB range stays within budget and is 0 for no gain", () => {
    expect(faabRange(0, 100, 8)).toEqual({ low: 0, high: 0 });
    const r = faabRange(8, 100, 10);
    expect(r.high).toBeLessThanOrEqual(100);
    expect(r.high).toBeGreaterThan(r.low);
  });
  it("tiers split on big value drops", () => {
    const a = (id: string, value: number) => ({ id, value } as never);
    expect(tiers([a("1", 1000), a("2", 960), a("3", 600)]).map((t) => t.length)).toEqual([2, 1]);
  });
});
