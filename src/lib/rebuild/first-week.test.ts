import { describe, expect, it } from "vitest";
import { comeBack, firstWeek, newToFranchises, type WeekSport } from "./first-week";

describe("your first week", () => {
  for (const sport of ["nfl", "nba", "mlb", "nhl"] as WeekSport[])
    it(`${sport}: every tap says what to tap, and it ends on its own line`, () => {
      const steps = firstWeek(sport);
      for (const s of steps) {
        if (s.tap) expect(s.say).toContain("Tap ");
        expect(s.say.length).toBeLessThan(90);
      }
      expect(steps.at(-1)!.say).toBe("You're set. See this again any time in You.");
    });
  it("in an offseason it does not promise a game", () => {
    expect(firstWeek("nfl", true).map((s) => s.say).join(" ")).not.toContain("next game");
  });
  it("not for somebody with a franchise already, never twice, and yes when asked", () => {
    expect(newToFranchises(false, 1, false)).toBe(true); // had one before the walkthrough existed: counts as seen
    expect(newToFranchises(false, 0, false)).toBe(false);
    expect(newToFranchises(true, 1, true)).toBe(true); // seen: stays seen
    expect(newToFranchises(true, 3, false)).toBe(false); // "Show me again"
  });
  it("closed in the middle, it comes back once", () => {
    const steps = firstWeek("nfl");
    expect(comeBack(steps, { i: 3, back: false })).toEqual({ from: 1, seen: false });
    expect(comeBack(steps, { i: 3, back: true }).seen).toBe(true);
    expect(comeBack(steps, null)).toEqual({ from: 0, seen: false });
  });
});
