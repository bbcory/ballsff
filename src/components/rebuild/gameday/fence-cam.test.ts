import { describe, expect, it } from "vitest";
import { fenceHold, fenceShot, swingPan } from "./fence-cam";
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
  it("holds the camera's place on the field's side of him at both fences, whatever the swing", () => {
    // Every angle there is, near and far: he at the right-hand fence (10.9 across from the middle), then the left.
    for (const [man, side] of [[10.9, 1], [-24.1, -1]] as const)
      for (let a = -7; a <= 7; a += 0.05)
        for (const back of [6.5, 13, 20]) expect((fenceHold(man + Math.sin(a) * back, man, side) - man) * side).toBeLessThanOrEqual(-2 + 1e-9);
    // A camera that is on the field already is left where it is.
    expect(fenceHold(-3, 10.9, 1)).toBe(-3);
    expect(fenceHold(3, -24.1, -1)).toBe(3);
  });
  it("brings the camera across with the swing and not in one step", () => {
    expect(swingPan(0, 0.55)).toBe(0.55);
    expect(swingPan(0.8, 0.55)).toBe(1);
    expect(swingPan(-2, 0.55)).toBe(1);
    // The stage's pace: the swing eases to 1.1 at 2.2 a second, 60 pictures a second. No picture moves him more than a
    // fifteenth of the way, where the switch moved him all of it in the first; and it only ever goes on.
    let orbit = 0, was = swingPan(0, 0.55), most = 0;
    for (let f = 0; f < 60; f++) {
      orbit += (-1.1 - orbit) * (2.2 / 60);
      const now = swingPan(orbit, 0.55);
      expect(now).toBeGreaterThanOrEqual(was);
      most = Math.max(most, now - was);
      was = now;
    }
    expect(most).toBeLessThan(0.45 / 15);
    expect(was).toBe(1);
  });
});
