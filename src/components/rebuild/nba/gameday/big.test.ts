import { describe, expect, it } from "vitest";
import { BIG, bigLean } from "./big";

const none = { on: "", u: 0, tell: null, ball: null };
describe("said with all of him", () => {
  it("about to go or to pass, he leans where it goes, most of the way there before half of it is over", () => {
    const [x, z] = bigLean({ ...none, tell: { k: "move", x: 0, z: -3, u: 0.45 } });
    expect(x).toBe(0);
    expect(z).toBeCloseTo(-BIG.go, 5);
    expect(bigLean({ ...none, tell: { k: "pass", x: 9, z: 0, u: 1 } })[0]).toBeCloseTo(BIG.pass, 5);
  });
  it("beaten, he goes away from the ball, and is upright again as it ends", () => {
    expect(bigLean({ ...none, on: "x_back", u: 0.4, ball: [2, 0] })[0]).toBeLessThan(-0.3);
    expect(Math.abs(bigLean({ ...none, on: "x_back", u: 1, ball: [2, 0] })[0])).toBeLessThan(0.01);
  });
  it("nothing for a man who holds, and nothing for no reason", () => {
    expect(bigLean({ ...none, on: "x_wall", u: 0.4, ball: [2, 0] })).toEqual([0, 0]);
    expect(bigLean(none)).toEqual([0, 0]);
  });
});
