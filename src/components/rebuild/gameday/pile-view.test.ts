import { describe, expect, it } from "vitest";
import { along, eyeAt, gap2, glide, hidden, pick, type Post, VIEW } from "./pile-view";

const eye = { x: 0, y: 4.8, z: 9.5 }, mid = { x: 0, y: 0.4, z: 0 }, two = [-1, -0.5, 0, 0.5, 1].map((x) => ({ x, y: 0.4, z: 0 })), stay = { turn: 0, up: 0 };
const man = (x: number, z: number): Post => ({ a: { x, y: 0, z }, b: { x, y: 2.1, z } });

describe("the camera after a tackle", () => {
  it("knows how near two stretches come", () => {
    expect(gap2({ x: -1, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: -1 }, { x: 0, y: 1, z: 1 })).toBeCloseTo(1, 9);
    expect(gap2({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 3, y: 0, z: 0 }, { x: 5, y: 0, z: 0 })).toBeCloseTo(4, 9);
  });
  it("nobody in the way: it stays where it is", () => {
    expect(pick(eye, mid, two, [man(5, 2), man(0, -3)], stay)).toEqual(stay);
  });
  it("big men in front of the two: somewhere they are less hidden", () => {
    const wall = [man(-0.4, 2), man(0.4, 2.2)], v = pick(eye, mid, two, wall, stay);
    expect(hidden(eye, two, wall)).toBeGreaterThan(0.5);
    expect(hidden(eyeAt(eye, mid, v), two, wall)).toBeLessThan(hidden(eye, two, wall) / 2);
  });
  it("never back, never to the other side", () => {
    const v = pick(eye, mid, two, [man(3, 5), man(2, 3)], { turn: 0.22, up: 1.5 });
    expect(v.turn).toBeGreaterThanOrEqual(0.22);
    expect(v.up).toBeGreaterThanOrEqual(1.5);
  });
  it("not where it may not stand", () => {
    const v = pick(eye, mid, two, [man(-0.6, 2), man(0.3, 2.2)], stay, (p) => Math.abs(p.x) < 0.01);
    expect(v.turn).toBe(0);
  });
  it("keeps its distance from the two as it goes round, a little more as it goes up", () => {
    const p = eyeAt(eye, mid, { turn: 0.45, up: 0 }), q = eyeAt(eye, mid, { turn: 0.45, up: 2 });
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(9.5, 9);
    expect(Math.hypot(q.x, q.z)).toBeCloseTo(9.5 + 2 * VIEW.back, 9);
  });
  it("goes along with the two only when the fall carries them far", () => {
    expect([along(0.5), along(-0.7)].map(Math.abs)).toEqual([0, 0]);
    expect([along(3.8), along(-3.8)]).toEqual([3, -3]);
  });
  it("never quicker than it may, slow at both ends, and it gets there", () => {
    let [at, v] = [0, 0];
    let first = 0;
    for (let n = 0; n < 240; n++) {
      const was = at;
      [at, v] = glide(at, v, 0.45, VIEW.swing, 1 / 60);
      if (!n) first = at - was;
      expect(Math.abs(at - was) * 60).toBeLessThanOrEqual(VIEW.swing + 1e-9);
      expect(at).toBeLessThan(0.46);
    }
    expect(first * 60).toBeLessThan(VIEW.swing / 8);
    expect(at).toBeCloseTo(0.45, 3);
  });
});
