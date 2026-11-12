import { describe, expect, it } from "vitest";
import { easternOffset, foldName, foldTeam, importKey, inOrder, overlaps, parseTradeList, pickPlayer, pickTeam, sameMoves } from "../src/lib/trade-import";
import { TRADE_LIST_2026 } from "../src/lib/trade-list-2026";

describe("trade list parsing", () => {
  const { trades, errors } = parseTradeList(TRADE_LIST_2026);
  it("reads every 2026 trade once (Trade Processed only)", () => {
    expect(errors).toEqual([]);
    expect(trades).toHaveLength(24);
  });
  it("puts them oldest first", () => {
    for (let i = 1; i < trades.length; i++) expect(trades[i]!.at >= trades[i - 1]!.at).toBe(true);
    expect(trades[0]!.sides[0]!.gets.map((g) => g.name)).toEqual(["Garrett Wilson", "Harold Fannin Jr."]);
    expect(trades[23]!.sides[0]!.team).toBe("Team HONCH");
  });
  it("uses Eastern time with daylight saving", () => {
    expect(easternOffset(2026, 9, 15, 12, 37)).toBe(4);
    expect(easternOffset(2026, 11, 11, 11, 55)).toBe(5);
    expect(trades[0]!.at).toBe("2026-09-15T16:37:00.000Z");
    expect(trades[23]!.at).toBe("2026-11-11T16:55:00.000Z");
  });
  it("keeps chained deals in order (McBride: 2 g!rls 1 kupp → Touchin Jeantyals → Team HONCH)", () => {
    const steps = trades.filter((t) => t.sides.some((s) => s.gets.some((g) => g.name === "Trey McBride"))).map((t) => t.sides.find((s) => s.gets.some((g) => g.name === "Trey McBride"))!.team);
    expect(steps).toEqual(["2 g!rls 1 kupp", "Touchin Jeantyals", "Team HONCH"]);
  });
  it("reports bad lines instead of skipping them", () => {
    const r = parseTradeList("2026-09-01 10:00 | A: Someone | B: X (NYJ WR)\nnot a trade");
    expect(r.trades).toHaveLength(0);
    expect(r.errors).toHaveLength(2);
  });
  it("same-minute trades keep ESPN's order (newest listed first)", () => {
    const r = parseTradeList("2026-10-01 10:00 | A: P1 (NYJ WR) | B: P2 (NYJ WR)\n2026-10-01 10:00 | A: P3 (NYJ WR) | B: P4 (NYJ WR)");
    expect(inOrder(r.trades).map((t) => t.line)).toEqual([2, 1]);
  });
});

describe("matching", () => {
  const pool = [
    { id: "1", name: "Harold Fannin Jr.", team: "CLE", pos: "TE", rank: 80 },
    { id: "2", name: "Mike Williams", team: "NYJ", pos: "WR", rank: 300 },
    { id: "3", name: "Mike Williams", team: "LAC", pos: "WR", rank: 200 },
    { id: "4", name: "Jayden Daniels", team: "WAS", pos: "QB", rank: 5 },
  ];
  it("folds suffixes, punctuation and emoji", () => {
    expect(foldName("Harold Fannin Jr.")).toBe("harold fannin");
    expect(foldName("D'Andre Swift")).toBe("dandre swift");
    expect(foldTeam("Carson🏆🏆")).toBe("carson");
  });
  it("picks the same name, team and position", () => {
    expect(pickPlayer({ name: "Harold Fannin Jr.", team: "CLE", pos: "TE" }, pool)).toMatchObject({ match: { id: "1" }, sure: true });
    expect(pickPlayer({ name: "Jayden Daniels", team: "WSH", pos: "QB" }, pool)).toMatchObject({ match: { id: "4" }, sure: true });
    expect(pickPlayer({ name: "Mike Williams", team: "NYJ", pos: "WR" }, pool)).toMatchObject({ match: { id: "2" }, sure: true });
  });
  it("asks when two players with the name tie", () => {
    expect(pickPlayer({ name: "Mike Williams", team: "PIT", pos: "WR" }, pool).sure).toBe(false);
    expect(pickPlayer({ name: "Nobody Here", team: "PIT", pos: "WR" }, pool)).toMatchObject({ match: null, sure: false });
  });
  it("matches ESPN team names with emoji", () => {
    expect(pickTeam("Carson🏆🏆", [{ id: "a", name: "Carson🏆🏆" }, { id: "b", name: "Team Ben" }])?.id).toBe("a");
  });
  it("compares deals by player and destination", () => {
    const a = [{ player: "1", from: "x", to: "y" }, { player: "2", from: "y", to: "x" }];
    expect(sameMoves(a, [...a].reverse())).toBe(true);
    expect(overlaps(a, [{ player: "1", from: "x", to: "y" }])).toBe(true);
    expect(importKey(2026, "2026-09-15T16:37:00.000Z", a)).toBe(importKey(2026, "2026-09-15T16:37:00.000Z", [...a].reverse()));
  });
});
