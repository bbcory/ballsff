import { describe, expect, it } from "vitest";
import { PULL } from "@/lib/rebuild/play/air";
import { atHand, broughtIn, type Flying, from, handsTo, IN, later, letGo, type Man3, REACH, short } from "./in-the-air";

const H = 2;
/** Standing at 0, facing away from the camera (up the field is minus z), feet `up` yards off the grass. */
const man = (up = 0, v: Man3["v"] = [0, 0, 0]): Man3 => ({ shoulders: [[-0.2, 1.64 + up, 0], [0.2, 1.64 + up, 0]], v, ahead: [0, -1], H });
const still = (x: number, y: number, z: number): Flying => ({ at: [x, y, z], v: [0, 0, 0], falls: false });

describe("hands that go to the ball", () => {
  it("knows his right from his left, whichever way he faces", () => {
    expect(from(man(), [0.5, 1.64, 0]).right).toBeCloseTo(0.25);
    expect(from({ ...man(), ahead: [0, 1] }, [0.5, 1.64, 0]).right).toBeCloseTo(-0.25);
    expect(from(man(), [0, 1.64, -1]).ahead).toBeCloseTo(0.5);
  });
  it("takes one over his head with both, one far to a side with the hand on that side", () => {
    const over = handsTo(man(), still(0, 2.3, -0.2), null)!;
    expect([over.one, over.k[0], over.k[1]]).toEqual([null, 1, 1]);
    const side = handsTo(man(), still(0.85, 1.9, -0.1), null)!;
    expect([side.one, side.k[0], side.k[1]]).toEqual([1, 0, 1]);
    expect(handsTo(man(), still(-0.85, 1.9, -0.1), null)!.one).toBe(0);
  });
  it("goes behind him with one hand, and not as far", () => {
    expect(handsTo(man(), still(0.2, 1.9, 0.35), null)!.one).toBe(1);
    expect(short(man(), 1, [0.2, 1.64, 0.7])).toBeGreaterThan(0);
    expect(short(man(), 1, [0.2, 1.64, -0.7])).toBeLessThan(0);
  });
  it("keeps the hand he has begun with while the ball wanders", () => {
    let h = handsTo(man(), still(0.7, 1.9, -0.1), null)!;
    expect(h.one).toBe(1);
    h = handsTo(man(), still(0.5, 1.9, -0.1), h)!;
    expect(h.one).toBe(1);
    expect(handsTo(man(), still(0.2, 1.9, -0.1), h)!.one).toBeNull();
  });
  it("starts before the ball is there and never jumps to it", () => {
    let was = null as ReturnType<typeof handsTo>, k = 0, most = 0;
    const ball: Flying = { at: [0, 2.6, -14], v: [0, 3.5, 18], falls: true };
    for (let t = 0; t < 0.76; t += 1 / 60) {
      const p = later(ball, t);
      was = handsTo(man(), { at: p, v: [0, 3.5 - PULL * t, 18], falls: true }, was);
      const now = was?.k[0] ?? 0;
      most = Math.max(most, now - k);
      k = now;
    }
    expect(k).toBe(1);
    expect(most).toBeLessThan(0.16);
  });
  it("has a ball that snaps in from past his fingertips where his hands really get to", () => {
    for (const p of [[0, 2.9, -0.3], [0.9, 2.3, -0.3], [0.5, 2.2, 0.6]] as const) for (const one of [null, 1] as const) {
      const h = atHand(man(), p, one);
      for (const s of one === null ? ([0, 1] as const) : [one]) expect(short(man(), s, h)).toBeLessThan(0.03);
      expect(Math.hypot(h[0] - p[0], h[1] - p[1], h[2] - p[2])).toBeLessThan(0.75);
    }
    // (One he has already is left where it is.)
    expect(atHand(man(), [0, 2.2, -0.2], null)).toEqual([0, 2.2, -0.2]);
  });
  it("leaves a ball alone that he can't get to, and tries for one that is nearly his", () => {
    expect(handsTo(man(), still(0, 4, 0), null)).toBeNull();
    const nearly = handsTo(man(), still(0, 1.64 + REACH * H + 0.2, -0.05), null)!;
    expect(nearly.k[0]).toBeGreaterThan(0.8);
    // (The same ball, half a yard off the grass.)
    expect(handsTo(man(0.5), still(0, 1.64 + REACH * H + 0.2, -0.05), null)!.left).toBe(0);
  });
  it("brings it in from where it met his hands to his chest without a jump", () => {
    const met = [0, 2.4, -0.2] as const, chest = [0.1, 1.4, -0.3] as const;
    expect(broughtIn(met, [0, 0, 18], chest, 0)[1]).toBeCloseTo(2.4);
    broughtIn(met, [0, 0, 18], chest, IN).forEach((x, i) => expect(x).toBeCloseTo(chest[i]!));
    for (let t = 0, was = 2.4; t < IN; t += 1 / 60) {
      const y = broughtIn(met, [0, 0, 18], chest, t)[1];
      expect(Math.abs(y - was)).toBeLessThan(0.12);
      was = y;
    }
    expect([letGo(0), letGo(0.3)]).toEqual([1, 0]);
  });
});
