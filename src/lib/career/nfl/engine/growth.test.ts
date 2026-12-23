import { describe, expect, it } from "vitest";
import { bodyBuilds, fadeAge, GAIN, gainOf, growth, GROWTH_GROUPS, playQuality } from "./growth";
import { tables } from "./tables";
import type { FootballPos } from "../../contract";

const T = tables();
const POS = Object.keys(T) as FootballPos[];

describe("football growth numbers", () => {
  it("a better game pays more, an A game pays all of it", () => {
    expect(playQuality(95)).toBe(1);
    expect(playQuality(85)).toBe(1);
    expect(playQuality(70)).toBeGreaterThan(playQuality(55));
    expect(playQuality(70)).toBeLessThan(0.6);
    expect(playQuality(20)).toBeGreaterThan(0);
  });

  it("every share row adds up to 1", () => {
    for (const [g, row] of Object.entries(GROWTH_GROUPS)) expect(Object.values(row).reduce((a, b) => a + b, 0), g).toBeCloseTo(1, 5);
  });

  it("every position has a size for each group and none is zero", () => {
    for (const pos of POS) {
      const row = GAIN[pos]!;
      expect(row, pos).toBeTruthy();
      for (const v of Object.values(row)) expect(v).toBeGreaterThan(0);
      expect(row["phy"]).toBeGreaterThan(0);
      expect(row["men"]).toBeGreaterThan(0);
    }
  });

  it("games stop building the body at the age it starts to go, and only the body", () => {
    for (const pos of POS) {
      const at = fadeAge(pos);
      expect(bodyBuilds(pos, at - 1)).toBe(true);
      expect(bodyBuilds(pos, at)).toBe(false);
      expect(gainOf(pos, "phy", at - 1)).toBeGreaterThan(0);
      expect(gainOf(pos, "phy", at + 2)).toBe(0);
      expect(gainOf(pos, "men", at + 2)).toBeGreaterThan(0);
      expect(growth.age(pos, at - 1).fade).toBe(0);
      expect(growth.age(pos, at).fade).toBeGreaterThan(0);
    }
  });

  it("the body is 6 to 12 points down by 34, backs first and quarterbacks last", () => {
    const lost = (pos: FootballPos) => {
      let s = 0;
      for (let a = 19; a <= 34; a++) s += growth.age(pos, a).fade;
      return s;
    };
    for (const pos of POS) {
      expect(lost(pos), pos).toBeGreaterThanOrEqual(6);
      expect(lost(pos), pos).toBeLessThanOrEqual(12);
    }
    expect(lost("RB")).toBeGreaterThan(lost("WR"));
    expect(lost("WR")).toBeGreaterThan(lost("QB"));
  });

  it("growth slows with age but never stops", () => {
    for (let a = 18; a < 38; a++) {
      expect(growth.age("WR", a + 1).gain).toBeLessThanOrEqual(growth.age("WR", a).gain);
      expect(growth.age("WR", a).gain).toBeGreaterThan(0);
    }
  });
});
