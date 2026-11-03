import { describe, expect, it } from "vitest";
import { historyGames, formerTeams, suggestTeam } from "./league-history";
import { buildSeries } from "./rivalry-series";

const fr = [
  { season: 2023, espn_team_id: 1, owner_ids: ["{A}"], team_name: "Old Name", team_id: "t1", former_label: null },
  { season: 2023, espn_team_id: 2, owner_ids: ["{B}"], team_name: "Gone", team_id: null, former_label: "Mike" },
  { season: 2023, espn_team_id: 3, owner_ids: ["{C}"], team_name: "Unmapped", team_id: null, former_label: null },
];

describe("league history", () => {
  it("keeps games vs former members and skips unmapped teams", () => {
    const games = historyGames(fr, [
      { season: 2023, week: 1, home_espn_id: 1, away_espn_id: 2, home_pts: 100, away_pts: 90, is_playoff: false },
      { season: 2023, week: 2, home_espn_id: 1, away_espn_id: 3, home_pts: 80, away_pts: 70, is_playoff: false },
    ]);
    expect(games).toHaveLength(1);
    expect(games[0]!.awayId).toBe("former:mike");
    const s = buildSeries(games)[0]!;
    expect(s.aWins + s.bWins).toBe(1);
  });
  it("labels former members", () => {
    expect(formerTeams(fr)).toEqual([{ id: "former:mike", name: "Mike (Former)", owner_user_id: null }]);
  });
  it("suggests by owner id across renames", () => {
    expect(suggestTeam(["{A}"], new Map([["{A}", "t1"]]))).toBe("t1");
    expect(suggestTeam(["{Z}"], new Map([["{A}", "t1"]]))).toBeNull();
  });
  it("does not assign historical co-owners with conflicting current teams", () => {
    expect(suggestTeam(["{A}", "{B}"], new Map([["{A}", "t1"], ["{B}", "t2"]]))).toBeNull();
  });
});
