import { describe, expect, it } from "vitest";
import { pairByRosterOverlap } from "./espn-import.server";

const ours = (id: string, players: string[]) => ({ id, players: new Set(players.map((p) => p.toLowerCase())) });
const espn = (id: number, players: string[]) => ({ id, players });

describe("pairByRosterOverlap", () => {
  it("pairs a renamed team with the ESPN team sharing most of its roster", () => {
    const shared = ["jaylen wright", "ceedee lamb", "josh allen", "puka nacua", "trey mcbride", "davante adams"];
    const out = pairByRosterOverlap(
      [ours("team-a", [...shared, "joe burrow"]), ours("team-b", ["saquon barkley", "justin jefferson", "lamar jackson", "jahmyr gibbs", "amon-ra st. brown", "drake london", "bijan robinson"])],
      [espn(1, [...shared, "joe burrow"]), espn(12, ["saquon barkley", "justin jefferson", "lamar jackson", "jahmyr gibbs", "amon-ra st. brown", "drake london", "bijan robinson"])],
    );
    expect(out.get(1)).toBe("team-a");
    expect(out.get(12)).toBe("team-b");
  });

  it("refuses to pair when overlap is under half", () => {
    const out = pairByRosterOverlap(
      [ours("team-a", ["player one", "player two", "player three", "player four"])],
      [espn(5, ["player one", "stranger two", "stranger three", "stranger four", "stranger five"])],
    );
    expect(out.size).toBe(0);
  });

  it("never assigns two of our teams to the same ESPN team", () => {
    const roster = ["a", "b", "c", "d", "e"];
    const out = pairByRosterOverlap(
      [ours("team-a", roster), ours("team-b", roster)],
      [espn(1, roster), espn(2, ["x", "y", "z"])],
    );
    expect(out.size).toBe(1);
  });

  it("skips teams with empty rosters", () => {
    const out = pairByRosterOverlap([ours("team-a", [])], [espn(1, ["a", "b"])]);
    expect(out.size).toBe(0);
  });
});
