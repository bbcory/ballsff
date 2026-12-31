import { describe, expect, it } from "vitest";

import { handFg, handOnside, handRange, handWindow, KICK_HAND, kickoff, pullOf, punt, rangeWord, resultOf, RING, strike } from "./kick-hand";

/** A thumb that wanders: the same seeded run every time. */
function thumb(wide: number, timing: number, long: number, far = 0.95) {
  let s = 7;
  const roll = () => ((s = (s * 48271) % 2147483647), s / 2147483647);
  const bell = () => Math.sqrt(-2 * Math.log(roll())) * Math.cos(2 * Math.PI * roll());
  return () =>
    strike({ x: bell() * wide, y: Math.min(1, far + bell() * long), late: bell() * timing });
}
/** Made of 20,000 from `dist`. */
function rate(t: () => ReturnType<typeof strike>, dist: number): number {
  let n = 0;
  for (let i = 0; i < 20000; i++) if (handFg(dist, 80, 80, t()).good) n++;
  return (n / 20000) * 100;
}
/** How NFL field goal tries fall by distance, roughly: a quarter each from the 20s, 30s, 40s, and 50 and up. */
const mixed = (t: () => ReturnType<typeof strike>) =>
  [25, 35, 45, 53].reduce((a, d) => a + rate(t, d), 0) / 4;
const ORDINARY = [0.11, 0.055, 0.05] as const,
  GOOD = [0.085, 0.035, 0.03] as const;

describe("kicking by hand", () => {
  it("is on", () => expect(KICK_HAND.on).toBe(true));
  it("goes opposite to the pull, and a mistimed one is shorter and drifts", () => {
    expect(strike({ x: 0, y: 1, late: 0 })).toEqual({ power: 1, aim: 0 });
    expect(strike({ x: -0.2, y: 1, late: 0 }).aim).toBeGreaterThan(0);
    const late = strike({ x: 0, y: 1, late: 0.2 });
    expect(late.power).toBeCloseTo(0.88);
    expect(late.aim).toBeCloseTo(0.3);
    expect(strike({ x: 0, y: 1, late: -0.2 }).aim).toBeCloseTo(-0.3);
  });
  it("an ordinary thumb is about the computer's kicker (from 48 it makes 68), extra points about the league's 95.9", () => {
    const at = (d: number) => rate(thumb(...ORDINARY), d);
    expect(mixed(thumb(...ORDINARY))).toBeGreaterThan(78);
    expect(mixed(thumb(...ORDINARY))).toBeLessThan(86);
    expect(Math.abs(at(48) - 68)).toBeLessThan(5);
    expect(Math.abs(at(33) - 96)).toBeLessThan(3);
  });
  it("a very good one is better all the way out, and never sure from far", () => {
    const at = (d: number) => rate(thumb(...GOOD), d);
    expect(Math.abs(at(38) - 97)).toBeLessThan(2.5);
    expect(Math.abs(at(48) - 85)).toBeLessThan(5);
    expect(at(55)).toBeGreaterThan(55);
    expect(at(55)).toBeLessThan(75);
    expect(at(33)).toBeGreaterThan(98);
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
    expect(kickoff("deep", 80, { power: 0.89, aim: 0 })).toMatchObject({
      end: "touchback",
      theirs: 20,
    });
    expect(kickoff("deep", 80, { power: 0.6, aim: 0 }).end).toBe("return");
    expect(kickoff("deep", 80, { power: 0.1, aim: 0 })).toMatchObject({ end: "short", theirs: 40 });
    expect(kickoff("deep", 80, { power: 1, aim: 0.9 })).toMatchObject({ end: "short", theirs: 40 });
    expect(kickoff("squib", 80, { power: 0.8, aim: 0 }).end).toBe("return");
  });
  it("kickoffs by hand are no secret weapon: with the kicker they start about the 31", () => {
    const start = (way: "deep" | "squib", who: readonly [number, number, number], y: number) => {
      const t = thumb(...who, y);
      let sum = 0;
      for (let i = 0; i < 20000; i++) sum += kickoff(way, 80, t()).theirs;
      return sum / 20000;
    };
    const best = (who: readonly [number, number, number]) => Math.min(...Array.from({ length: 18 }, (_, i) => start("deep", who, 0.66 + i * 0.02)));
    expect(best(ORDINARY)).toBeGreaterThan(28.5);
    expect(best(ORDINARY)).toBeLessThan(31);
    expect(best(GOOD)).toBeGreaterThan(27);
    // (All the way is safe and no gain, a squib neither.)
    for (const who of [ORDINARY, GOOD]) expect(start("deep", who, 0.97)).toBeGreaterThan(33), expect(start("squib", who, 0.95)).toBeGreaterThan(29.5);
    const got = (who: readonly [number, number, number]) => { const t = thumb(...who, 0.517); let n = 0; for (let i = 0; i < 20000; i++) if (handOnside(t())) n++; return n / 200; };
    expect(got(ORDINARY)).toBeGreaterThan(5);
    expect(got(ORDINARY)).toBeLessThan(14);
    expect(got(GOOD)).toBeLessThan(26);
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
  it("a perfect field goal is good as far as his leg goes, which grows with it, and says so before", () => {
    for (const [r, far] of [[70, 52], [80, 57], [90, 62]] as const) {
      expect(handRange(r)).toBe(far);
      for (let d = 18; d <= far; d++) expect(handFg(d, r, r, strike({ x: 0, y: 1, late: 0 })).good, `${r} from ${d}`).toBe(true);
      expect(handFg(far + 1, r, r, strike({ x: 0, y: 1, late: 0 })).why).toBe("short");
      expect([rangeWord(30, r), rangeWord(far, r), rangeWord(far + 1, r)]).toEqual([undefined, "Long, but he can get there", "Too far for his leg"]);
    }
  });
  it("the farther, the less room, a yard at a time: a slope and no edge", () => {
    for (const r of [70, 80, 90]) for (let d = 19; d <= 62; d++) {
      const [was, now] = [handWindow(d - 1, r), handWindow(d, r)];
      expect(now).toBeLessThanOrEqual(was);
      expect(now).toBeGreaterThan(was * 0.9);
    }
    // (One pull a hair to the side, one a hair late: good from near, not from far.)
    for (const p of [{ x: 0.1, y: 1, late: 0 }, { x: 0, y: 1, late: 0.09 }]) expect([33, 55].map((d) => handFg(d, 80, 80, strike(p)).good)).toEqual([true, false]);
  });
  it("the thumb: full pull and a release on the ring are clean", () => {
    expect(pullOf(0, 130, 130, RING.time)).toEqual({ x: 0, y: 1, late: 0 });
    expect(pullOf(-65, 300, 130, RING.time + 0.2)).toMatchObject({ x: -0.5, y: 1 });
    expect(pullOf(0, -20, 130, 0).y).toBe(0);
  });
});
