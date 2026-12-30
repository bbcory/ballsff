import { describe, expect, it } from "vitest";

import { fgGood } from "./kick";
import { KICK_HAND, kickoff, pullOf, punt, resultOf, RING, strike } from "./kick-hand";

/** A thumb that wanders: the same seeded run every time. */
function thumb(wide: number, timing: number, long: number) {
  let s = 7;
  const roll = () => ((s = (s * 48271) % 2147483647), s / 2147483647);
  const bell = () => Math.sqrt(-2 * Math.log(roll())) * Math.cos(2 * Math.PI * roll());
  return () =>
    strike({ x: bell() * wide, y: Math.min(1, 0.95 + bell() * long), late: bell() * timing });
}
/** Made of 20,000 from `dist`. */
function rate(t: () => ReturnType<typeof strike>, dist: number): number {
  let n = 0;
  for (let i = 0; i < 20000; i++) if (fgGood(dist, 80, 80, t()).good) n++;
  return (n / 20000) * 100;
}
/** How NFL field goal tries fall by distance, roughly: a quarter each from the 20s, 30s, 40s, and 50 and up. */
const mixed = (t: () => ReturnType<typeof strike>) =>
  [25, 35, 45, 53].reduce((a, d) => a + rate(t, d), 0) / 4;
const ORDINARY = [0.11, 0.055, 0.05] as const,
  GOOD = [0.085, 0.035, 0.03] as const;

describe("kicking by hand", () => {
  it("is off", () => expect(KICK_HAND.on).toBe(false));
  it("goes opposite to the pull, and a mistimed one is shorter and drifts", () => {
    expect(strike({ x: 0, y: 1, late: 0 })).toEqual({ power: 1, aim: 0 });
    expect(strike({ x: -0.2, y: 1, late: 0 }).aim).toBeGreaterThan(0);
    const late = strike({ x: 0, y: 1, late: 0.2 });
    expect(late.power).toBeCloseTo(0.88);
    expect(late.aim).toBeCloseTo(0.3);
    expect(strike({ x: 0, y: 1, late: -0.2 }).aim).toBeCloseTo(-0.3);
  });
  it("an ordinary thumb is near the NFL (2025: 85.6, 50+ 70.9, extra points 95.9)", () => {
    expect(mixed(thumb(...ORDINARY))).toBeGreaterThan(82);
    expect(mixed(thumb(...ORDINARY))).toBeLessThan(89);
    expect(rate(thumb(...ORDINARY), 53)).toBeGreaterThan(64);
    expect(rate(thumb(...ORDINARY), 53)).toBeLessThan(75);
    expect(rate(thumb(...ORDINARY), 33)).toBeGreaterThan(93);
    expect(rate(thumb(...ORDINARY), 33)).toBeLessThan(98);
  });
  it("a very good thumb is better, and still not sure from 53", () => {
    expect(mixed(thumb(...GOOD))).toBeGreaterThan(90);
    expect(rate(thumb(...GOOD), 53)).toBeGreaterThan(75);
    expect(rate(thumb(...GOOD), 53)).toBeLessThan(90);
    expect(rate(thumb(...GOOD), 33)).toBeGreaterThan(98);
  });
  it("punts: far nets about 41, high comes back less, a pin stops short or is a touchback", () => {
    const k = { power: 0.95, aim: 0 };
    const far = punt("far", 80, 70, k),
      high = punt("high", 80, 70, k);
    expect(far.net).toBeGreaterThanOrEqual(39);
    expect(far.net).toBeLessThanOrEqual(43);
    expect(high.back).toBeLessThan(far.back);
    expect(high.hang).toBeGreaterThan(far.hang);
    expect(punt("pin", 80, 45, { power: 0.74, aim: 0 })).toMatchObject({
      touchback: false,
      theirs: 8,
    });
    expect(punt("pin", 80, 45, { power: 1, aim: 0 })).toMatchObject({
      touchback: true,
      theirs: 20,
    });
  });
  it("kickoffs: the touchback spots of the 2026 rulebook", () => {
    expect(kickoff("deep", 80, { power: 1, aim: 0 })).toMatchObject({
      end: "touchback",
      theirs: 35,
    });
    expect(kickoff("deep", 80, { power: 0.88, aim: 0 })).toMatchObject({
      end: "touchback",
      theirs: 20,
    });
    expect(kickoff("deep", 80, { power: 0.6, aim: 0 }).end).toBe("return");
    expect(kickoff("deep", 80, { power: 0.1, aim: 0 })).toMatchObject({ end: "short", theirs: 40 });
    expect(kickoff("deep", 80, { power: 1, aim: 0.9 })).toMatchObject({ end: "short", theirs: 40 });
    expect(kickoff("squib", 80, { power: 0.8, aim: 0 }).end).toBe("return");
  });
  it("one result for every kind of kick", () => {
    const ask = { kind: "fg" as const, dist: 47, toGoal: 70, kpw: 80, kac: 80 },
      k = { power: 1, aim: 0 };
    expect(resultOf(ask, k)).toMatchObject({ good: true, line: "IT'S GOOD" });
    expect(resultOf({ ...ask, kind: "xp" }, { power: 1, aim: 0.5 })).toMatchObject({
      good: false,
      line: "WIDE RIGHT",
    });
    expect(resultOf({ ...ask, kind: "punt" }, k, "far").theirs).toBeGreaterThan(20);
    expect(resultOf({ ...ask, kind: "kickoff" }, k, "deep")).toMatchObject({
      theirs: 35,
      line: "TOUCHBACK",
    });
    expect(resultOf({ ...ask, kind: "kickoff" }, { power: 0.1, aim: 0 }, "deep").why).toBe("short");
    expect(resultOf({ ...ask, kind: "onside" }, k)).toMatchObject({ good: false, why: "lost" });
  });
  it("the thumb: full pull and a release on the ring are clean", () => {
    expect(pullOf(0, 130, 130, RING.time)).toEqual({ x: 0, y: 1, late: 0 });
    expect(pullOf(-65, 300, 130, RING.time + 0.2)).toMatchObject({ x: -0.5, y: 1 });
    expect(pullOf(0, -20, 130, 0).y).toBe(0);
  });
});
