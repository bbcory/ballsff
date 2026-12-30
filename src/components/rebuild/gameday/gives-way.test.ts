import { describe, expect, test } from "vitest";
import { GIVES, GivesWay, lungeBeside } from "./gives-way";

const still = (x: number, y: number) => ({ x, y });
describe("gives way", () => {
  test("somebody far off is not moved", () => {
    const g = new GivesWay();
    for (let i = 0; i < 30; i++) g.step(still(3, 0), still(0, 0), 1 / 60, false);
    expect([g.x, g.y]).toEqual([0, 0]);
  });
  test("two on one spot are drawn a body apart, and no more", () => {
    const g = new GivesWay();
    for (let i = 0; i < 60; i++) g.step(still(0.2, 0), still(0, 0), 1 / 60, false);
    expect(0.2 + g.x).toBeCloseTo(GIVES.room, 2);
  });
  test("run at, he is off the line before the runner gets there", () => {
    const g = new GivesWay();
    let y = -3;
    for (let i = 0; i < 30; i++, y += 6 / 60) g.step(still(0.05, 0), { x: 0, y }, 1 / 60, false);
    expect(Math.abs(0.05 + g.x)).toBeGreaterThan(GIVES.room * 0.95);
    expect(Math.abs(g.y)).toBeLessThan(0.05);
  });
  test("a tackle that has him gets him back at once", () => {
    const g = new GivesWay();
    for (let i = 0; i < 30; i++) g.step(still(0.1, 0), still(0, 0), 1 / 60, false);
    for (let i = 0; i < 12; i++) g.step(still(0.1, 0), null, 1 / 60, false, true);
    expect(Math.abs(g.x)).toBeLessThan(0.08);
  });
  test("two crossing, both going somewhere, slide past shoulder to shoulder", () => {
    const g = new GivesWay();
    let least = 9;
    g.of("b");
    for (let i = 0; i <= 60; i++) {
      const at = -3 + i * 0.1, me = still(at, 0.05), him = still(0, -at);
      g.step(me, him, 1 / 60, false, false, true);
      least = Math.min(least, Math.hypot(me.x + g.x - him.x, me.y + g.y - him.y));
    }
    expect(least).toBeGreaterThan(0.5);
  });
  test("alone again he comes back", () => {
    const g = new GivesWay();
    for (let i = 0; i < 30; i++) g.step(still(0.1, 0), still(0, 0), 1 / 60, false);
    for (let i = 0; i < 90; i++) g.step(still(0.1, 0), null, 1 / 60, false);
    expect(Math.abs(g.x)).toBeLessThan(0.02);
  });
});

describe("the lunge of a miss", () => {
  const off = (him: { x: number; y: number }, face: number, man: { x: number; y: number }) => Math.abs((man.x - him.x) * Math.cos(face) - (man.y - him.y) * Math.sin(face));
  test("goes past the man, not through him, from either side", () => {
    for (const x of [-1.2, 1.2]) {
      const him = { x, y: 1 }, man = { x: 0, y: 0 }, face = lungeBeside(him, man, 0);
      expect(off(him, face, man)).toBeGreaterThan(0.5);
      // (On his own side of the runner's line when he gets there.)
      const k = (man.y - him.y) / Math.cos(face);
      expect(Math.sign(him.x + Math.sin(face) * k)).toBe(Math.sign(x));
    }
  });
});
