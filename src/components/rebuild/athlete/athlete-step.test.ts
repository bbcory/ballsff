import { describe, expect, it } from "vitest";
import { Athlete, BI } from "./athlete";

// (Without a body: only the number that his strides go round with.)
const man = (): Athlete => Object.assign(Object.create(Athlete.prototype) as object, { stride: 0.25 }) as unknown as Athlete;

describe("where he is in his stride", () => {
  it("can be read and set", () => {
    const a = man();
    expect(a.step).toBe(0.25);
    a.step = 0.6;
    expect(a.step).toBeCloseTo(0.6);
  });
  it("always stays between 0 and 1", () => {
    const a = man();
    for (const [u, is] of [[1, 0], [1.75, 0.75], [-0.25, 0.75], [-2, 0]] as const) {
      a.step = u;
      expect(a.step).toBeCloseTo(is);
    }
  });
  it("is left alone by a number that isn't one", () => {
    const a = man();
    a.step = NaN;
    expect(a.step).toBe(0.25);
  });
});
describe("a picture in which no time passes", () => {
  it("leaves every arm whole and where it was, wherever he stands (a hair is enough: divided by no time it is without end)", () => {
    const a = new Athlete(2.9, undefined, null, true), arm = a.bones[BI.armn]!, free = [false, false] as const;
    const hand = () => (a.root.updateMatrixWorld(true), a.root.worldToLocal(a.bones[BI.handn]!.getWorldPosition(a.root.position.clone())));
    const at = (i: number) => (a.root.position.set(i * 1.37 - 9, 0, i * -2.11), (a.root.rotation.y = i * 0.7), a.root.updateMatrixWorld(true));
    for (let k = 0; k < 12; k++) {
      // (His arm is asked for something new, so that there is something left of the way when the men stop.)
      for (let i = 0; i < 6; i++) at(k), arm.rotation.set(0.1, 0, i < 4 ? 0.2 : 0.9), a.steady(1 / 60, 15, free);
      const was = hand();
      for (let i = 0; i < 4; i++) {
        const c = a.bones[BI.chest]!.rotation;
        c.set(c.x + 1e-9, c.y + 1e-9, c.z + 1e-9), arm.rotation.set(0.1, 0, 0.9), a.steady(0, 15, free);
      }
      expect(hand().distanceTo(was)).toBeLessThan(0.06);
      for (let i = 0; i < 3; i++) arm.rotation.set(0.1, 0, 0.9), a.steady(1 / 60, 15, free);
      for (const b of a.bones) expect(Number.isFinite(b.quaternion.x + b.quaternion.y + b.quaternion.z + b.quaternion.w)).toBe(true);
    }
  });
});
