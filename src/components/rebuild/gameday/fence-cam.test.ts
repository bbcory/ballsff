import { describe, expect, it } from "vitest";
import { fenceShot } from "./fence-cam";
import type { CamWant } from "./stage3d";

const hero: CamWant = { fx: 30, fy: 60, back: 10.5, height: 2.4, ahead: 0, flip: false, lift: 20, speed: 4, lookUp: 2.4, orbit: Math.PI + 0.7 };
describe("the camera at the fence flip", () => {
  it("leaves the shot alone when nobody is at the fence", () => {
    expect(fenceShot(hero, null, 40)).toBe(hero);
  });
  it("steps back, goes up and looks at him, higher the higher he is", () => {
    const low = fenceShot(hero, { x: 38, y: 61, up: 1 }, 40), high = fenceShot(hero, { x: 38, y: 61, up: 4 }, 40);
    expect(low.back).toBeGreaterThan(hero.back);
    expect(low.height).toBeGreaterThan(hero.height);
    expect([low.fx, low.fy]).toEqual([38, 61]);
    expect(high.lookUp!).toBeGreaterThan(low.lookUp!);
    // (Never lower than the shot already looked.)
    expect(low.lookUp!).toBeGreaterThanOrEqual(hero.lookUp!);
  });
  it("keeps the swing on the field's side of him, whichever fence it is, and as wide as it was", () => {
    for (const swing of [0.7, -0.7, 0.1]) {
      const w = { ...hero, orbit: Math.PI + swing };
      const right = fenceShot(w, { x: 38, y: 61, up: 2 }, 40).orbit! - Math.PI, left = fenceShot(w, { x: 2, y: 61, up: 2 }, 40).orbit! - Math.PI;
      expect(right).toBeGreaterThan(0);
      expect(left).toBeLessThan(0);
      expect(Math.abs(right)).toBeCloseTo(Math.max(0.3, Math.abs(swing)), 5);
    }
  });
  it("leaves a shot that doesn't swing round him without a swing", () => {
    const { orbit: _, ...plain } = hero;
    expect(fenceShot(plain, { x: 38, y: 61, up: 2 }, 40).orbit).toBeUndefined();
  });
});
