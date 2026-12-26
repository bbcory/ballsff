import { describe, expect, it } from "vitest";
import { even, LaneLight } from "./lane-light";

describe("the light on the lane", () => {
  it("is spread evenly along the way he would run", () => {
    const l = even([[0, 0], [0, 4], [4, 4]], 5);
    expect(l).toEqual([[0, 0], [0, 2], [0, 4], [2, 4], [4, 4]]);
    expect(even([[3, 3]], 4)).toHaveLength(4);
  });
  it("starts at his feet, comes up softly, and is gone when there is no lane", () => {
    const w = new LaneLight();
    w.tick(null, null, 20, 1 / 60);
    expect(w.mesh.visible).toBe(false);
    for (let i = 0; i < 30; i++) w.tick([[20, -5], [21, 0], [22, 5]], [20, -5], 20, 1 / 60);
    expect(w.mesh.visible).toBe(true);
    const p = w.mesh.geometry.getAttribute("position");
    expect((p.getX(0) + p.getX(1)) / 2).toBeCloseTo(0);
    expect((p.getZ(0) + p.getZ(1)) / 2).toBeCloseTo(5);
    for (let i = 0; i < 40; i++) w.tick(null, [20, -5], 20, 1 / 60);
    expect(w.mesh.visible).toBe(false);
  });
});
