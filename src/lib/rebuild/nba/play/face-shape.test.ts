import { describe, expect, it } from "vitest";
import { FACE_SLIDERS, shapeFace } from "./face-shape";

describe("face sliders", () => {
  const pts: [number, number, number][] = [];
  for (let x = -0.044; x <= 0.0441; x += 0.004) for (let y = 0.86; y <= 0.99; y += 0.006) for (let z = -0.03; z <= 0.08; z += 0.01) pts.push([x, y, z]);
  it("in the middle, nothing moves", () => {
    const o = [0, 0, 0];
    for (const [x, y, z] of pts) (shapeFace({}, x, y, z, o), expect(Math.hypot(o[0]! - x, o[1]! - y, o[2]! - z)).toBeLessThan(1e-9));
  });
  it("every slider moves something, a little, and the same on both sides", () => {
    const [a, b] = [[0, 0, 0], [0, 0, 0]];
    for (const { k } of FACE_SLIDERS)
      for (const v of [-1, 1]) {
        let most = 0;
        for (const [x, y, z] of pts) {
          shapeFace({ [k]: v }, x, y, z, a);
          shapeFace({ [k]: v }, -x, y, z, b);
          most = Math.max(most, Math.hypot(a[0]! - x, a[1]! - y, a[2]! - z));
          expect(a[0]!).toBeCloseTo(-b[0]!, 9);
        }
        expect(most, k).toBeGreaterThan(0.0008);
        expect(most, k).toBeLessThan(0.012);
      }
  });
});
