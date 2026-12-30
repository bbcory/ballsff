import { describe, expect, it } from "vitest";
import { GIVES, GivesWay, stillAhead } from "./gives-way";
import { Room, type Spot } from "./room";

const DT = 1 / 60;
/** He runs down the floor (toward -z) at a man who stands at `x` in front of him: the nearest they are drawn, and where he ends up. */
const runBy = (x: number, ball?: { x: number; z: number }) => {
  const g = new GivesWay();
  let near = 99;
  let side = 0;
  for (let t = 0; t < 40; t++) {
    const h = { x: 0, z: 6 - 18 * t * DT, vx: 0, vz: -18, ...(ball ? { ball: { x: ball.x, z: 6 - 18 * t * DT } } : {}) };
    g.run({ x, z: 0 }, h, { x, z: 0 }, DT, false);
    near = Math.min(near, Math.hypot(x + g.x - h.x, g.z - h.z));
    if (Math.abs(h.z) < 1) side = Math.sign(x + g.x);
  }
  return { near, side };
};

describe("nobody is drawn inside the man with the ball", () => {
  it("steps off his line before he is there, on the side he is on", () => {
    for (const x of [-1, -0.4, 0.5, 1.2]) expect(runBy(x).near).toBeGreaterThan(1.5);
    expect(runBy(-1).side).toBe(-1);
    expect(runBy(1).side).toBe(1);
  });
  it("away from the ball when he is right in front of him", () => {
    expect(runBy(0, { x: 1, z: 0 }).side).toBe(-1);
    expect(runBy(0, { x: -1, z: 0 }).side).toBe(1);
  });
  it("goes back to where he was, a little at a time, and is left alone when nobody comes", () => {
    const g = new GivesWay();
    for (let t = 0; t < 30; t++) g.run({ x: 0.3, z: 0 }, { x: 0, z: 0, vx: 0, vz: -15 }, { x: 0.3, z: 0 }, DT, false);
    expect(Math.abs(g.x)).toBeGreaterThan(1);
    let was = g.x;
    for (let t = 0; t < 200; t++) {
      g.run({ x: 0.3, z: 0 }, null, { x: 0.3, z: 0 }, DT, false);
      expect(Math.abs(g.x - was)).toBeLessThan(0.35);
      was = g.x;
    }
    expect([g.x, g.z]).toEqual([0, 0]);
  });
  it("stays on his own side of him in the air, whichever way the ball pulls him", () => {
    const g = new GivesWay();
    g.from(2, 1, true);
    for (const x of [2, 1, 0, -1.5]) {
      g.up({ x, z: 0.4 }, { x: 0, z: 0 }, 1, GIVES.air, DT);
      expect(x + g.x).toBeGreaterThan(1.7);
    }
  });
  it("draws a man who lunges beside him back by what his lean takes, smoothly, and nobody else", () => {
    const g = new GivesWay();
    let was = 0;
    for (let t = 0; t < 40; t++) {
      const lean = Math.min(0.7, t * 0.06);
      const x = 2.2 - lean + g.reels({ x: 2.2 - lean, z: 0 }, { x: 0, z: 0 }, DT, false).x;
      if (t) expect(Math.abs(x - was)).toBeLessThan(0.12);
      was = x;
    }
    expect(was).toBeGreaterThan(2.1);
    expect(g.reels({ x: 1.5, z: 0 }, null, DT, false)).toEqual({ x: 0, z: 0 });
  });
  it("moves a man out from under one who comes down on him, a little at a time, and back again", () => {
    const g = new GivesWay();
    let was = 0;
    for (let t = 0; t < 30; t++) {
      const o = g.under({ x: 0.3, z: 0 }, { x: 0, z: 0 }, Math.max(0, 4 - t * 0.25), DT, false);
      expect(Math.abs(o.x - was)).toBeLessThan(0.3);
      was = o.x;
    }
    expect(was + 0.3).toBeGreaterThan(1.8);
    for (let t = 0; t < 120; t++) g.under({ x: 0.3, z: 0 }, null, 0, DT, false);
    expect(g.under({ x: 0.3, z: 0 }, null, 0, DT, false)).toMatchObject({ x: 0, z: 0 });
    expect(new GivesWay().under({ x: 0.3, z: 0 }, { x: 0, z: 0 }, 6, DT, false).x).toBe(0);
  });
  it("knows a man who is in front of him again from one who is left behind", () => {
    const h = { x: 0, z: 0, vx: 0, vz: -10 };
    expect(stillAhead({ x: 0, z: -2.3 }, { x: 2, z: 0 }, h)).toBe(true);
    expect(stillAhead({ x: 0, z: 1 }, { x: 2, z: 0 }, h)).toBe(false);
  });
  it("a man beside the ball is not moved to its other side when the game has him cross behind it", () => {
    const r = new Room();
    const at = (x: number): Spot[] => [{ x: 0, z: 0, w: 2.6, fixed: true, star: true }, { x, z: 2, w: 2.6, fixed: false }];
    for (let t = 0; t < 60; t++) r.step(at(-0.4), DT, false);
    for (let t = 0; t < 60; t++) expect(-0.4 + (0.8 * t) / 60 + r.step(at(-0.4 + (0.8 * t) / 60), DT, false)[1]!.x).toBeLessThan(-0.6);
  });
});
