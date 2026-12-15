import { describe, expect, it } from "vitest";


describe("inactivityMultiplier (Dec 15, 2026: Aiyuk ranked 98th after nearly two seasons out)", () => {
  it("cuts a veteran with no games this season or last, and leaves everyone else alone", async () => {
    const { inactivityMultiplier } = await import("@/lib/dynasty-rank");
    const base = { season: 2026, week: 15, yearsExp: 6, position: "WR" };
    expect(inactivityMultiplier({ ...base, played: { 2024: 7 } })).toBe(0.45);
    expect(inactivityMultiplier({ ...base, played: { 2024: 7, 2025: 0, 2026: 1 } })).toBe(1);
    expect(inactivityMultiplier({ ...base, played: { 2025: 12 } })).toBe(1); // missed only this season
    expect(inactivityMultiplier({ ...base, played: {} })).toBe(1); // no history known
    expect(inactivityMultiplier({ ...base, yearsExp: 0, played: { 2024: 7 } })).toBe(1); // rookie
    expect(inactivityMultiplier({ ...base, week: 2, played: { 2024: 7 } })).toBe(0.6);
  });
});
