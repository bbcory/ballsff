import { describe, it, expect } from "vitest";
import { playedForReal } from "../src/lib/projection.server";

describe("playedForReal", () => {
  it("ignores injured weeks flagged active with no usage", () => {
    expect(playedForReal({ gms_active: 1 })).toBe(false);
  });
  it("counts a quiet week with snaps", () => {
    expect(playedForReal({ gms_active: 1, off_snp: 12 })).toBe(true);
  });
});
