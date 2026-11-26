import { describe, expect, it } from "vitest";

import { pickValue } from "./dynasty";
import { pickLike, taxiGrade, taxiLetter, taxiUpside, TAXI_WEIGHTS } from "./taxi-grade";

const base = { position: "WR", age: 22, yearsExp: 0, value: 2500, proj: 60, startBar: 180, taxiMaxYears: 2 };

describe("taxi grade", () => {
  it("weights add to 1 and the score stays 0–100", () => {
    expect(TAXI_WEIGHTS.upside + TAXI_WEIGHTS.runway + TAXI_WEIGHTS.free).toBeCloseTo(1);
    for (const value of [null, 0, 50, 900, 3000, 9000]) for (const yearsExp of [0, 1, 2, 5]) for (const proj of [0, 100, 400]) {
      const g = taxiGrade({ ...base, value, yearsExp, proj });
      expect(g.score).toBeGreaterThanOrEqual(0);
      expect(g.score).toBeLessThanOrEqual(100);
    }
  });

  it("upside follows the rookie-pick scale", () => {
    expect(taxiUpside(pickValue(1, 0.5, 0))).toBe(100);
    expect(taxiUpside(pickValue(2, 0.5, 0))).toBeGreaterThan(70);
    expect(taxiUpside(pickValue(4, 0.5, 0))).toBeLessThan(50);
    expect(taxiUpside(pickValue(2, 0.5, 0))).toBeGreaterThan(taxiUpside(pickValue(3, 0.5, 0)));
    expect(taxiUpside(0)).toBe(0);
    expect(pickLike(pickValue(2, 0.5, 0))).toBe("a 2nd-round rookie pick");
    expect(pickLike(pickValue(1, 0.05, 0))).toBe("an early 1st-round rookie pick");
    expect(pickLike(40)).toBe("less than a 5th-round rookie pick");
    expect(pickLike(null)).toBeNull();
  });

  it("it is not dynasty value: the same player grades lower as a stash once he would start for you", () => {
    const stash = taxiGrade({ ...base, value: 5000, proj: 50 });
    const starter = taxiGrade({ ...base, value: 5000, proj: 200 });
    expect(stash.verdict).toBe("stash");
    expect(starter.verdict).toBe("promote");
    expect(starter.free).toBe(0);
    expect(starter.score).toBeLessThan(stash.score);
    expect(starter.upside).toBe(stash.upside);
  });

  it("more taxi time left, a slower-developing position and a younger player all grade higher", () => {
    expect(taxiGrade({ ...base, yearsExp: 0 }).runway).toBeGreaterThan(taxiGrade({ ...base, yearsExp: 2 }).runway);
    expect(taxiGrade({ ...base, position: "TE" }).runway).toBeGreaterThan(taxiGrade({ ...base, position: "RB" }).runway);
    expect(taxiGrade({ ...base, age: 21 }).runway).toBeGreaterThan(taxiGrade({ ...base, age: 25 }).runway);
    expect(taxiGrade({ ...base, yearsExp: 0 }).seasonsLeft).toBe(2);
    expect(taxiGrade({ ...base, yearsExp: 2 }).seasonsLeft).toBe(0);
  });

  it("verdicts: clock running out, cut candidates, top stash", () => {
    expect(taxiGrade({ ...base, yearsExp: 2, value: 3000 }).verdict).toBe("clock");
    expect(taxiGrade({ ...base, yearsExp: 2, value: 300 }).verdict).toBe("cut");
    expect(taxiGrade({ ...base, yearsExp: 0, value: 100 }).verdict).toBe("cut");
    expect(taxiGrade({ ...base, value: 4500 }).note).toBe("Top stash. Let him develop.");
  });

  it("missing numbers don't break it", () => {
    const g = taxiGrade({ position: "K", age: null, yearsExp: null, value: null, proj: null, startBar: null, taxiMaxYears: 1 });
    expect(Number.isFinite(g.score)).toBe(true);
    expect(g.pickLike).toBeNull();
    expect(g.verdict).toBe("cut");
  });

  it("letters", () => {
    expect(taxiLetter(95)).toBe("A+");
    expect(taxiLetter(70)).toBe("B");
    expect(taxiLetter(50)).toBe("C");
    expect(taxiLetter(10)).toBe("F");
  });
});
