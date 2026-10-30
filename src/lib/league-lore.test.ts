import { describe, expect, it } from "vitest";
import { draftGrades, headToHead, noTradeRecords, optimalScore, recordBook, seasonTrophies, streaks, tradesFromRosters, type LoreGame, type LoreRosterRow } from "./league-lore";

const g = (season: number, week: number, h: string, a: string, hp: number, ap: number, playoff = false): LoreGame => ({ id: `${season}-${week}-${h}-${a}`, season, week, homeId: h, awayId: a, homePts: hp, awayPts: ap, playoff, box: true });

describe("league lore", () => {
  it("champion is the winner of the lone final-week playoff game", () => {
    const games = [g(2024, 1, "A", "B", 100, 90), g(2024, 15, "A", "B", 110, 120, true), g(2024, 15, "C", "D", 1, 2, true), g(2024, 16, "B", "C", 130, 100, true)];
    const t = seasonTrophies(games, 2024);
    expect(t.champion).toBe("B");
    expect(t.runnerUp).toBe("C");
  });

  it("no champion when the final week has several games (season unfinished)", () => {
    expect(seasonTrophies([g(2024, 15, "A", "B", 1, 2, true), g(2024, 15, "C", "D", 1, 2, true)], 2024).champion).toBeNull();
  });

  it("streaks run across seasons", () => {
    const s = streaks([g(2023, 13, "A", "B", 2, 1), g(2024, 1, "A", "B", 2, 1), g(2024, 2, "A", "C", 2, 1)]);
    expect(s.find((x) => x.team === "A" && x.kind === "W")?.len).toBe(3);
  });

  it("head to head counts both orientations", () => {
    const h = headToHead([g(2023, 1, "A", "B", 10, 5), g(2024, 2, "B", "A", 10, 5)], "A", "B");
    expect([h.aw, h.bw]).toEqual([1, 1]);
  });

  it("optimal score fills flex with the best leftover", () => {
    expect(optimalScore(["RB", "FLEX"], [{ player: "1", pos: "RB", pts: 10 }, { player: "2", pos: "WR", pts: 8 }, { player: "3", pos: "QB", pts: 30 }])).toBe(18);
  });

  it("rebuilds a two-way trade and replays the no-trade record", () => {
    const row = (week: number, team: string, player: string, pts: number, slot = "RB"): LoreRosterRow => ({ season: 2024, week, team, player, name: player, pos: "RB", slot, pts });
    const rows = [row(1, "A", "x", 5), row(1, "B", "y", 20), row(2, "A", "y", 30), row(2, "B", "x", 1)];
    const trades = tradesFromRosters(rows, 2024);
    expect(trades).toHaveLength(1);
    // Week 2 actual: A 30 beats B 1. Without the trade A has x (1) and B has y (30): B wins.
    const rec = noTradeRecords([g(2024, 2, "A", "B", 30, 1)], rows, trades, 2024);
    expect(rec.find((r) => r.team === "A")).toMatchObject({ aw: 1, w: 0, l: 1 });
  });
  it("draft grades skip kickers and defenses and count QBs at 70%", () => {
    const pk = (overall: number, player: string, pos: string) => ({ season: 2024, overall, round: overall, team: "A", player, name: player, pos });
    const picks = [pk(1, "qb", "QB"), pk(2, "rb", "RB"), pk(3, "k", "K"), pk(4, "dst", "D/ST")];
    const rw = (player: string, pos: string, pts: number) => ({ season: 2024, week: 1, team: "A", player, name: player, pos, slot: pos === "QB" ? "QB" : "RB", pts });
    const d = draftGrades(picks as never, [rw("qb", "QB", 120), rw("rb", "RB", 100), rw("k", "K", 500), rw("dst", "D/ST", 500)] as never, 2024);
    expect(d.picks.filter((p) => p.skip).map((p) => p.player)).toEqual(["k", "dst"]);
    expect(d.picks.find((p) => p.player === "rb")!.value).toBe(1);
  });
  it("record book can list far beyond the top five", () => {
    const games = Array.from({ length: 30 }, (_, i) => g(2024, i + 1, "A", "B", 100 + i, 90));
    const r = recordBook(games, 25);
    expect(r.highs).toHaveLength(25);
    expect(r.blowouts).toHaveLength(25);
    expect(r.highs[0]!.pts).toBe(129);
  });
});
