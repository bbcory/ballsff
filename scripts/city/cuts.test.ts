import { describe, expect, it } from "vitest";
import { BEARDS, HAIRS } from "@/components/rebuild/athlete/hero-look";
import { CHIN, CUTS } from "./cuts-data";

describe("Fresh Cuts", () => {
  it("eight cuts and four beards, all of them ones the game can put on a head", () => {
    expect([CUTS.length, CHIN.length]).toEqual([8, 4]);
    for (const c of CUTS) expect(HAIRS.some((h) => h.v === c.style), c.name).toBe(true);
    for (const c of CHIN) expect(BEARDS.some((b) => b.v === c.style), c.name).toBe(true);
    expect(new Set(CUTS.map((c) => c.style)).size).toBe(8);
    expect(new Set(CHIN.map((c) => c.style)).size).toBe(4);
  });
});
