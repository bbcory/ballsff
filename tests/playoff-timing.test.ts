import { describe, expect, it } from "vitest";
import { canSeed, raceDecided, redoEarlySeeds } from "@/lib/playoff-timing";

describe("when the regular season is over", () => {
  const base = { regular: 14, playoffWeeks: [15, 16, 17], seeded: false, lastFinal: 13 };
  it("keeps the race live through Monday night of the last regular-season week, even if seeded", () => {
    expect(raceDecided({ ...base, week: 14 })).toBe(false);
    expect(raceDecided({ ...base, week: 14, seeded: true })).toBe(false);
  });
  it("ends the race once the last week is final or the playoffs are on", () => {
    expect(raceDecided({ ...base, week: 14, seeded: true, lastFinal: 14 })).toBe(true);
    expect(raceDecided({ ...base, week: 15, lastFinal: 14 })).toBe(true);
    expect(raceDecided({ ...base, week: 16, lastFinal: 15 })).toBe(true);
  });
  it("only seeds after the last regular-season week", () => {
    expect(canSeed(14, 14)).toBe(false);
    expect(canSeed(13, 14)).toBe(false);
    expect(canSeed(15, 14)).toBe(true);
  });
  it("redoes seeds saved early, but never once the playoffs have kicked off", () => {
    const start = Date.parse("2026-12-15T05:00:00Z");
    expect(redoEarlySeeds({ seededAt: start - 3_600_000, firstPlayoffWeekStart: start, firstPlayoffKickedOff: false })).toBe(true);
    expect(redoEarlySeeds({ seededAt: start - 3_600_000, firstPlayoffWeekStart: start, firstPlayoffKickedOff: true })).toBe(false);
    expect(redoEarlySeeds({ seededAt: start + 60_000, firstPlayoffWeekStart: start, firstPlayoffKickedOff: false })).toBe(false);
    expect(redoEarlySeeds({ seededAt: null, firstPlayoffWeekStart: start, firstPlayoffKickedOff: false })).toBe(false);
  });
});
