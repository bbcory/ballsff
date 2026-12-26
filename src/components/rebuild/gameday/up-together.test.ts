import { describe, expect, it } from "vitest";
import { from, type Man3, REACH, type V3 } from "./in-the-air";
import { beside, follow, type Rival, strokeOf, STROKE } from "./up-together";

const H = 3;
/** Faces up the field (into the picture): his right is x. */
const man = (x: number, y = 0): Man3 => ({ shoulders: [[x - 0.4, 2.4 + y, 0], [x + 0.4, 2.4 + y, 0]], v: [0, 0, 0], ahead: [0, -1], H });
const rival = (x: number, y = 0): Rival => ({ shoulders: man(x, y).shoulders, chest: [x, 2.1 + y, 0], up: y });
const far = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe("a hand that knocks it away", () => {
  const met: V3 = [0.5, 3.4, -0.4];
  it("knows a spike, a tip and a slap by where the ball goes", () => {
    expect(([[0, -5, -2], [0, 4, -2], [5, 0, 1]] as V3[]).map((v) => strokeOf({ s: 1, met, v }))).toEqual(["spike", "tip", "slap"]);
  });
  it("starts on the ball, goes through it, never past the end of his arm, and gives the arm back", () => {
    const m = man(0), h = { s: 1 as const, met, v: [1, -6, -3] as V3 };
    expect(far(follow(m, h, 0)!.at, met)).toBeLessThan(0.05);
    let was = follow(m, h, 0)!;
    for (let t = 1 / 60; t < STROKE; t += 1 / 60) {
      const p = follow(m, h, t)!;
      expect(far(p.at, m.shoulders[1])).toBeLessThanOrEqual(REACH * H + 1e-6);
      expect(far(p.at, was.at) / H).toBeLessThan(0.16);
      expect(p.k).toBeLessThanOrEqual(was.k + 1e-9);
      was = p;
    }
    expect(was.k).toBeLessThan(0.05);
    expect(was.at[1]).toBeLessThan(met[1] - 0.5);
    expect(follow(m, h, STROKE)).toBeNull();
  });
});

describe("two up side by side", () => {
  it("are nothing to each other with daylight between them", () => {
    expect(beside(man(0), 0, rival(1.6), [0, 0])).toBeNull();
  });
  it("level: near shoulder in front, nobody leans, and it is the same seen from the other", () => {
    const [a, b] = [beside(man(0), 0, rival(0.75), [0, 0])!, beside(man(0.75), 0, rival(0), [0, 0])!];
    expect(a.trunk[0]).toBeCloseTo(0);
    expect(a.trunk[1]).toBeGreaterThan(0.1);
    expect(b.trunk[1]).toBeCloseTo(-a.trunk[1]);
    expect([a.arm?.s, b.arm?.s]).toEqual([1, 0]);
  });
  it("one higher: he leans over with a hand on the other's shoulder, the other is bent away under him", () => {
    const [a, b] = [beside(man(0, 0.6), 0.6, rival(0.75), [0, 0])!, beside(man(0.75), 0, rival(0, 0.6), [0, 0])!];
    expect(a.trunk[0]).toBeGreaterThan(0.08);
    expect(b.trunk[0]).toBeGreaterThan(0.12);
    expect(from(man(0, 0.6), a.arm!.at).up).toBeLessThan(0);
  });
  it("a hand that is after the ball stays with the ball", () => {
    expect(beside(man(0), 0, rival(0.75), [0, 1])!.arm).toBeNull();
  });
  it("comes and goes without a jump as they close in", () => {
    let was = 0;
    for (let x = 1.6; x > 0.74; x -= 0.02) {
      const k = beside(man(0), 0, rival(x), [0, 0])?.arm?.k ?? 0;
      expect(Math.abs(k - was)).toBeLessThan(0.08);
      was = k;
    }
    expect(was).toBeGreaterThan(0.6);
  });
});
