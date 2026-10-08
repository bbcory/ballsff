import { describe, expect, it } from "vitest";
import { collegeCalendarRows, type CollegeCalendarEvent } from "../src/lib/college-calendar";

const game: CollegeCalendarEvent = { id: "1", date: "2026-08-22T19:00Z", season: { year: 2026, type: 2 }, week: { number: 0 }, status: { type: { state: "pre", name: "STATUS_SCHEDULED" } }, competitions: [{ competitors: [{ homeAway: "home", team: { id: "87" } }, { homeAway: "away", team: { id: "333" } }] }] };
const schools = new Set(["87", "333"]);
describe("college calendar normalization", () => {
  it("accepts the school schedule's nested status and explicit requested season type", () => {
    const scheduled = { ...game, season: { year: 2026 }, status: {}, competitions: [{ ...game.competitions?.[0], status: { type: { state: "post", name: "STATUS_FINAL" } } }] };
    expect(collegeCalendarRows([scheduled], schools, 2026, 2)[0]?.state).toBe("post");
    expect(collegeCalendarRows([scheduled], schools, 2026)).toEqual([]);
  });
  it("retains feed season and Week Zero", () => {
    expect(collegeCalendarRows([game], schools, 2026)[0]).toMatchObject({ week: 0, season: 2026, state: "pre", home_school_id: "87" });
  });
  it("rejects unknown schools and wrong seasons", () => {
    expect(collegeCalendarRows([game], new Set(["87"]), 2026)).toEqual([]);
    expect(collegeCalendarRows([game], schools, 2025)).toEqual([]);
  });
  it("marks bowls as week 16 and week 15 as championship week", () => {
    expect(collegeCalendarRows([{ ...game, season: { year: 2026, type: 3 }, week: { number: 1 } }], schools, 2026)[0]).toMatchObject({ week: 16, period_kind: "bowl" });
    expect(collegeCalendarRows([{ ...game, week: { number: 15 } }], schools, 2026)[0]).toMatchObject({ week: 15, period_kind: "championship" });
  });
  it("does not infer kickoff, week or game state", () => {
    expect(collegeCalendarRows([{ ...game, date: "bad" }, { ...game, week: {} }, { ...game, status: {} }], schools, 2026)).toEqual([]);
    expect(collegeCalendarRows([{ ...game, status: { type: { state: "pre", name: "STATUS_POSTPONED" } } }], schools, 2026)[0]?.state).toBe("postponed");
  });
});