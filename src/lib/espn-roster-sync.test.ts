import { describe, expect, it } from "vitest";
import { teamNameRenames } from "./espn-roster-sync.server";

describe("teamNameRenames", () => {
  it("flags a team whose ESPN name changed", () => {
    const renames = teamNameRenames([
      { teamId: "a", teamName: "Jalen It Hurts", espnTeamName: "Carson🏆🏆" },
    ]);
    expect(renames).toEqual([{ teamId: "a", from: "Jalen It Hurts", to: "Carson🏆🏆" }]);
  });

  it("ignores teams whose name still matches", () => {
    expect(
      teamNameRenames([{ teamId: "a", teamName: "Team Ben", espnTeamName: "Team Ben" }]),
    ).toEqual([]);
  });

  it("ignores whitespace-only differences (ESPN pads names)", () => {
    expect(
      teamNameRenames([{ teamId: "a", teamName: "Baby back Gibbs", espnTeamName: "Baby back Gibbs  " }]),
    ).toEqual([]);
  });

  it("ignores case-only differences", () => {
    expect(
      teamNameRenames([{ teamId: "a", teamName: "Team HONCH", espnTeamName: "team honch" }]),
    ).toEqual([]);
  });

  it("skips empty ESPN names so a feed glitch never blanks a team", () => {
    expect(
      teamNameRenames([{ teamId: "a", teamName: "Team Wyatt", espnTeamName: "   " }]),
    ).toEqual([]);
  });

  it("trims the new name before saving", () => {
    const renames = teamNameRenames([
      { teamId: "a", teamName: "Old Name", espnTeamName: "  New Name  " },
    ]);
    expect(renames[0]?.to).toBe("New Name");
  });
});
