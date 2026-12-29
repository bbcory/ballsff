import { describe, expect, it } from "vitest";
import { awayAt, benchLook, gazeAt, GRIN, JAW, NOD, SHOUT, turnTo, WINCE } from "./scene-faces";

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

describe("his head", () => {
  it("leaves one of theirs for about a second, not when far ahead", () => {
    expect(awayAt(5.6, night)).toBeGreaterThan(0.9);
    expect(awayAt(5, night)).toBe(0);
    expect(awayAt(6.6, night)).toBe(0);
    expect(awayAt(2.6, night)).toBe(0);
    expect(awayAt(5.6, { ...night, lead: 20 })).toBe(0);
  });
  it("turns only as far as a neck", () => {
    expect(turnTo(0, 0, 0.5)).toBeCloseTo(0.5);
    expect(turnTo(0, 0, 3)).toBeCloseTo(1.3);
    expect(turnTo(1, 0, -0.5)).toBeCloseTo(-1.5);
  });
  it("turns the eyes to the ball", () => {
    expect(gazeAt(0, 0, 5)).toBe(0);
    expect(gazeAt(0, 5, 0)).toBe(1);
    expect(gazeAt(0, -5, 0)).toBe(-1);
  });
});
