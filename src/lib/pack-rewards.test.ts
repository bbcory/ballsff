import { describe, expect, it } from "vitest";
import { PACK_REWARD_LIST, daysToStreakPack, picksPackDue, streakPackDue } from "./pack-rewards";

describe("pack rewards", () => {
  it("pays a streak pack every 7th day", () => {
    expect([1, 6, 7, 8, 14, 21].map(streakPackDue)).toEqual([false, false, true, false, true, true]);
    expect(daysToStreakPack(0)).toBe(7);
    expect(daysToStreakPack(5)).toBe(2);
    expect(daysToStreakPack(7)).toBe(0);
    expect(daysToStreakPack(8)).toBe(6);
  });
  it("pays a Live Picks pack every 5 in a row", () => {
    expect([4, 5, 9, 10].map(picksPackDue)).toEqual([false, true, false, true]);
  });
  it("every vault reward has a floor", () => {
    for (const r of PACK_REWARD_LIST) expect(r.kind === "vault" ? Boolean(r.floor) : !r.floor).toBe(true);
  });
});
