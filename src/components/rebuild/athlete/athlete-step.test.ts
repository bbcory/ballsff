import { describe, expect, it } from "vitest";
import { Athlete } from "./athlete";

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
