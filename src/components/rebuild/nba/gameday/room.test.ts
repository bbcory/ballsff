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
  it("clears the camera's view of a man finishing, and only his", () => {
    const front = (star: boolean) => Math.abs(after([{ ...man(0, 0, true), star }, man(0.3, 4)])[1]!.x);
    expect(front(true)).toBeGreaterThan(2.5);
    expect(front(false)).toBeCloseTo(0.3, 5);
  });
  it("sends everybody round a man on the floor, the one with the ball too, and moves him only for a shooter", () => {
    const lying: Spot = { ...man(0, 0), w: 4.6, down: true };
    const [him, by] = after([lying, man(0.8, 0.4, true)]) as [{ x: number; z: number }, { x: number; z: number }];
    expect(him).toEqual({ x: 0, z: 0 });
    expect(apart(him, by)).toBeGreaterThan(2.9);
    const [moved, shooter] = after([lying, { ...man(0.8, 0.4, true), firm: true }]) as [{ x: number; z: number }, { x: number; z: number }];
    expect(shooter).toEqual({ x: 0.8, z: 0.4 });
    expect(apart(moved, shooter)).toBeGreaterThan(2.9);
  });
  it("takes a man who runs straight at one on the floor round him, on one side the whole way", () => {
    const r = new Room();
    const near: number[] = [];
    const sides = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const x = -6 + i * 0.25;
      const at = r.step([{ ...man(0, 0), w: 4.6, down: true }, man(x, 0.1, true)], 1 / 60, false);
      near.push(Math.hypot(x + at[1]!.x, 0.1 + at[1]!.z));
      if (Math.abs(at[1]!.z) > 0.2) sides.add(Math.sign(at[1]!.z));
    }
    expect(Math.min(...near)).toBeGreaterThan(1.5);
    expect([...sides]).toEqual([1]);
  });
});
