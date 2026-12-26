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
  it("keeps the swing on the field's side of him, whichever fence it is, as wide as it was, all the way there from behind him", () => {
    // (Where the camera is across the field, as stage3d.ts puts it: his x plus sin(orbit) * back.)
    for (const swing of [0.7, -0.7, 0.1])
      for (const [x, side] of [[38, 1], [2, -1]] as const) {
        const goal = fenceShot({ ...hero, orbit: Math.PI + swing }, { x, y: 61, up: 2 }, 40).orbit!;
        expect(Math.abs(Math.abs(goal) - Math.PI)).toBeCloseTo(Math.max(0.3, Math.abs(swing)), 5);
        // From 0 (behind him, as he scores) the stage eases the number straight to the goal: never on the fence's side on the way.
        for (let k = 0; k <= 20; k++) expect(Math.sin((goal * k) / 20) * side).toBeLessThanOrEqual(1e-9);
      }
  });
  it("leaves a shot that doesn't swing round him without a swing", () => {
    const { orbit: _, ...plain } = hero;
    expect(fenceShot(plain, { x: 38, y: 61, up: 2 }, 40).orbit).toBeUndefined();
  });
});
