import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { barsOf, deepIn, eased, type Padded, MOST, partPads, roomFor, wayOut } from "./pads";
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
  it("one who runs past another is led round him on the side he is on, never pushed back or through", () => {
    for (const side of [0.12, -0.12]) {
      const [a, b]: Padded[] = [{ bars: man(0), x: 0, z: 0, part: [0, 0], v: [0, 0] }, { bars: man(0), x: side, z: 0, part: [0, 0], v: [0, 4] }];
      for (const z of [-0.5, -0.2, 0, 0.2, 0.5]) {
        const [x, along] = wayOut(a!, b!, side, z, Math.hypot(side, z));
        expect(Math.sign(x)).toBe(Math.sign(side));
        expect(Math.abs(along)).toBeLessThan(0.05);
      }
    }
  });
  it("an old push that would hold him in the next man gives way: he is moved from where he is drawn", () => {
    const all: Padded[] = [{ bars: man(0), x: 0, z: 0, part: [0, 0.3] }, { bars: man(0.5), x: 0, z: 0.5, part: [0, 0] }];
    for (let i = 0; i < 15; i++) partPads(all, 1 / 60);
    expect(deepIn(all[0]!.bars, all[1]!.bars, all[1]!.part[0] - all[0]!.part[0], all[1]!.part[1] - all[0]!.part[1])).toBeLessThan(0.04);
  });
  it("sets off softly, and is where he should be a sixth of a second later all the same", () => {
    const [soft, hard] = [true, false].map((s) => [0, 0.15].map((z): Padded => ({ bars: man(z), x: 0, z, part: [0, 0], ...(s ? { pace: [0, 0] as [number, number] } : {}) }))) as [Padded[], Padded[]];
    partPads(soft, 1 / 60), partPads(hard, 1 / 60);
    expect(Math.abs(soft[0]!.part[1])).toBeLessThan(Math.abs(hard[0]!.part[1]) * 0.7);
    for (let i = 0; i < 9; i++) partPads(soft, 1 / 60);
    expect(deepIn(soft[0]!.bars, soft[1]!.bars, 0, soft[1]!.part[1] - soft[0]!.part[1])).toBeLessThan(0.05);
  });
  it("gives way in one direction: a short push back the other way hardly moves him, a lasting one does", () => {
    const back = (on: boolean, frames: number) => {
      const two = [0, 0.2].map((z): Padded => ({ bars: man(z), x: 0, z, part: [0, 0], pace: [0, 0], ...(on ? { lately: [0, 0] as [number, number] } : {}) }));
      for (let i = 0; i < 12; i++) partPads(two, 1 / 60);
      const was = two[0]!.part[1];
      (two[1]!.bars = man(-0.25)), (two[1]!.z = -0.25);
      for (let i = 0; i < frames; i++) partPads(two, 1 / 60);
      return two[0]!.part[1] - was;
    };
    expect(back(false, 3)).toBeGreaterThan(0.02);
    expect(back(true, 3)).toBeLessThan(back(false, 3) * 0.5);
    expect(back(true, 45)).toBeGreaterThan(0.05);
  });
  it("one held in a move of his own stays, who blocks him makes room", () => {
    const [he, it]: Padded[] = [{ bars: man(0), x: 0, z: 0, part: [0, 0], still: true }, { bars: man(0.2), x: 0, z: 0.2, part: [0, 0] }];
    for (let i = 0; i < 20; i++) partPads([he!, it!], 1 / 60);
    expect(he!.part).toEqual([0, 0]);
    expect(it!.part[1]).toBeGreaterThan(0.08);
  });
  it("two who stand are moved straight apart", () => {
    const a: Padded = { bars: man(0), x: 0, z: 0, part: [0, 0] };
    expect(wayOut(a, a, 0.3, 0.4, 0.5)).toEqual([0.6, 0.8]);
  });
  it("keeps one who gets into a tackle out of the man with the ball, who isn't moved himself; and lets him go back at once", () => {
    for (const fps of [30, 60]) {
      const him: Padded = { bars: man(0), x: 0, z: 0, part: [0, 0], still: true }, one: Padded = { bars: man(0.15), x: 0, z: 0.15, part: [0, 0], runs: true };
      for (let i = 0; i < fps / 10; i++) partPads([one, him], 1 / fps);
      expect(him.part).toEqual([0, 0]);
      expect(deepIn(him.bars, one.bars, one.part[0], one.part[1])).toBeLessThan(0.05);
      one.bars = man(2);
      for (let i = 0; i < fps / 4; i++) partPads([one, him], 1 / fps);
      expect(Math.hypot(...one.part)).toBeLessThan(0.02);
    }
  });
});
