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
  it("keeps the camera on the field's side of him at both fences, all the way there from behind him, whichever shot it is", () => {
    // (Where the camera is across the field, as stage3d.ts puts it: his x plus sin(orbit) * back.)
    // A game's shot swings round in front of him; the Lot's own stands 1.1 to the field's side behind him.
    for (const orbit of [Math.PI + 0.7, Math.PI - 0.7, Math.PI + 0.1, 1.1, -1.1])
      for (const [x, side] of [[38, 1], [2, -1]] as const) {
        const goal = fenceShot({ ...hero, orbit }, { x, y: 61, up: 2 }, 40).orbit!;
        // The same place round him, or its mirror image: as far round as it was.
        expect(Math.cos(goal)).toBeCloseTo(Math.cos(orbit), 5);
        // From 0 (behind him, as he scores) the stage eases the number straight to the goal: never on the fence's side on the way.
        for (let k = 0; k <= 20; k++) expect(Math.sin((goal * k) / 20) * side).toBeLessThanOrEqual(1e-9);
      }
  });
  it("leaves the Lot's own shot as it is: it has the field's side already", () => {
    expect(fenceShot({ ...hero, orbit: -1.1 }, { x: 38, y: 61, up: 2 }, 40).orbit).toBeCloseTo(-1.1, 9);
    expect(fenceShot({ ...hero, orbit: 1.1 }, { x: 2, y: 61, up: 2 }, 40).orbit).toBeCloseTo(1.1, 9);
  });
  it("leaves a shot that doesn't swing round him without a swing", () => {
    const { orbit: _, ...plain } = hero;
    expect(fenceShot(plain, { x: 38, y: 61, up: 2 }, 40).orbit).toBeUndefined();
  });
});
