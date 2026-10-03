import { describe, expect, it } from "vitest";

import { boxScoreFallbackColumn, orderBoxScoreRows } from "../src/lib/box-score-order";

const row = (athleteId: string, values: string[]) => ({ athleteId, values });

describe("box score player order", () => {
  it("puts graded players in descending BB Score order", () => {
    const rows = [row("a", ["18"]), row("b", ["35"]), row("c", ["28"])];
    const ordered = orderBoxScoreRows(rows, ["PTS"], "Game", "nba", [
      { athleteId: "a", score: 71.2 },
      { athleteId: "b", score: 65 },
      { athleteId: "c", score: 89.4 },
    ]);
    expect(ordered.map((item) => item.athleteId)).toEqual(["c", "a", "b"]);
  });

  it("keeps missing grades below graded players and sorts them by minutes", () => {
    const rows = [row("a", ["22", "30"]), row("b", ["38", "12"]), row("c", ["31:30", "8"])];
    const ordered = orderBoxScoreRows(rows, ["MIN", "PTS"], "Game", "nba", [{ athleteId: "a", score: 50 }]);
    expect(ordered.map((item) => item.athleteId)).toEqual(["a", "b", "c"]);
  });

  it("uses a section's primary production stat outside minute sports", () => {
    expect(boxScoreFallbackColumn("nfl", "Passing", ["C/ATT", "YDS", "TD"])).toBe(1);
    const rows = [row("a", ["14/20", "180"]), row("b", ["18/25", "265"])];
    expect(orderBoxScoreRows(rows, ["C/ATT", "YDS"], "Passing", "nfl", []).map((item) => item.athleteId)).toEqual(["b", "a"]);
  });

  it("preserves feed order when scores and fallback values tie", () => {
    const rows = [row("a", ["12"]), row("b", ["12"]), row("c", ["12"])];
    expect(orderBoxScoreRows(rows, ["PTS"], "Game", "nba", []).map((item) => item.athleteId)).toEqual(["a", "b", "c"]);
  });
});