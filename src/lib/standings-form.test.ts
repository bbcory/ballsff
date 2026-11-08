import { describe, expect, it } from "vitest";
import { gamesBack, teamForms } from "./standings-form";

const games = [
  { week: 1, home_team_id: "a", away_team_id: "b" },
  { week: 2, home_team_id: "a", away_team_id: "c" },
  { week: 3, home_team_id: "b", away_team_id: "a" },
  { week: 4, home_team_id: "a", away_team_id: "b" },
];
const scores = [
  { team_id: "a", week: 1, actual: 100 }, { team_id: "b", week: 1, actual: 90 },
  { team_id: "a", week: 2, actual: 80 }, { team_id: "c", week: 2, actual: 95 },
  { team_id: "a", week: 3, actual: 70 }, { team_id: "b", week: 3, actual: 110 },
  { team_id: "a", week: 4, actual: 0 }, { team_id: "b", week: 4, actual: 0 },
];

describe("teamForms", () => {
  it("builds streaks from the most recent finished week", () => {
    const f = teamForms(games, scores, 4);
    expect(f.get("a")).toEqual({ streak: "L2", last5: ["W", "L", "L"] });
    expect(f.get("b")).toEqual({ streak: "W1", last5: ["L", "W"] });
    expect(f.get("c")).toEqual({ streak: "W1", last5: ["W"] });
  });

  it("ignores the current week, playoff games and unscored weeks", () => {
    const f = teamForms([...games, { week: 2, home_team_id: "b", away_team_id: "c", is_playoff: true }], scores, 3);
    expect(f.get("a")?.last5).toEqual(["W", "L"]);
    expect(f.get("b")?.last5).toEqual(["L"]);
  });

  it("records ties", () => {
    const f = teamForms([{ week: 1, home_team_id: "x", away_team_id: "y" }], [{ team_id: "x", week: 1, actual: 50 }, { team_id: "y", week: 1, actual: "50" }], 2);
    expect(f.get("x")?.streak).toBe("T1");
  });
});

describe("gamesBack", () => {
  it("measures distance from the last playoff seed", () => {
    const rows = [
      { id: "a", wins: 8, losses: 2, ties: 0 },
      { id: "b", wins: 6, losses: 4, ties: 0 },
      { id: "c", wins: 5, losses: 5, ties: 0 },
      { id: "d", wins: 3, losses: 7, ties: 0 },
    ];
    const gb = gamesBack(rows, 2);
    expect(gb.get("b")).toBe(0);
    expect(gb.get("c")).toBe(1);
    expect(gb.get("d")).toBe(3);
    expect(gb.get("a")).toBe(-2);
  });

  it("is empty when everyone makes it", () => {
    expect(gamesBack([{ id: "a", wins: 1, losses: 0, ties: 0 }], 4).size).toBe(0);
  });
});
