import { describe, expect, it } from "vitest";
import { chalkAt, DELIVERY, DROP, heard, porterAt } from "./life";
import { free } from "./walk-map";

describe("the street's small stories", () => {
  it("he comes, sets them down once, and goes; he never jumps and never walks through anything", () => {
    let was = porterAt(0), sets = 0, seen = 0;
    for (let t = 0; t < DELIVERY.every * 2; t += 1 / 30) {
      const p = porterAt(t);
      if (p) {
        seen++;
        if (was) {
          expect(Math.hypot(p.x - was.x, p.z - was.z)).toBeLessThan(0.2);
          expect(Math.abs(Math.atan2(Math.sin(p.turn - was.turn), Math.cos(p.turn - was.turn)))).toBeLessThan(0.75);
          if (p.set && !was.set) sets++, expect(Math.hypot(p.x - DROP.x, p.z - DROP.z)).toBeLessThan(3.2);
        }
        expect(p.on && p.set).toBe(false);
        if (p.z > -66) expect(free(p.x, p.z)).toBe(true);
      }
      was = p;
    }
    expect(sets).toBe(2);
    // (More than half the time nobody comes.)
    expect(seen / (DELIVERY.every * 2 * 30)).toBeLessThan(0.7);
  });
  it("the picture grows, stays, and goes", () => {
    const all = Array.from({ length: 1200 }, (_, k) => chalkAt(k / 10));
    expect(all.some((c) => c.drawn < 0.05)).toBe(true);
    expect(all.some((c) => c.drawn === 1 && c.strong === 1)).toBe(true);
    expect(all.some((c) => c.strong < 0.05)).toBe(true);
  });
  it("every crate is heard once, nothing of the day by night", () => {
    const day: string[] = [], night: string[] = [];
    for (let k = 0; k < DELIVERY.every * 60; k++) {
      for (const h of heard(k / 60, (k + 1) / 60, false)) day.push(h.what);
      for (const h of heard(k / 60, (k + 1) / 60, true)) night.push(h.what);
    }
    expect(day.filter((x) => x === "box")).toHaveLength(3);
    for (const x of ["truck", "chalk", "dog", "busker"]) expect(day).toContain(x);
    expect([...new Set(night)].sort()).toEqual(["busker", "steam"]);
  });
});
