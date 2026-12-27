import { describe, expect, it } from "vitest";
import { Arm, atHand, broughtIn, from, type Hands, IN, letGo, type Man3, short, shortOf, sideOf, type V3 } from "./in-the-air";

const H = 2;
/** Standing at 0, facing away from the camera (up the field is minus z). */
const man = (): Man3 => ({ shoulders: [[-0.2, 1.64, 0], [0.2, 1.64, 0]], v: [0, 0, 0], ahead: [0, -1], H });
const with1 = (one: 0 | 1 | null): Hands => ({ at: [0, 0, 0], k: [1, 1], one, left: 0 });

describe("hands that go to the ball", () => {
  it("knows his right from his left, whichever way he faces", () => {
    expect(from(man(), [0.5, 1.64, 0]).right).toBeCloseTo(0.25);
    expect(from({ ...man(), ahead: [0, 1] }, [0.5, 1.64, 0]).right).toBeCloseTo(-0.25);
    expect(from(man(), [0, 1.64, -1]).ahead).toBeCloseTo(0.5);
  });
  it("takes one over his head with both, one far to a side or behind him with the hand on that side", () => {
    expect(sideOf(man(), [0, 2.3, -0.2], null)).toBeNull();
    expect(sideOf(man(), [0.85, 1.9, -0.1], null)).toBe(1);
    expect(sideOf(man(), [-0.85, 1.9, -0.1], null)).toBe(0);
    expect(sideOf(man(), [0.2, 1.9, 0.35], null)).toBe(1);
    expect(short(man(), 1, [0.2, 1.64, 0.7])).toBeGreaterThan(0);
    expect(short(man(), 1, [0.2, 1.64, -0.7])).toBeLessThan(0);
  });
  it("keeps the hand he has begun with while the ball wanders", () => {
    expect(sideOf(man(), [0.5, 1.9, -0.1], with1(1))).toBe(1);
    expect(sideOf(man(), [0.5, 1.9, -0.1], null)).toBeNull();
    expect(sideOf(man(), [0.2, 1.9, -0.1], with1(1))).toBeNull();
  });
  it("has a ball that snaps in from past his fingertips where his hands really get to", () => {
    for (const p of [[0, 2.9, -0.3], [0.9, 2.3, -0.3], [0.5, 2.2, 0.6]] as const) for (const one of [null, 1] as const) {
      const h = atHand(man(), p, one);
      for (const s of one === null ? ([0, 1] as const) : [one]) expect(short(man(), s, h)).toBeLessThan(0.03);
    }
    // (One he has already is left where it is.)
    expect(atHand(man(), [0, 2.2, -0.2], null)).toEqual([0, 2.2, -0.2]);
  });
  it("keeps the hands clear of a ball that is taken right in front of him: it must not read as off his own hands", () => {
    const m = man(), mid: V3 = [(m.shoulders[0][0] + m.shoulders[1][0]) / 2, (m.shoulders[0][1] + m.shoulders[1][1]) / 2, (m.shoulders[0][2] + m.shoulders[1][2]) / 2];
    for (const d of [0.25, 0.4, 0.6, 1.2]) {
      const p: V3 = [mid[0], mid[1] + d * m.H * 0.3, mid[2] + d * m.H * 0.95], h = shortOf(m, p, null);
      expect(Math.hypot(h[0] - p[0], h[1] - p[1], h[2] - p[2]), `${d}`).toBeGreaterThan(0.2 * m.H);
    }
  });
  it("falls visibly short of one that won't be his", () => {
    for (const p of [[0, 2.75, -0.2], [1.1, 1.9, 0]] as const) {
      const one = sideOf(man(), p, null), h = shortOf(man(), p, one);
      expect(Math.hypot(h[0] - p[0], h[1] - p[1], h[2] - p[2]) / H).toBeGreaterThan(0.12);
    }
  });
  it("holds it up there for a moment, then brings it in to his chest without a jump", () => {
    const met = [0, 2.4, -0.2] as const, chest = [0.1, 1.4, -0.3] as const;
    expect(broughtIn(met, chest, 0.12, true)[1]).toBeCloseTo(2.4);
    broughtIn(met, chest, IN, true).forEach((x, i) => expect(x).toBeCloseTo(chest[i]!));
    for (let t = 0, was = 2.4; t < IN; t += 1 / 60) {
      const y = broughtIn(met, chest, t, true)[1];
      expect(Math.abs(y - was)).toBeLessThan(0.09);
      was = y;
    }
    expect([letGo(0), letGo(0.3)]).toEqual([1, 0]);
  });
});
describe("an arm", () => {
  it("never whips to a ball, and gets there", () => {
    const a = new Arm();
    let was: V3 = [0, 0, 0];
    for (let i = 0; i < 40; i++) {
      const now = a.step(i < 15 ? [0.5, 0.2, 0] : [-0.5, 0.4, -0.2], 1, 1 / 60)!;
      if (i) expect(Math.hypot(now[0] - was[0], now[1] - was[1], now[2] - was[2])).toBeLessThan(0.22);
      was = [...now] as unknown as V3;
    }
    expect(was[0]).toBeCloseTo(-0.5, 1);
  });
});
