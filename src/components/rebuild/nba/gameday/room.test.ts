import { describe, expect, it } from "vitest";
import { Room, type Spot } from "./room";

const man = (x: number, z: number, fixed = false): Spot => ({ x, z, w: 2.6, fixed });
const after = (men: Spot[], frames = 120) => {
  const r = new Room();
  let at = r.step(men, 1 / 60, false);
  for (let i = 0; i < frames; i++) at = r.step(men, 1 / 60, false);
  return men.map((m, i) => ({ x: m.x + at[i]!.x, z: m.z + at[i]!.z }));
};
const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe("room for wide men", () => {
  it("never moves the man with the ball, and makes the others stand off him", () => {
    const [ball, one, two] = after([man(0, 0, true), man(0.4, 0.2), man(-0.3, 0.5)]) as [{ x: number; z: number }, { x: number; z: number }, { x: number; z: number }];
    expect(ball).toEqual({ x: 0, z: 0 });
    for (const [a, b] of [[ball, one], [ball, two], [one, two]] as const) expect(apart(a, b)).toBeGreaterThan(2.2);
  });
  it("leaves men alone who already have room, and never draws anybody more than a yard off", () => {
    expect(after([man(0, 0), man(4, 0)])).toEqual([{ x: 0, z: 0 }, { x: 4, z: 0 }]);
    const men = Array.from({ length: 8 }, () => man(5, 5));
    for (const p of after(men)) expect(apart(p, { x: 5, z: 5 })).toBeLessThanOrEqual(3.0001);
  });
  it("gets there a little at a time", () => {
    const r = new Room();
    let was = 0;
    for (let i = 0; i < 60; i++) {
      const x = Math.abs(r.step([man(0, 0, true), man(0.2, 0)], 1 / 60, false)[1]!.x);
      expect(x - was).toBeLessThan(0.35);
      was = x;
    }
  });
  it("two in a wide stance get room for their legs, next to the ball and in the air it is as it was", () => {
    const gap = (wide: boolean, fixed = false) => { const [a, b] = after([{ ...man(0, 0, fixed), wide }, { ...man(1.5, 0), wide }]); return apart(a!, b!); };
    expect(gap(true)).toBeGreaterThan(gap(false) + 0.4);
    expect(gap(true, true)).toBeCloseTo(gap(false, true), 6);
  });
  it("clears the camera's view of a man finishing, and only his", () => {
    const front = (star: boolean) => Math.abs(after([{ ...man(0, 0, true), star }, man(0.3, 4)])[1]!.x);
    expect(front(true)).toBeGreaterThan(2.5);
    expect(front(false)).toBeCloseTo(0.3, 5);
  });
});
