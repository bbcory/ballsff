import { describe, expect, it } from "vitest";
import { firstWeekAfterStartup, regularWeeks } from "../src/lib/league-settings";
import { fillEmptyStarters } from "../src/lib/lineup-fill";

describe("mid-season startup", () => {
  it("a startup that finishes in week 11 starts the season in week 11", () => {
    expect(firstWeekAfterStartup(11, 14)).toBe(11);
    expect(firstWeekAfterStartup(1, 14)).toBe(1);
    expect(firstWeekAfterStartup(0, 14)).toBe(1);
    expect(firstWeekAfterStartup(15, 14)).toBeNull();
  });
  it("regular weeks run from the first week to the last", () => {
    expect(regularWeeks({ regular_season_weeks: 14, first_week: 11 })).toEqual([11, 12, 13, 14]);
    expect(regularWeeks({ regular_season_weeks: 14 })).toHaveLength(14);
    expect(regularWeeks({ regular_season_weeks: 14, first_week: 20 })).toEqual([14]);
  });
  it("the post-draft fill never starts a player whose game already happened", () => {
    const before = [{ id: "s1", slot: "WR", playerId: null }, { id: "b1", slot: "BN", playerId: "thursday" }, { id: "b2", slot: "BN", playerId: "sunday" }];
    const players = new Map([
      ["thursday", { id: "thursday", projected: 30, available: false, locked: true }],
      ["sunday", { id: "sunday", projected: 10, available: true, locked: false }],
    ]);
    const after = fillEmptyStarters(before, players, () => true, () => 1);
    expect(after.find((a) => a.id === "s1")?.playerId).toBe("sunday");
  });
});
