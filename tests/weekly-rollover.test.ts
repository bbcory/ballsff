import { describe, expect, it } from "vitest";
import { dailyLeagueWeek, dailyRolloverWeek } from "@/lib/weekly-rollover";

describe("daily-sport league weeks", () => {
  const start = "2026-10-20"; // a Tuesday
  it("counts 7-day weeks from the league's own start", () => {
    expect(dailyLeagueWeek(start, "2026-10-20", 20)).toBe(1);
    expect(dailyLeagueWeek(start, "2026-10-26", 20)).toBe(1);
    expect(dailyLeagueWeek(start, "2026-10-27", 20)).toBe(2);
    expect(dailyLeagueWeek(start, "2026-11-05", 20)).toBe(3);
  });
  it("turns over at midnight the day after the week's last day", () => {
    expect(dailyRolloverWeek(start, "2026-10-26", 20)).toBeNull(); // still week 1
    expect(dailyRolloverWeek(start, "2026-10-27", 20)).toBe(2);
    expect(dailyRolloverWeek(start, "2026-11-05", 20)).toBe(3);
  });
  it("runs once more after the final week, then stops climbing", () => {
    expect(dailyRolloverWeek(start, "2026-11-03", 2)).toBe(3);
    expect(dailyRolloverWeek(start, "2027-01-01", 2)).toBe(3);
  });
  it("does nothing before the season or without a start date", () => {
    expect(dailyRolloverWeek(start, "2026-10-01", 20)).toBeNull();
    expect(dailyRolloverWeek(null, "2026-11-05", 20)).toBeNull();
  });
});
