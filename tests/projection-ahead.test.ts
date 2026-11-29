import { describe, expect, it } from "vitest";

import { aheadWeeks, futureStatus, nextAheadWeek, packAhead } from "../src/lib/projection-ahead";

describe("look-ahead projections", () => {
  it("projects six weeks after next, never past Week 18", () => {
    expect(aheadWeeks(13)).toEqual([14, 15, 16, 17, 18]);
    expect(aheadWeeks(8)).toEqual([9, 10, 11, 12, 13, 14]);
    expect(aheadWeeks(18)).toEqual([]);
  });
  it("today's injury tag fades with distance", () => {
    expect(futureStatus("Questionable", 1, null)).toBe("");
    expect(futureStatus("Out", 1, null)).toBe("QUESTIONABLE");
    expect(futureStatus("Out", 2, null)).toBe("");
    // IR: four games minimum, counted from when he went on the report.
    expect(futureStatus("IR", 1, 1)).toBe("IR");
    expect(futureStatus("IR", 2, 1)).toBe("IR");
    expect(futureStatus("IR", 3, 1)).toBe("QUESTIONABLE");
    expect(futureStatus("IR", 4, 1)).toBe("");
    expect(futureStatus("IR", 1, 6)).toBe("");
    expect(futureStatus("", 3, null)).toBe("");
  });
  it("stores only what matters", () => {
    const packed = packAhead([
      { playerId: "a", position: "WR", opponent: "NYG", stats: { rec: 5.123, rec_yd: 61.456, rush_yd: 0 } },
      { playerId: "b", position: "WR", opponent: "NYG", stats: { rec: 0 } },
    ]);
    expect(packed).toEqual({ pa: { p: "WR", o: "NYG", s: { rec: 5.12, rec_yd: 61.46 } } });
  });
  it("builds one week a run and starts over each day or when the week turns", () => {
    expect(nextAheadWeek(null, "2026-11-30", 13)).toBe(14);
    expect(nextAheadWeek({ day: "2026-11-30", next: 13, built: [14, 15] }, "2026-11-30", 13)).toBe(16);
    expect(nextAheadWeek({ day: "2026-11-30", next: 13, built: [14, 15, 16, 17, 18] }, "2026-11-30", 13)).toBeNull();
    expect(nextAheadWeek({ day: "2026-11-29", next: 13, built: [14, 15, 16, 17, 18] }, "2026-11-30", 13)).toBe(14);
    expect(nextAheadWeek({ day: "2026-11-30", next: 13, built: [14] }, "2026-11-30", 14)).toBe(15);
  });
});
