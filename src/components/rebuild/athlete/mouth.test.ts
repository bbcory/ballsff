/** The painted mouth: what blends and what speaks. */
import { describe, expect, it } from "vitest";
import { blendMouth, MOUTHS, talking } from "./mouth";

describe("mouth", () => {
  it("blends two mouths number by number, the two extra ones too", () => {
    expect(blendMouth(MOUTHS.rest, MOUTHS.grin, 0)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(blendMouth([0, 0, 0, 0], [1, -1, 1, 1, 1, 1], 0.5)).toEqual([0.5, -0.5, 0.5, 0.5, 0.5, 0.5]);
  });
  it("speaks within its bounds and keeps the mood's curve", () => {
    for (let t = 0; t < 5; t += 0.05) {
      const [open, curve, teeth, wide] = talking(t, MOUTHS.frown);
      expect(open).toBeGreaterThanOrEqual(0);
      expect(open).toBeLessThanOrEqual(1);
      expect(teeth).toBeGreaterThanOrEqual(0);
      expect(teeth).toBeLessThanOrEqual(1);
      expect(curve).toBeLessThan(-0.7);
      expect(Math.abs(wide)).toBeLessThanOrEqual(1);
    }
  });
});
