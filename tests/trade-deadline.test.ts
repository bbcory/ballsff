import { describe, expect, it } from "vitest";
import { backfillExpiry, closesLabel, deadlineClock, leftLabel, offerExpiry, OFFER_HOURS, reminderDue, reminderText } from "../src/lib/trade-deadline";

const at = "2026-12-08T05:00:00.000Z"; // Tue Dec 8, 12:00 AM ET
const H = 3_600_000, D = 24 * H;
const t = Date.parse(at);

describe("trade deadline clock", () => {
  it("labels the time left in the units that matter", () => {
    expect(leftLabel(12 * D + 5 * H)).toBe("12d");
    expect(leftLabel(5 * D + 3 * H + 10 * 60_000)).toBe("5d 3h");
    expect(leftLabel(14 * H + 22 * 60_000)).toBe("14h 22m");
    expect(leftLabel(42 * 60_000)).toBe("42m");
    expect(leftLabel(20_000)).toBe("1m");
    expect(leftLabel(0)).toBe("Closed");
  });
  it("prints the closing moment in Eastern time", () => {
    expect(closesLabel(at)).toBe("Tue, Dec 8 at 12:00 AM ET");
    expect(closesLabel("2026-10-13T04:00:00.000Z")).toBe("Tue, Oct 13 at 12:00 AM ET"); // daylight time
  });
  it("moves through its states as the deadline nears", () => {
    const w = { deadlineWeek: 13, open: true, closesAt: at };
    expect(deadlineClock(w, t - 20 * D).state).toBe("open");
    expect(deadlineClock(w, t - 5 * D).state).toBe("week");
    expect(deadlineClock(w, t - 30 * H).state).toBe("day");
    expect(deadlineClock(w, t - 2 * H)).toMatchObject({ state: "hours", left: "2h 0m", line: "Trades close Tue, Dec 8 at 12:00 AM ET." });
    expect(deadlineClock({ ...w, open: false }, t + H)).toMatchObject({ state: "closed", left: "Closed" });
    expect(deadlineClock({ ...w, open: false }, t + H).line).toContain("No new trades this season.");
    expect(deadlineClock({ ...w, open: false, eliminatedOpen: true }, t + H).line).toContain("Teams that are out can still trade with each other.");
  });
  it("shows nothing with no deadline, or when trading reopened after it", () => {
    expect(deadlineClock(null, t).state).toBe("none");
    expect(deadlineClock({ deadlineWeek: null, open: true, closesAt: null }, t).state).toBe("none");
    expect(deadlineClock({ deadlineWeek: 11, open: true, closesAt: at }, t + 30 * D).state).toBe("none");
  });
  it("owes one reminder at a time, the tightest reached", () => {
    expect(reminderDue(5 * D)).toBeNull();
    expect(reminderDue(3 * D)).toBe("3d");
    expect(reminderDue(2 * D)).toBe("3d");
    expect(reminderDue(20 * H)).toBe("1d");
    expect(reminderDue(2 * H)).toBe("3h");
    expect(reminderDue(0)).toBeNull();
    expect(reminderText("1d", 20 * H, "Tue, Dec 8 at 12:00 AM ET", "Big Balls Dynasty")).toEqual({ title: "Trade deadline in a day", body: "Big Balls Dynasty: trades close in 20h 0m (Tue, Dec 8 at 12:00 AM ET). Offers still open then can't be accepted." });
  });
});

describe("offers that close on their own", () => {
  const now = Date.parse("2026-12-03T07:00:00.000Z");
  it("a new offer gets the league's window; never = no clock", () => {
    expect(offerExpiry(48, now)).toBe("2026-12-05T07:00:00.000Z");
    expect(offerExpiry(24, now)).toBe("2026-12-04T07:00:00.000Z");
    expect(offerExpiry(0, now)).toBeNull();
    expect(OFFER_HOURS.map((o) => o.hours)).toEqual([24, 48, 72, 168, 0]);
  });
  it("an old offer keeps at least a day once clocks start", () => {
    // Sent two weeks ago: would already be past 48 hours, so it gets a day from now.
    expect(backfillExpiry("2026-11-19T07:00:00.000Z", 48, now)).toBe("2026-12-04T07:00:00.000Z");
    // Sent an hour ago: the normal window from when it was sent.
    expect(backfillExpiry("2026-12-03T06:00:00.000Z", 48, now)).toBe("2026-12-05T06:00:00.000Z");
    expect(backfillExpiry("2026-11-19T07:00:00.000Z", 0, now)).toBeNull();
  });
});
