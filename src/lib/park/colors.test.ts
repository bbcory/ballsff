import { describe, expect, it } from "vitest";
import { alike, spareFor } from "./colors";

describe("telling two teams apart", () => {
  it("calls every blue a blue, and every red a red", () => {
    for (const b of ["#1f6fb5", "#7fc4e8", "#1f2a5c", "#2b7fd0"]) expect(alike("#1d4ed8", b), b).toBe(true);
    expect(alike("#c22f2f", "#b3261e")).toBe(true);
  });
  it("lets different ones, and white and black beside a color, be", () => {
    for (const b of ["#e8702a", "#2f8f5b", "#c22f2f", "#f4f4f2", "#101010"]) expect(alike("#1d4ed8", b), b).toBe(false);
  });
  it("finds something else for anybody", () => {
    for (const c of ["#1d4ed8", "#c22f2f", "#f0b429", "#2f8f5b", "#6d4bb8", "#e8702a", "#e06a9c", "#f4f4f2", "#1b1e26"]) expect(alike(spareFor(c), c), c).toBe(false);
  });
});
