import { describe, expect, it } from "vitest";
import { HOOPS_ATTRS } from "../../contract";
import { FEEL } from "./attrs";
import { GROWTH, GROWTH_GROUPS, PHYSICAL, ageCurve } from "./growth";

describe("basketball growth table", () => {
  it("every group's shares add up to 1 and name real ratings", () => {
    const known = new Set<string>([...HOOPS_ATTRS, FEEL]);
    for (const [g, row] of Object.entries(GROWTH_GROUPS)) {
      expect(Object.values(row).reduce((a, b) => a + b, 0), g).toBeCloseTo(1, 6);
      for (const k of Object.keys(row)) expect(known.has(k), `${g}.${k}`).toBe(true);
    }
    for (const k of PHYSICAL) expect(known.has(k), k).toBe(true);
    expect(GROWTH.physical).toBe(PHYSICAL);
  });

  it("shooting, handle, passing and feel never fade", () => {
    for (const k of ["mid", "tp", "ft", "hnd", "pac", "vsn", "pst", "str", FEEL]) expect(PHYSICAL).not.toContain(k);
  });

  it("he grows fastest young and nothing fades through 30", () => {
    for (const pos of ["PG", "SG", "SF", "PF", "C"] as const) {
      let last = Infinity;
      for (let age = 15; age <= 40; age++) {
        const { gain, fade } = ageCurve(pos, age);
        expect(gain).toBeLessThanOrEqual(last);
        expect(gain).toBeGreaterThan(0);
        last = gain;
        if (age <= 30) expect(fade).toBe(0);
        else expect(fade).toBeGreaterThan(0);
      }
    }
  });

  it("the legs are 6 to 12 down by 34 and a lot more by 37", () => {
    const lost = (to: number) => Array.from({ length: to - 17 }, (_, i) => ageCurve("SG", 17 + i).fade).reduce((a, b) => a + b, 0);
    expect(lost(34)).toBeGreaterThanOrEqual(6);
    expect(lost(34)).toBeLessThanOrEqual(12);
    expect(lost(37)).toBeGreaterThanOrEqual(18);
  });
});
