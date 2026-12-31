import { describe, expect, it, vi } from "vitest";
import { beginsAt, lastLeft, leaveAt } from "./town-clock";
import { lookAt } from "./town-day";

describe("the town's day against the phone's clock", () => {
  it("has no jump at midnight, at noon or anywhere else: a minute of the town changes little", () => {
    const all = (h: number) => {
      const l = lookAt(h);
      return [l.n, l.lamps, l.sun, l.glow, ...l.tint];
    };
    for (let h = 0; h < 24; h += 1 / 60) {
      const [a, b] = [all(h), all(h + 1 / 60)];
      a.forEach((v, i) => expect(Math.abs(v - b[i]!), `number ${i} at ${h.toFixed(2)}`).toBeLessThan(0.07));
    }
  });
  it("begins at the phone's own hour on both sides of the new year", () => {
    expect(beginsAt(null, new Date(2026, 11, 31, 23, 59))).toBeCloseTo(23 + 59 / 60);
    expect(beginsAt(null, new Date(2027, 0, 1, 0, 0))).toBe(0);
    expect(lookAt(beginsAt(null, new Date(2027, 0, 1, 0, 0))).n).toBe(1);
  });
  it("keeps the hour of somebody who left a moment before midnight", () => {
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
    leaveAt(23.9999);
    expect(lastLeft()?.hour).toBe(0);
    vi.unstubAllGlobals();
  });
});
