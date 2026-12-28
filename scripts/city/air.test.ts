import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { AIRU, airNow, airOf } from "./air";
import { DAZZLE } from "./dazzle";
import { lookAt, plain, sunAt } from "./town-day";

const SUN: [number, number, number] = [0.42, 0.29, -0.86];
const at = (h: number) => ({ noon: SUN, now: () => ({ look: lookAt(h), to: sunAt(lookAt(h), SUN).to }) });
const cam = (x: number, z: number) => {
  const c = new THREE.PerspectiveCamera(38, 2, 0.5, 9000);
  c.position.set(0, 6, 0);
  c.lookAt(x, 6, z);
  c.updateMatrixWorld(true);
  return c;
};
describe("the air of the day", () => {
  it("is there by day, gone after dark and indoors", () => {
    expect(airOf(plain(false)).much).toBeGreaterThan(0.4);
    expect(airOf(plain(true)).much).toBe(0);
    expect(airOf(plain(false), 1).much).toBe(0);
    expect(airOf(plain(true)).dazzle).toBe(0);
  });
  it("is gold toward the sun and blue away from it, and most so in the evening", () => {
    const [noon, gold] = [airOf(lookAt(12)), airOf(lookAt(18.8))];
    expect(noon.warm[0]).toBeGreaterThan(noon.warm[2]);
    expect(noon.cool[2]).toBeGreaterThan(noon.cool[0]);
    expect(gold.warm[0] / gold.warm[2]).toBeGreaterThan(noon.warm[0] / noon.warm[2]);
    expect(gold.dazzle).toBeGreaterThan(noon.dazzle);
  });
  it("never jumps from one moment to the next", () => {
    const flat = (h: number) => ((a) => [a.much, a.dazzle, ...a.cool, ...a.warm])(airOf(lookAt(h)));
    for (let h = 0; h < 24; h += 0.002) flat(h).forEach((v, i) => expect(Math.abs(v - flat(h + 0.002)[i]!)).toBeLessThan(0.02));
  });
  it("dazzles him who looks into the sun, and nobody else", () => {
    airNow(at(12), cam(0.42, -0.86), 0);
    expect(DAZZLE.value.z).toBeGreaterThan(0.05);
    expect(DAZZLE.value.x).toBeCloseTo(0.5, 2);
    expect(DAZZLE.value.y).toBeGreaterThan(0.6);
    airNow(at(12), cam(-0.42, 0.86), 0);
    expect(DAZZLE.value.z).toBe(0);
    expect(AIRU.uAir.value).toBeGreaterThan(0.4);
  });
});
