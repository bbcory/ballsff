import { describe, expect, it } from "vitest";
import { dropClearAt, gameLockClearAt, isProcessDue, orderClaims, rotatePriority, validBid } from "../src/lib/waiver-rules";

describe("waiver rules", () => {
  it("game-locked players clear on the league's day at 6:00 AM New York (Tuesday)", () => {
    // Sunday Oct 11 2026, 1:05 PM EDT
    expect(gameLockClearAt(new Date("2026-10-11T17:05:00Z"), "tue").toISOString()).toBe("2026-10-13T10:00:00.000Z");
    // Right after Tuesday's run → following Tuesday
    expect(gameLockClearAt(new Date("2026-10-13T10:01:00Z"), "tue").toISOString()).toBe("2026-10-20T10:00:00.000Z");
  });
  it("defaults to Wednesday 6:00 AM, a full day after Monday night", () => {
    // Sunday Oct 11 2026 → Wednesday Oct 14, 6 AM EDT
    expect(gameLockClearAt(new Date("2026-10-11T17:05:00Z")).toISOString()).toBe("2026-10-14T10:00:00.000Z");
    // Tuesday 2 AM (after Monday night) still waits for Wednesday
    expect(gameLockClearAt(new Date("2026-10-13T06:00:00Z")).toISOString()).toBe("2026-10-14T10:00:00.000Z");
    // Right after Wednesday's run → following Wednesday
    expect(gameLockClearAt(new Date("2026-10-14T10:01:00Z")).toISOString()).toBe("2026-10-21T10:00:00.000Z");
  });
  it("a 1-day drop clears at the next daily run after 24h", () => {
    expect(dropClearAt(new Date("2026-10-13T15:00:00Z"), 1, "06:00").toISOString()).toBe("2026-10-15T10:00:00.000Z");
    const now = new Date("2026-10-13T15:00:00Z");
    expect(dropClearAt(now, 0, "06:00")).toBe(now);
  });
  it("runs once a day after the process time", () => {
    const now = new Date("2026-10-13T10:30:00Z");
    expect(isProcessDue(now, "06:00", null)).toBe(true);
    expect(isProcessDue(now, "06:00", "2026-10-13T10:05:00Z")).toBe(false);
    expect(isProcessDue(new Date("2026-10-13T09:30:00Z"), "06:00", null)).toBe(false);
  });
  it("FAAB: highest bid wins, ties go to waiver priority", () => {
    const pri = new Map([["a", 1], ["b", 2], ["c", 3]]);
    const order = orderClaims([{ team_id: "a", bid: 5 }, { team_id: "b", bid: 12 }, { team_id: "c", bid: 12 }], "faab", pri);
    expect(order.map((c) => c.team_id)).toEqual(["b", "c", "a"]);
  });
  it("rolling: best priority wins and moves to the back", () => {
    const pri = new Map([["a", 1], ["b", 2], ["c", 3]]);
    expect(orderClaims([{ team_id: "c", bid: 0 }, { team_id: "b", bid: 0 }], "rolling", pri)[0]!.team_id).toBe("b");
    expect([...rotatePriority(pri, "b")]).toEqual([["a", 1], ["b", 3], ["c", 2]]);
  });
  it("$0 bids are allowed, over-budget is not", () => {
    expect(validBid(0, 100)).toBe(true);
    expect(validBid(101, 100)).toBe(false);
    expect(validBid(-1, 100)).toBe(false);
  });
});

import { nextWaiverClear, stillOnWaivers } from "../src/lib/waiver-rules";
describe("a waiver time that has passed is no waiver", () => {
  const now = Date.parse("2026-12-30T13:39:00Z"); // Wed 8:39 AM ET, after the 6:00 AM clear
  it("tells a passed time from one ahead", () => {
    expect(stillOnWaivers("2026-12-30T11:00:00Z", now)).toBe(false);
    expect(stillOnWaivers("2027-01-06T11:00:00Z", now)).toBe(true);
    expect([stillOnWaivers(null, now), stillOnWaivers("", now), stillOnWaivers("nonsense", now)]).toEqual([false, false, false]);
  });
  it("finds the next time to re-check a list at", () => {
    expect(nextWaiverClear(["2026-12-30T11:00:00Z", null, "2027-01-06T11:00:00Z", "2026-12-31T11:00:00Z"], now)).toBe(Date.parse("2026-12-31T11:00:00Z"));
    expect(nextWaiverClear(["2026-12-30T11:00:00Z"], now)).toBeNull();
  });
});
