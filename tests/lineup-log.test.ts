import { describe, expect, it } from "vitest";
import { lineupMoves, logKey, logRows, moveText } from "../src/lib/lineup-log";

describe("lineup change log", () => {
  const before = [{ slot: "QB", playerId: "q" }, { slot: "WR", playerId: "a" }, { slot: "FLEX", playerId: "f" }, { slot: "BN", playerId: "b" }, { slot: "BN", playerId: "c" }, { slot: "IR", playerId: null }, { slot: "BN", playerId: "x" }];
  it("writes down only the players whose spot changed", () => {
    const after = [{ slot: "QB", playerId: "q" }, { slot: "WR", playerId: "b" }, { slot: "FLEX", playerId: "a" }, { slot: "BN", playerId: "c" }, { slot: "BN", playerId: "x" }, { slot: "IR", playerId: "f" }, { slot: "BN", playerId: null }];
    const moves = lineupMoves(before, after);
    expect(moves).toEqual([{ playerId: "a", from: "WR", to: "FLEX" }, { playerId: "b", from: "BN", to: "WR" }, { playerId: "f", from: "FLEX", to: "IR" }]);
    expect(moves.map((m) => moveText(m, m.playerId.toUpperCase()))).toEqual(["A moved from WR to FLEX", "B started at WR", "F to IR (was at FLEX)"]);
    expect(lineupMoves(before, before)).toEqual([]);
  });
  it("words every kind of move", () => {
    expect(moveText({ playerId: "p", from: "WR", to: "BN" }, "Tee Higgins")).toBe("Tee Higgins benched (was at WR)");
    expect(moveText({ playerId: "p", from: "IR", to: "BN" }, "P")).toBe("P off IR, to the bench");
    expect(moveText({ playerId: "p", from: "IR", to: "RB" }, "P")).toBe("P off IR, starting at RB");
    expect(moveText({ playerId: "p", from: "BN", to: "IR" }, "P")).toBe("P to IR (was on the bench)");
    expect(moveText({ playerId: "p", from: null, to: "BN" }, "P")).toBe("P added to the bench");
    expect(moveText({ playerId: "p", from: "TE", to: null }, "P")).toBe("P taken out of TE");
    expect(moveText({ playerId: "p", from: "BN", to: null }, "P")).toBe("P removed from the bench");
    expect(moveText({ playerId: "p", from: null, to: "K" }, "P")).toBe("P started at K");
  });
  it("keys sort by week then time, and rows come newest first with names", () => {
    expect(logKey("L", 9, 1000, "ab") < logKey("L", 13, 5, "ab")).toBe(true);
    expect(logKey("L", 13, 5, "ab") < logKey("L", 13, 6, "aa")).toBe(true);
    const rows = logRows([
      { at: "2026-12-04T10:00:00Z", leagueId: "L", teamId: "t1", week: 13, by: "u1", source: "best", moves: [{ playerId: "b", from: "BN", to: "WR" }] },
      { at: "2026-12-04T12:00:00Z", leagueId: "L", teamId: "t1", week: 13, by: null, source: "espn", moves: [{ playerId: "b", from: "WR", to: "BN" }] },
    ], { team: new Map([["t1", "Rylee's Team"]]), user: new Map([["u1", "Cory"]]), player: new Map([["b", "Sam Bench"]]) });
    expect(rows.map((r) => [r.who, r.label, r.lines[0]])).toEqual([
      ["The app", "ESPN sync (copied the lineup from ESPN)", "Sam Bench benched (was at WR)"],
      ["Cory", "Commissioner: set best lineup", "Sam Bench started at WR"],
    ]);
  });
});
