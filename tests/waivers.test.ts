import { describe, expect, it } from "vitest";
import { dropClearAt, gameLockClearAt, isProcessDue, orderClaims, rotatePriority, validBid } from "../src/lib/waiver-rules";

describe("waiver rules", () => {
  it("game-locked players clear next Tuesday 6:00 AM New York", () => {
    // Sunday Oct 11 2026, 1:05 PM EDT
    expect(gameLockClearAt(new Date("2026-10-11T17:05:00Z")).toISOString()).toBe("2026-10-13T10:00:00.000Z");
    // Right after Tuesday's run → following Tuesday
    expect(gameLockClearAt(new Date("2026-10-13T10:01:00Z")).toISOString()).toBe("2026-10-20T10:00:00.000Z");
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
