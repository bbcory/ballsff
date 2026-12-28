import { describe, expect, it } from "vitest";
import { benchLook, gazeAt, GRIN, huddleLook, JAW, lineLook, NOD, SHOUT, WINCE } from "./scene-faces";

const night = { baskets: [{ at: 2, ours: true }, { at: 5, ours: false }], cheers: [8], lead: 0, up: 10 };

describe("faces on the bench", () => {
  it("shouts at ours, winces at theirs, grins at a good moment, sets his jaw when called", () => {
    expect(benchLook(2.5, night)).toBe(SHOUT);
    expect(benchLook(5.5, night)).toBe(WINCE);
    expect(benchLook(8.5, night)).toBe(GRIN);
    expect(benchLook(11, night)).toBe(JAW);
  });
  it("is never against the score", () => {
    expect(benchLook(2.5, { ...night, lead: -20 })).toBe(NOD);
    expect(benchLook(8.5, { ...night, lead: -20 })).toBe(NOD);
    expect(benchLook(5.5, { ...night, lead: 20 })).not.toBe(WINCE);
  });
  it("is quiet between", () => {
    expect(benchLook(1, night)).toEqual({ frown: 0.15 });
    expect(benchLook(11, { ...night, up: null })).toEqual({ frown: 0.15 });
  });
});

describe("faces at the walk-in", () => {
  it("are not all the same at once", () => {
    expect(new Set([0, 1, 2, 3].map((k) => JSON.stringify(lineLook(k, 1, 1.7).f))).size).toBeGreaterThan(2);
    expect(new Set([0, 1, 2, 3, 4].map((k) => JSON.stringify(huddleLook(k, true, 0.2, 1.35, false)))).size).toBeGreaterThan(2);
  });
  it("are quieter on the road team", () => {
    for (let k = 0; k < 5; k++) expect(huddleLook(k, false, 1.2, 1.35, false).open ?? 0).toBe(0);
  });
  it("turn the eyes to the ball", () => {
    expect(gazeAt(0, 0, 5)).toBe(0);
    expect(gazeAt(0, 5, 0)).toBe(1);
    expect(gazeAt(0, -5, 0)).toBe(-1);
  });
});
