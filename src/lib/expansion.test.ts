import { describe, expect, it } from "vitest";
import { defaultExpansionRounds, defaultProtectCount, expansionPickOrder, insertExpansionTeams, teamCanLose } from "./expansion";

describe("expansion rules", () => {
  it("protects 8 by default in a standard 12-team league", () => {
    expect(defaultProtectCount(12, 16)).toBe(8);
  });
  it("protects one more in a 10-team league with deeper benches", () => {
    expect(defaultProtectCount(10, 16)).toBe(9);
  });
  it("protects 7 with short rosters", () => {
    expect(defaultProtectCount(12, 14)).toBe(7);
  });
  it("each existing team loses at most one player", () => {
    expect(teamCanLose(0, 1)).toBe(true);
    expect(teamCanLose(1, 1)).toBe(false);
  });
  it("rounds never exceed what existing teams can give", () => {
    expect(defaultExpansionRounds(10, 2, 1)).toBe(5);
  });
  it("snakes picks across expansion teams", () => {
    expect(expansionPickOrder(["A", "B"], 2)).toEqual(["A", "B", "B", "A"]);
  });
  it("reverse standings puts expansion teams mid non-playoff group", () => {
    // 10 teams, 6 make playoffs → 4 missed; expansion goes after the 2 worst.
    const order = ["t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8", "t9", "t10"];
    expect(insertExpansionTeams(order, ["X"], 6, "reverse").indexOf("X")).toBe(2);
  });
});
