import { describe, expect, it } from "vitest";
import { regionAt } from "../src/lib/body-regions";

describe("regionAt (model coordinates)", () => {
  it("maps real muscle centers to the right areas", () => {
    expect(regionAt(-0.108, 0.643, 0.026)).toBe("quad"); // rectus femoris
    expect(regionAt(0.089, 0.607, -0.049)).toBe("hamstring"); // biceps femoris
    expect(regionAt(0.086, 0.272, -0.051)).toBe("calf"); // soleus
    expect(regionAt(-0.087, 0.227, 0.002)).toBe("shin"); // tibialis anterior
    expect(regionAt(0.074, 0.844, -0.063)).toBe("glute"); // gluteus maximus
    expect(regionAt(-0.197, 1.342, -0.031)).toBe("shoulder"); // deltoid
    expect(regionAt(-0.19, 1.229, -0.016)).toBe("upper_arm"); // biceps
    expect(regionAt(-0.29, 0.832, 0.046)).toBe("hand"); // thumb muscle
    expect(regionAt(-0.104, 0.017, 0.026)).toBe("foot");
    expect(regionAt(-0.032, 1.562, 0.072)).toBe("head");
  });
});
