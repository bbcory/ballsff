import { describe, expect, it } from "vitest";
import { nflSlotAccepts, nflSlotBreadth } from "@/lib/nfl-slots";

describe("NFL lineup slots", () => {
  it("superflex takes a QB, RB, WR or TE", () => {
    for (const p of ["QB", "RB", "WR", "TE"]) expect(nflSlotAccepts("SUPERFLEX", p)).toBe(true);
    expect(nflSlotAccepts("SUPERFLEX", "K")).toBe(false);
    expect(nflSlotAccepts("OP", "QB")).toBe(true);
  });
  it("flex takes RB/WR/TE only", () => {
    expect(nflSlotAccepts("FLEX", "QB")).toBe(false);
    expect(nflSlotAccepts("FLEX", "TE")).toBe(true);
  });
  it("fixed slots take their position; bench/IR anyone; taxi nobody", () => {
    expect(nflSlotAccepts("QB", "QB")).toBe(true);
    expect(nflSlotAccepts("QB", "RB")).toBe(false);
    expect(nflSlotAccepts("BN", "K")).toBe(true);
    expect(nflSlotAccepts("TAXI", "WR")).toBe(false);
  });
  it("breadth orders picky slots first", () => {
    expect(nflSlotBreadth("QB")).toBe(1);
    expect(nflSlotBreadth("FLEX")).toBe(3);
    expect(nflSlotBreadth("SUPERFLEX")).toBe(4);
  });
});
