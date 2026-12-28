import { describe, expect, it } from "vitest";
import { HOP } from "./board-body";
import type { Shot } from "./board-ride";
import { happens, knocks, rolling, rolls } from "./board-sound";
const shot = (o: Partial<Shot>): Shot => ({ state: "glide", t: 1, part: 0, speed: 20, lean: 0, turn: 0, touch: false, foot: 0, pushes: 0, kerb: 99, kerbUp: false, hit: false, trick: "ollie", ...o }) as Shot;

describe("the board's sounds", () => {
  it("goes round without a seam", () => {
    const o = rolling(160, 1500, 0.6, 26, 5);
    let most = 0;
    for (let i = 1; i < o.length; i++) most = Math.max(most, Math.abs(o[i]! - o[i - 1]!));
    expect(Math.abs(o[0]! - o[o.length - 1]!)).toBeLessThanOrEqual(most);
    expect(Math.max(...o.map(Math.abs))).toBeCloseTo(1, 3);
  });
  it("a knock is over when it says", () => {
    const o = knocks([[0, 1]], 410, 0.022, 0.35, 0.16, 71);
    expect(Math.abs(o[o.length - 1]!)).toBeLessThan(0.01);
    expect(o.every(Number.isFinite)).toBe(true);
  });
  it("rolls on the street, louder the faster, and not in the air or on foot", () => {
    expect(rolls(shot({ speed: 28 })).roll).toBeGreaterThan(rolls(shot({ speed: 10 })).roll);
    expect(rolls(shot({ state: "hop", t: 0.5 })).roll).toBe(0);
    expect(rolls(shot({ state: "off" })).roll).toBe(0);
    expect(rolls(shot({ state: "brake", t: 0.4 })).drag).toBeGreaterThan(0.5);
  });
  it("each thing once in a hop, in its order", () => {
    const heard: string[] = [];
    let was: Shot | null = shot({});
    for (let t = 0; t < 1.3; t += 1 / 60) {
      const k = shot({ state: "hop", t, trick: "kickflip" });
      heard.push(...happens(was, k)), (was = k);
    }
    expect(heard).toEqual(["pop", "catches", "lands"]);
    expect(HOP.pop + 0.4).toBeLessThan(HOP.lands);
  });
});
