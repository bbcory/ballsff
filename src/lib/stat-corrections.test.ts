import { describe, expect, it } from "vitest";

import { flippedMatchups, isFinalizeWindow } from "./stat-corrections";

const m = [
  { home_team_id: "a", away_team_id: "b" },
  { home_team_id: "c", away_team_id: "d" },
];

describe("flippedMatchups", () => {
  it("finds a matchup whose winner changed", () => {
    const before = new Map([["a", 100], ["b", 99.5], ["c", 80], ["d", 70]]);
    const after = new Map([["a", 100], ["b", 101.2], ["c", 81], ["d", 70]]);
    const flips = flippedMatchups(m, before, after);
    expect(flips).toHaveLength(1);
    expect(flips[0]).toMatchObject({ home_team_id: "a", before: "home", after: "away" });
  });

  it("treats a correction into a tie as a flip", () => {
    const flips = flippedMatchups([m[0]!], new Map([["a", 90], ["b", 89]]), new Map([["a", 90], ["b", 90]]));
    expect(flips[0]?.after).toBe("tie");
  });

  it("ignores score changes that keep the same winner", () => {
    expect(flippedMatchups(m, new Map([["a", 100], ["b", 90], ["c", 1], ["d", 2]]), new Map([["a", 95], ["b", 91], ["c", 1], ["d", 3]]))).toEqual([]);
  });

  it("skips teams with no saved Tuesday score", () => {
    expect(flippedMatchups(m, new Map([["a", 1]]), new Map([["a", 1], ["b", 5]]))).toEqual([]);
  });
});

describe("isFinalizeWindow", () => {
  it("opens Friday 6 AM ET and runs through Monday", () => {
    expect(isFinalizeWindow(5, 5)).toBe(false);
    expect(isFinalizeWindow(5, 6)).toBe(true);
    expect(isFinalizeWindow(6, 0)).toBe(true);
    expect(isFinalizeWindow(0, 12)).toBe(true);
    expect(isFinalizeWindow(1, 23)).toBe(true);
  });
  it("stays closed Tuesday through Thursday while corrections can still land", () => {
    expect(isFinalizeWindow(2, 12)).toBe(false);
    expect(isFinalizeWindow(3, 12)).toBe(false);
    expect(isFinalizeWindow(4, 23)).toBe(false);
  });
});
