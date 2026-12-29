import { describe, expect, it } from "vitest";
import { lookOf, MOODS, painted, says } from "./mood";

describe("a face that moves", () => {
  it("calm is his own face: every number is what it is with nobody talking", () => {
    const p = painted(lookOf("calm"));
    expect([...p.mouth, ...p.lips, ...p.lines, ...p.more, ...p.wet].every((v) => v === 0)).toBe(true);
    expect(p.eyes).toEqual([1, 1]);
  });
  it("every mood is another face", () => {
    expect(new Set(MOODS.map((m) => JSON.stringify(painted(lookOf(m))))).size).toBe(MOODS.length);
  });
  it("eyes shut and tears only when a scene asks for them", () => {
    expect(painted({ ...lookOf("laugh"), shut: 1, tears: 1 }).wet).toEqual([1, 1]);
    for (const m of MOODS) expect(painted(lookOf(m)).wet).toEqual([0, 0]);
  });
  it("half a mood is half of it", () => {
    expect(lookOf("sad", 0.5).inner).toBeCloseTo(lookOf("sad").inner / 2, 6);
  });
  it("talks: opens and shuts, never wider than a laugh, and keeps the mood's corners", () => {
    const o = Array.from({ length: 300 }, (_, i) => says(i / 60, 0.3));
    expect(Math.max(...o.map((v) => v.open))).toBeGreaterThan(0.45);
    expect(Math.max(...o.map((v) => v.open))).toBeLessThan(0.9);
    expect(o.filter((v) => v.open < 0.12).length).toBeGreaterThan(20);
    expect(painted(lookOf("sad"), 1, o[20]).lips[1]).toBeLessThan(-0.7);
  });
});
