import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { barsOf, deepIn, eased, type Padded, MOST, partPads, roomFor } from "./pads";
const AT = { hips: 0, chest: 1, neck: 2, head: 3, thighp: 4, shinp: 5, thighn: 6, shinn: 7 };
const man = (z: number) => barsOf([[0, 1], [0, 1.35], [0, 1.6], [0, 1.75], [0.12, 0.95], [0.12, 0.5], [-0.12, 0.95], [-0.12, 0.5]].map(([x, y]) => ({ matrixWorld: new THREE.Matrix4().makeTranslation(x!, y!, z) }) as THREE.Object3D), AT, roomFor());
describe("pads to pads", () => {
  it("knows how deep two men are in each other, whoever is asked first", () => {
    expect(deepIn(man(0), man(0.328))).toBeCloseTo(0, 5);
    expect(deepIn(man(0), man(0.2))).toBeCloseTo(0.128, 5);
    expect(deepIn(man(0), man(1))).toBeCloseTo(-0.672, 5);
    expect(deepIn(man(0.2), man(0))).toBeCloseTo(deepIn(man(0), man(0.2)), 9);
  });
  const three = (gap: number): Padded[] => [0, gap, 3].map((z) => ({ bars: man(z), x: 0, z, part: [0, 0] }));
  it("moves two who are in each other apart, each by half, and nobody else, whatever the phone's pace", () => {
    for (const fps of [30, 60, 120]) {
      const all = three(0.2);
      for (let i = 0; i < fps / 4; i++) partPads(all, 1 / fps);
      expect(deepIn(all[0]!.bars, all[1]!.bars, all[1]!.part[0] - all[0]!.part[0], all[1]!.part[1] - all[0]!.part[1])).toBeCloseTo(0.03, 2);
      expect(all[0]!.part[1]).toBeCloseTo(-all[1]!.part[1], 6);
      expect(all[2]!.part).toEqual([0, 0]);
    }
  });
  it("never moves him far, and lets him go back softly", () => {
    const all = three(0.001);
    for (let i = 0; i < 60; i++) partPads(all, 1 / 60);
    expect(Math.hypot(...all[0]!.part)).toBeLessThanOrEqual(MOST + 1e-9);
    const was = Math.hypot(...all[0]!.part);
    eased(all[0]!.part, 1 / 60);
    expect(Math.hypot(...all[0]!.part)).toBeGreaterThan(was * 0.85);
    for (let i = 0; i < 90; i++) eased(all[0]!.part, 1 / 60);
    expect(all[0]!.part).toEqual([0, 0]);
  });
});
