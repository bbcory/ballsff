import { describe, expect, it } from "vitest";
import { parseCollegePlayerStats, parseCollegeTeamStats } from "../src/lib/college-boxscore";

describe("college box score normalization", () => {
  it("merges passing, rushing and receiving by stable ID and preserves missing data", () => {
    const rows = parseCollegePlayerStats({ boxscore: { players: [{ team: { id: "333" }, statistics: [
      { name: "passing", keys: ["passingYards", "passingTouchdowns"], athletes: [{ athlete: { id: "7" }, stats: ["250", "--"] }] },
      { name: "rushing", keys: ["rushingYards"], athletes: [{ athlete: { id: "7" }, stats: ["-5"] }] },
      { name: "receiving", keys: ["receptions"], athletes: [{ athlete: { id: "8" }, stats: ["0"] }] },
      { name: "interceptions", keys: ["interceptions"], athletes: [{ athlete: { id: "7" }, stats: ["2"] }] },
    ] }] } });
    expect(rows.find((r) => r.sourceId === "7")?.stats).toEqual({ pass_yd: 250, rush_yd: -5 });
    expect(rows.find((r) => r.sourceId === "8")?.stats).toEqual({ rec: 0 });
  });
  it("counts passing touchdowns once for Team Offense", () => {
    const rows = parseCollegeTeamStats({ boxscore: { players: [{ team: { id: "333" }, statistics: [
      { name: "passing", keys: ["passingYards", "passingTouchdowns"], totals: ["300", "3"] },
      { name: "receiving", keys: ["receivingYards", "receivingTouchdowns"], totals: ["300", "3"] },
      { name: "rushing", keys: ["rushingYards", "rushingTouchdowns"], totals: ["100", "1"] },
      { name: "defensive", keys: ["defensiveTouchdowns"], totals: ["2"] },
      { name: "kicking", keys: ["fieldGoalsMade/fieldGoalAttempts"], totals: ["2/3"] },
    ] }] } });
    expect(rows[0]?.stats).toEqual({ team_pass_yd: 300, team_rec_yd: 300, team_rush_yd: 100, offensive_td: 4, field_goal: 2 });
  });
});