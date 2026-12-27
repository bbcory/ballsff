import { describe, expect, it } from "vitest";
import { afterShot, barAt, lookOf } from "./shot-bar";

// (`n` and `full`: all of the gold, as the game counts it; `pw` is half of it.)
const shot = (n: number, full = n) => ({ t: 20, ideal: 38, pw: n / 2, gold: { n, full, mid: 0, con: 0 } });
describe("Park's shot bar", () => {
  it("keeps the gold's middle at one height, whatever its size", () => {
    for (const n of [1, 3, 6]) {
      const { gold } = lookOf(shot(n));
      expect(gold.at + gold.high / 2).toBeCloseTo(0.76, 5);
    }
  });
  it("a better shooter's is bigger, a bothered one's smaller, and what was taken stays to be seen", () => {
    expect(lookOf(shot(6)).gold.high).toBeGreaterThan(lookOf(shot(3)).gold.high * 1.9);
    const l = lookOf(shot(2, 6));
    expect(l.was!.high).toBeCloseTo(lookOf(shot(6)).gold.high, 5);
    expect(l.gold.high).toBeCloseTo(lookOf(shot(2)).gold.high, 5);
    expect(lookOf(shot(6)).was).toBeNull();
  });
  it("shows one step that was taken of a small gold, and the green edge where there is one", () => {
    expect(lookOf(shot(1, 2)).was).not.toBeNull();
    expect(lookOf({ ...shot(3), gw: 5 }).edge!.high).toBeCloseTo(Math.min(1, 0.76 + 5 * 0.036) - (0.76 - 5 * 0.036), 5);
    expect(lookOf(shot(3)).edge).toBeNull();
  });
  it("is never drawn bigger than it counts, and where the rule isn't there it is the bar it was", () => {
    expect(lookOf(shot(0.5)).gold.high).toBeCloseTo(0.5 * 0.036, 5);
    const old = lookOf({ t: 20, ideal: 38, pw: 0.4 });
    expect(old.gold.high).toBeCloseTo(2 * 1.2 * 0.036, 5);
    expect(old.was).toBeNull();
  });
  it("the line runs evenly, five pixels a step on the phone's 150, whatever the shot, and before that the bar stands empty", () => {
    for (const ideal of [24, 38, 46]) {
      const ys = Array.from({ length: ideal + 5 }, (_, k) => barAt(ideal, k) * 150), runs = ys.slice(1).map((y, k) => y - ys[k]!).filter((v, k) => ys[k]! > 0 && ys[k + 1]! < 150);
      expect(Math.min(...runs)).toBeCloseTo(5.4, 5);
      expect(Math.max(...runs)).toBeCloseTo(5.4, 5);
      expect(barAt(ideal, ideal)).toBe(0.76);
    }
    expect(barAt(46, 10)).toBe(0);
    expect(lookOf({ ...shot(5), t: 2, ideal: 46 }).gold.high).toBeCloseTo(5 * 0.036, 5);
  });
  it("one word after a shot, or none", () => {
    expect([0, 0.1, 0.3, 0.5, 1, undefined].map(afterShot)).toEqual(["Open", "Open", null, "Contested", "Contested", null]);
  });
});
