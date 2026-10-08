import { describe, expect, it } from "vitest";

import { boxScoreFallbackColumn, orderBasketballColumns, orderBoxScoreRows } from "../src/lib/box-score-order";
import { graphicFilename, playerForGraphic, statHasValue } from "../src/lib/box-score-graphic";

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

describe("basketball box score column order", () => {
  it("orders production stats, then shooting, then turnovers last", () => {
    // The exact column order the ESPN feed delivers for basketball.
    const order = orderBasketballColumns(["MIN", "FG", "3PT", "FT", "OREB", "DREB", "REB", "AST", "STL", "BLK", "TO", "+/-", "PTS"]);
    const columns = order.map((index) => ["MIN", "FG", "3PT", "FT", "OREB", "DREB", "REB", "AST", "STL", "BLK", "TO", "+/-", "PTS"][index]);
    expect(columns).toEqual(["MIN", "PTS", "REB", "AST", "STL", "BLK", "FG", "3PT", "FT", "OREB", "DREB", "+/-", "TO"]);
  });

  it("groups shooting percentages with the shooting stats", () => {
    const order = orderBasketballColumns(["FG", "FG%", "3PT", "3P%", "FT", "FT%", "REB", "PTS", "TO"]);
    const columns = order.map((index) => ["FG", "FG%", "3PT", "3P%", "FT", "FT%", "REB", "PTS", "TO"][index]);
    expect(columns).toEqual(["PTS", "REB", "FG", "FG%", "3PT", "3P%", "FT", "FT%", "TO"]);
  });

  it("keeps unknown columns after the known ones in feed order", () => {
    const order = orderBasketballColumns(["MIN", "PTS", "PF", "REB", "TO"]);
    const columns = order.map((index) => ["MIN", "PTS", "PF", "REB", "TO"][index]);
    expect(columns).toEqual(["MIN", "PTS", "REB", "TO", "PF"]);
  });
});

describe("box score share graphics", () => {
  it("merges sport-specific categories and omits empty stats", () => {
    const tables = [
      { team: "OKC", title: "Game", columns: ["MIN", "PTS", "REB", "AST", "STL", "BLK"], rows: [{ athleteId: "sga", name: "Shai Gilgeous-Alexander", detail: "G", headshot: "", values: ["36", "34", "7", "8", "0", "2"] }] },
      { team: "OKC", title: "Shooting", columns: ["FG", "FG%", "3PT"], rows: [{ athleteId: "sga", name: "Shai Gilgeous-Alexander", detail: "G", headshot: "", values: ["12-21", "57.1%", "0-0"] }] },
    ];
    const player = playerForGraphic("nba", tables, "sga");
    expect(player?.stats.map((stat) => stat.label)).toEqual(["PTS", "REB", "AST", "BLK", "FG%", "FG"]);
  });

  it("recognizes zero and unavailable values", () => {
    expect(statHasValue("0")).toBe(false);
    expect(statHasValue("0-0")).toBe(false);
    expect(statHasValue("–")).toBe(false);
    expect(statHasValue("2")).toBe(true);
  });

  it("creates a portable filename", () => {
    expect(graphicFilename("player", "401234", "Shai Gilgeous-Alexander")).toBe("bb-sports-401234-shai-gilgeous-alexander.png");
  });

  it("labels repeated football stats by category", () => {
    const player = playerForGraphic("nfl", [
      { team: "BUF", title: "Passing", columns: ["YDS", "TD"], rows: [{ athleteId: "a", name: "Josh Allen", detail: "QB", headshot: "", values: ["240", "2"] }] },
      { team: "BUF", title: "Rushing", columns: ["YDS", "TD"], rows: [{ athleteId: "a", name: "Josh Allen", detail: "QB", headshot: "", values: ["48", "1"] }] },
    ], "a");
    expect(player?.stats.map((stat) => stat.label)).toContain("PASS YDS");
    expect(player?.stats.map((stat) => stat.label)).toContain("RUSH YDS");
  });
});
describe("share graphic repeated labels", () => {
  it("never mangles unknown group names into stat labels", () => {
    const player = playerForGraphic("nfl", [
      { team: "ATL", title: "Atlanta", columns: ["YDS", "AVG"], rows: [{ athleteId: "b", name: "Brian Robinson Jr.", detail: "RB", headshot: "", values: ["62", "4.4"] }] },
      { team: "ATL", title: "Rushing", columns: ["YDS", "LONG"], rows: [{ athleteId: "b", name: "Brian Robinson Jr.", detail: "RB", headshot: "", values: ["62", "11"] }] },
    ], "b");
    const labels = player?.stats.map((stat) => stat.label) ?? [];
    expect(labels.some((label) => label.startsWith("ATLAN"))).toBe(false);
    expect(new Set(labels).size).toBe(labels.length);
  });
});
