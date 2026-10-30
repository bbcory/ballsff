import { describe, expect, it } from "vitest";
import { scarcityValues } from "./daily-scarcity";

describe("scarcityValues", () => {
  it("values a scarce position above an equal-scoring deep one", () => {
    const pool = [
      ...Array.from({ length: 40 }, (_, i) => ({ id: `c${i}`, positions: ["C"], value: 40 - i })),
      ...Array.from({ length: 40 }, (_, i) => ({ id: `w${i}`, positions: ["LW"], value: 60 - i * 0.5 })),
    ];
    const v = scarcityValues(pool, [{ slot: "C", count: 1 }, { slot: "LW", count: 1 }], 12);
    // Both score 30: C replacement is 25 (idx 15), LW replacement is 52.5 → 0.
    expect(v.get("c10")).toBe(5);
    expect(v.get("w60") ?? 0).toBe(0);
    expect(v.get("c0")! > v.get("w0")!).toBe(true);
  });
});
