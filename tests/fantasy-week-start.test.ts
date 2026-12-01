import { describe, expect, it } from "vitest";
import { nextFantasyWeekStart } from "@/lib/waiver-rules";

describe("next fantasy week start (trade hold for players who played)", () => {
  it("is the coming Tuesday 12 AM ET", () => {
    // Monday night, Nov 30 2026, 11 PM ET (during MNF) → Tue Dec 1, 12:00 AM ET (05:00 UTC).
    expect(nextFantasyWeekStart(new Date("2026-12-01T04:00:00Z")).toISOString()).toBe("2026-12-01T05:00:00.000Z");
    // Sunday afternoon → the same Tuesday.
    expect(nextFantasyWeekStart(new Date("2026-11-29T18:00:00Z")).toISOString()).toBe("2026-12-01T05:00:00.000Z");
  });
  it("moves to the next week once Tuesday has started", () => {
    expect(nextFantasyWeekStart(new Date("2026-12-01T07:00:00Z")).toISOString()).toBe("2026-12-08T05:00:00.000Z");
  });
});
