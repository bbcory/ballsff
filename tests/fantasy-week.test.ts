import { describe, expect, it } from "vitest";
import { gameStillPending, resolveFantasyWeek, weekForDate } from "../src/lib/season-week";

describe("fantasy football week clock", () => {
  // 2026: Labor Day Sep 7 → Week 1 starts Tue Sep 8, 12:00 AM ET.
  it("flips at exactly midnight ET Tuesday (daylight time)", () => {
    expect(weekForDate(2026, new Date("2026-10-20T03:59:00Z"))).toBe(6); // Mon 11:59 PM EDT
    expect(weekForDate(2026, new Date("2026-10-20T04:00:00Z"))).toBe(7); // Tue 12:00 AM EDT
  });
  it("flips at midnight ET in standard time too", () => {
    expect(weekForDate(2026, new Date("2026-11-10T04:59:00Z"))).toBe(9); // Mon 11:59 PM EST
    expect(weekForDate(2026, new Date("2026-11-10T05:00:00Z"))).toBe(10); // Tue 12:00 AM EST
  });
  it("holds last week while a Monday game is still going", () => {
    expect(resolveFantasyWeek({ clockWeek: 7, priorWeekPending: true })).toBe(6);
    expect(resolveFantasyWeek({ clockWeek: 7, priorWeekPending: false })).toBe(7);
  });
  it("never goes behind the outside feed", () => {
    expect(resolveFantasyWeek({ clockWeek: 7, feedWeek: 8, priorWeekPending: true })).toBe(8);
    expect(resolveFantasyWeek({ clockWeek: 7, feedWeek: 6, priorWeekPending: false })).toBe(7);
  });
  it("a live MNF game is pending; a final one is not", () => {
    const now = new Date("2026-10-20T04:30:00Z");
    expect(gameStillPending({ status: "in", kickoff: "2026-10-20T00:15:00Z" }, now)).toBe(true);
    expect(gameStillPending({ status: "post", kickoff: "2026-10-20T00:15:00Z" }, now)).toBe(false);
    expect(gameStillPending({ status: "pre", kickoff: "2026-10-25T17:00:00Z" }, now)).toBe(false);
  });
});
