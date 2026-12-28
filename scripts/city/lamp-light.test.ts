import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { fallsOn, shines } from "./lamp-light";

const warm = new THREE.Color(3, 1.9, 0.8), pink = new THREE.Color(1.2, 0.3, 0.7);
const all = shines({ lamps: [{ at: [10, 13, 0], c: warm, r: 14 }], spills: [{ at: [-20, -40], rx: 6, rz: 7, c: pink }] });
describe("his light at night", () => {
  it("is brighter and warmer by a lamp than between them", () => {
    const [by, far] = [fallsOn(7, 0, 1, all), fallsOn(60, 0, 80, all)];
    expect(by.much).toBeGreaterThan(far.much + 0.3);
    expect(far.much).toBeGreaterThanOrEqual(0.55);
    expect(by.c.r / by.c.b).toBeGreaterThan(1.6);
    expect(far.c.b).toBeGreaterThan(far.c.r);
  });
  it("comes from where the lamp or the window is, in its color, never from below or straight down", () => {
    expect(fallsOn(2, 0, 0, all).dir.x).toBeGreaterThan(0.2);
    const w = fallsOn(-15, 0, -40, all);
    expect(w.dir.x).toBeLessThan(-0.4);
    expect(w.c.r).toBeGreaterThan(w.c.g * 1.5);
    for (let x = -40; x < 40; x += 3) for (let z = -60; z < 20; z += 3) {
      const d = fallsOn(x, 0, z, all).dir;
      expect(d.y).toBeGreaterThan(0.25);
      expect(d.y).toBeLessThan(0.97);
    }
  });
  it("never jumps as he walks", () => {
    for (let x = -40; x < 40; x += 0.1) {
      const [a, b] = [fallsOn(x, 0, -10, all), fallsOn(x + 0.1, 0, -10, all)];
      expect(a.dir.distanceTo(b.dir)).toBeLessThan(0.12);
      expect(Math.abs(a.much - b.much)).toBeLessThan(0.03);
    }
  });
});
