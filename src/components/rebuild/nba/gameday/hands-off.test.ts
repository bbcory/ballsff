import { describe, expect, it } from "vitest";
import { OFF, outOf } from "./hands-off";

const inside = (x: number, z: number, w: number, d: number) => Math.hypot(x / w, z / d) < 1;
describe("a hand out of somebody", () => {
  it("is left alone beside him", () => {
    expect(outOf(0.9, 0, 0.8, 0.55)).toBeNull();
    expect(outOf(0, -0.6, 0.8, 0.55)).toBeNull();
  });
  it("comes out wherever it was, and not much further than it has to", () => {
    for (let i = 0; i < 200; i++) {
      const a = i * 2.4, r = Math.sqrt((i % 37) / 37) * 0.99, [x, z] = [Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.55];
      const o = outOf(x, z, 0.8, 0.55)!;
      expect(o).not.toBeNull();
      expect(inside(x + o[0], z + o[1], 0.8, 0.55)).toBe(false);
      expect(Math.hypot(o[0], o[1])).toBeLessThan(0.8 + OFF.air + 0.001);
    }
  });
  it("goes the way it is nearest to", () => {
    expect(outOf(0, 0.4, 0.8, 0.55)![1]).toBeGreaterThan(0);
    expect(outOf(0, -0.4, 0.8, 0.55)![1]).toBeLessThan(0);
    expect(outOf(-0.7, 0, 0.8, 0.55)![0]).toBeLessThan(0);
  });
});
