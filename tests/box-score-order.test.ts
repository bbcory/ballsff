import { describe, expect, it } from "vitest";

import { boxScoreFallbackColumn, orderBasketballColumns, orderBoxScoreRows } from "../src/lib/box-score-order";
import { graphicFilename, playerForGraphic, statHasValue } from "../src/lib/box-score-graphic";

const row = (athleteId: string, values: string[]) => ({ athleteId, values });

describe("box score player order", () => {
  it("football categories sort by their main stat, not BB Score", () => {
    const rows = [row("a", ["5", "48", "0"]), row("b", ["7", "112", "1"]), row("c", ["3", "61", "0"])];
    const ordered = orderBoxScoreRows(rows, ["REC", "YDS", "TD"], "Receiving", "nfl", [
      { athleteId: "a", score: 95 },
      { athleteId: "b", score: 60 },
      { athleteId: "c", score: 70 },
    ]);
    expect(ordered.map((item) => item.athleteId)).toEqual(["b", "c", "a"]);
    const rush = [row("a", ["12", "40", "1"]), row("b", ["18", "95", "0"])];
    expect(orderBoxScoreRows(rush, ["CAR", "YDS", "TD"], "Rushing", "nfl", []).map((r) => r.athleteId)).toEqual(["b", "a"]);
    const def = [row("a", ["4", "3", "1"]), row("b", ["9", "6", "0"])];
    expect(orderBoxScoreRows(def, ["TOT", "SOLO", "SACKS"], "Defensive", "nfl", []).map((r) => r.athleteId)).toEqual(["b", "a"]);
  });

  it("ties on yards fall to touchdowns, then BB Score", () => {
    const rows = [row("a", ["4", "60", "0"]), row("b", ["4", "60", "1"]), row("c", ["4", "60", "0"])];
    const ordered = orderBoxScoreRows(rows, ["REC", "YDS", "TD"], "Receiving", "nfl", [{ athleteId: "c", score: 80 }, { athleteId: "a", score: 50 }]);
    expect(ordered.map((item) => item.athleteId)).toEqual(["b", "c", "a"]);
  });

  it("basketball sorts by minutes, then points", () => {
    const rows = [row("a", ["22", "30"]), row("b", ["38", "12"]), row("c", ["31:30", "8"]), row("d", ["22", "31"])];
    expect(orderBoxScoreRows(rows, ["MIN", "PTS"], "Game", "nba", []).map((item) => item.athleteId)).toEqual(["b", "c", "d", "a"]);
  });

  it("baseball and hockey keep the feed order (batting order, lines)", () => {
    const rows = [row("a", ["0"]), row("b", ["3"]), row("c", ["1"])];
    expect(orderBoxScoreRows(rows, ["H"], "Batting", "mlb", [{ athleteId: "b", score: 99 }]).map((r) => r.athleteId)).toEqual(["a", "b", "c"]);
    expect(orderBoxScoreRows(rows, ["G"], "Skaters", "nhl", []).map((r) => r.athleteId)).toEqual(["a", "b", "c"]);
  });

  it("uses a section's primary production stat", () => {
    expect(boxScoreFallbackColumn("nfl", "Passing", ["C/ATT", "YDS", "TD"])).toBe(1);
    const rows = [row("a", ["14/20", "180"]), row("b", ["18/25", "265"])];
    expect(orderBoxScoreRows(rows, ["C/ATT", "YDS"], "Passing", "nfl", []).map((item) => item.athleteId)).toEqual(["b", "a"]);
  });

  it("preserves feed order when everything ties", () => {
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
