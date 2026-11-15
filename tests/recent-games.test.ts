import { describe, expect, it } from "vitest";
import { currentSeasonGames, gameLine, recentGames, seasonBBAverage } from "../src/lib/recent-games";
import type { HistoryGame } from "../src/lib/player-history";

const G = (o: Partial<HistoryGame> & { stats: Record<string, string> }): HistoryGame => ({
  id: "1", date: "2026-11-09T18:00Z", season: 2026, post: false, home: true, result: "W", score: "27-20",
  teamId: "8", team: "DET", oppId: "17", opp: "NE", oppName: "Patriots", oppLogo: "", ...o,
});

describe("recent performances", () => {
  it("RB line is total yards, touchdowns and catches", () => {
    const g = G({ stats: { rushingYards: "92", receivingYards: "19", rushingTouchdowns: "1", receivingTouchdowns: "0", receptions: "3" } });
    expect(gameLine("nfl", g, "RB").map((b) => `${b.value} ${b.label}`)).toEqual(["111 yds", "1 td", "3 rec"]);
  });
  it("QB and NBA lines", () => {
    const qb = G({ stats: { passingYards: "301", passingTouchdowns: "2", rushingTouchdowns: "1", interceptions: "1" } });
    expect(gameLine("nfl", qb, "QB").map((b) => b.value)).toEqual(["301", "3", "1"]);
    const nba = G({ stats: { points: "31", totalRebounds: "8", assists: "11" } });
    expect(gameLine("nba", nba).map((b) => b.label)).toEqual(["pts", "reb", "ast"]);
  });
  it("keeps only this season's games played, newest first", () => {
    const games = [
      G({ id: "a", season: 2025, date: "2025-12-01", stats: { rushingYards: "50" } }),
      G({ id: "b", date: "2026-10-01", stats: { rushingYards: "80" } }),
      G({ id: "c", date: "2026-11-01", stats: { rushingYards: "0" } }),
      G({ id: "d", date: "2026-11-08", stats: { rushingYards: "120" } }),
    ];
    expect(currentSeasonGames(games).map((g) => g.id)).toEqual(["b", "d"]);
    const rows = recentGames("nfl", games, "RB");
    expect(rows.map((r) => r.id)).toEqual(["d", "b"]);
    expect(rows[0]!.bb).not.toBeNull();
    expect(seasonBBAverage(rows)).not.toBeNull();
  });
});
