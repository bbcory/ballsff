import { describe, expect, it } from "vitest";

import {
  cardPayback, dailyChallenges, dayBefore, easternWeekStart, levelFor, levelFreePacks, levelReward, levelRewards, levelItemsBetween, LEVEL_ITEMS, ladderTotals, levelProgressPoints, levelThreshold,
  liveStreak, MAX_LEVEL, nextStreak, nextStreakBonus, streakBonus, streakPay, CHALLENGES,
} from "./points";

describe("streak", () => {
  it("pays 10 rising by 5 to 40", () => {
    expect([1, 2, 3, 6, 7, 8, 40].map(streakPay)).toEqual([10, 15, 20, 35, 40, 40, 40]);
  });
  it("bonuses at 7 and every 30 days", () => {
    expect(streakBonus(7)).toBe(150);
    expect(streakBonus(30)).toBe(600);
    expect(streakBonus(60)).toBe(600);
    expect(streakBonus(8)).toBe(0);
    expect(nextStreakBonus(3)).toEqual({ at: 7, amount: 150 });
    expect(nextStreakBonus(7)).toEqual({ at: 30, amount: 600 });
    expect(nextStreakBonus(30)).toEqual({ at: 60, amount: 600 });
  });
  it("continues only from yesterday", () => {
    expect(dayBefore("2026-03-01")).toBe("2026-02-28");
    expect(nextStreak("2026-11-06", 4, "2026-11-07")).toBe(5);
    expect(nextStreak("2026-11-05", 4, "2026-11-07")).toBe(1);
    expect(nextStreak(null, 0, "2026-11-07")).toBe(1);
    expect(nextStreak("2026-11-07", 4, "2026-11-07")).toBeNull();
    expect(liveStreak("2026-11-06", 4, "2026-11-07")).toBe(4);
    expect(liveStreak("2026-11-04", 4, "2026-11-07")).toBe(0);
  });
});

describe("challenges", () => {
  it("gives 3 stable, distinct picks and never both watch challenges", () => {
    for (let i = 0; i < 200; i++) {
      const picks = dailyChallenges(`user-${i}`, "2026-11-07", true);
      expect(picks).toHaveLength(3);
      expect(new Set(picks).size).toBe(3);
      expect(picks.includes("watch_live") && picks.includes("watch_two")).toBe(false);
      expect(dailyChallenges(`user-${i}`, "2026-11-07", true)).toEqual(picks);
    }
  });
  it("leaves league challenges out for people with no league", () => {
    for (let i = 0; i < 50; i++) {
      const picks = dailyChallenges(`u${i}`, "2026-11-08", false);
      expect(picks.every((k) => !CHALLENGES[k].league)).toBe(true);
      expect(picks.length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("levels", () => {
  it("thresholds climb and level 1 starts at 0", () => {
    expect(levelThreshold(1)).toBe(0);
    for (let n = 2; n <= MAX_LEVEL; n++) expect(levelThreshold(n)).toBeGreaterThan(levelThreshold(n - 1));
  });
  it("finds the level and progress", () => {
    expect(levelFor(0).level).toBe(1);
    const t5 = levelThreshold(5);
    expect(levelFor(t5).level).toBe(5);
    expect(levelFor(t5 - 1).level).toBe(4);
    const top = levelFor(10_000_000);
    expect(top.level).toBe(MAX_LEVEL);
    expect(top.next).toBeNull();
    expect(top.progress).toBe(1);
    expect(top.tier).toBe("Hall of Fame");
  });
  it("rewards and pack perks", () => {
    expect(levelReward(1)).toBe(0);
    expect(levelReward(2)).toBe(500);
    expect(levelReward(5)).toBe(1275);
    expect(levelFreePacks(14)).toBe(0);
    expect(levelFreePacks(15)).toBe(1);
    expect(levelFreePacks(25)).toBe(2);
    expect(levelFreePacks(MAX_LEVEL)).toBe(3);
  });
});

describe("ladder", () => {
  it("every level 2–30 has a reward and every level item is placed at its own level", () => {
    for (let n = 2; n <= MAX_LEVEL; n++) expect(levelRewards(n).length).toBeGreaterThan(0);
    const all = levelItemsBetween(1, MAX_LEVEL);
    expect(new Set(all)).toEqual(new Set(Object.keys(LEVEL_ITEMS)));
    for (const id of all) {
      const lvl = LEVEL_ITEMS[id]!.level;
      expect(levelItemsBetween(lvl - 1, lvl)).toContain(id);
    }
  });
  it("totals add up", () => {
    const t = ladderTotals();
    expect(t.items).toBe(Object.keys(LEVEL_ITEMS).length);
    expect(t.packs).toBe(43);
    expect(t.vault).toBe(26);
    expect(t.setPoints).toBe(1200);
    expect(t.points).toBeGreaterThan(10_000);
  });
});

describe("level progress", () => {
  it("leaves level-reward points out", () => {
    expect(levelProgressPoints(10_000, 3_000)).toBe(7_000);
    expect(levelProgressPoints(100, 500)).toBe(0);
  });
  it("ends at a Black 1/1 Vault pack", () => {
    expect(levelRewards(MAX_LEVEL).some((r) => r.type === "vault" && r.floor === "black")).toBe(true);
  });
});

describe("misc", () => {
  it("card payback bands", () => {
    expect([84, 85, 90, 95].map(cardPayback)).toEqual([0, 15, 20, 30]);
  });
  it("week starts on Tuesday", () => {
    // Saturday Nov 7 2026, noon Eastern.
    expect(easternWeekStart(Date.parse("2026-11-07T17:00:00Z"))).toBe("2026-11-03");
    expect(easternWeekStart(Date.parse("2026-11-03T17:00:00Z"))).toBe("2026-11-03");
  });
});
