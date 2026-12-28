import { describe, expect, it } from "vitest";
import { Feet, floorAt, footfall, TAKES_OF_A_STEP, type Floor } from "./city-steps";

/** Two feet going round as a walk does: each down for over half its round, then up and over, the other half a round later. */
const walk = (round: number, seconds: number, speed: number, lift = 0.5) => {
  const feet = new Feet();
  const out: { at: number; pan: number; hard: number }[] = [];
  const h = (t: number) => {
    const k = (((t / round) % 1) + 1) % 1;
    return 0.3 + (k < 0.6 ? 0 : Math.sin(((k - 0.6) / 0.4) * Math.PI) * lift);
  };
  for (let t = 0; t < seconds; t += 1 / 60)
    for (const s of feet.step([h(t), h(t + round / 2)], speed, 1 / 60)) out.push({ at: t, ...s });
  return out;
};

describe("his steps in the City", () => {
  it("come one for each foot that comes down, left and right in turn, at whatever pace the legs go", () => {
    for (const round of [1.1, 0.7]) {
      const s = walk(round, 11, 6);
      expect(Math.abs(s.length - (2 * 11) / round)).toBeLessThan(2);
      s.slice(1).forEach((x, i) => expect(x.pan).toBe(-s[i]!.pan));
      s.slice(2).forEach((x, i) => expect(x.at - s[i + 1]!.at).toBeCloseTo(round / 2, 1));
    }
  });
  it("are silent while he stands, shuffles, or his feet hardly leave the ground", () => {
    expect(walk(1.1, 5, 0)).toEqual([]);
    expect(walk(1.1, 5, 0.5)).toEqual([]);
    expect(walk(1.1, 5, 6, 0.05)).toEqual([]);
  });
  it("are harder the faster he goes", () => {
    expect(walk(0.7, 3, 16)[0]!.hard).toBeGreaterThan(walk(0.7, 3, 4)[0]!.hard);
  });
  it("know the ground: road between the kerbs, pavement beyond, the covers, and inside the shop", () => {
    expect(floorAt(0, 20)).toBe("road");
    expect(floorAt(-18, -40)).toBe("pave");
    expect(floorAt(-5, -38)).toBe("metal");
    expect(floorAt(-11, -1)).toBe("metal");
    expect(floorAt(0, 0, true)).toBe("shop");
  });
  it("are short, whole, and no two takes the same", () => {
    for (const floor of ["pave", "road", "metal", "wood", "shop"] as Floor[]) {
      const takes = Array.from({ length: TAKES_OF_A_STEP }, (_, k) => footfall(floor, k));
      for (const o of takes) {
        expect(o.every(Number.isFinite), floor).toBe(true);
        expect(o.length / 44100).toBeLessThan(0.25);
        expect(o.reduce((a, v) => Math.max(a, Math.abs(v)), 0)).toBeLessThanOrEqual(1.001);
        expect(Math.abs(o[o.length - 1]!)).toBeLessThan(0.02);
      }
      expect(new Set(takes.map((o) => o.slice(100, 110).join())).size).toBe(TAKES_OF_A_STEP);
    }
  });
});
