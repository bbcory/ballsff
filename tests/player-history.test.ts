import { describe, expect, it } from "vitest";
import { averages, filterGames, headToHead, presetRange, type HistoryGame } from "@/lib/player-history";

const g = (id: string, season: number, oppId: string, stats: Record<string, string>, extra: Partial<HistoryGame> = {}): HistoryGame => ({
  id, date: `${season}-01-01`, season, post: false, home: true, result: "W", score: "", teamId: "MIN", team: "MIN", oppId, opp: oppId, oppName: oppId, oppLogo: "", stats, ...extra,
});
const h = { labels: ["FG", "FG%", "PTS"], names: ["fg", "fieldGoalPct", "points"] };

describe("player history", () => {
  const games = [
    g("1", 2019, "OKC", { fg: "10-20", fieldGoalPct: "50.0", points: "30" }),
    g("2", 2021, "OKC", { fg: "5-20", fieldGoalPct: "25.0", points: "12" }),
    g("3", 2024, "DEN", { fg: "8-10", fieldGoalPct: "80.0", points: "20" }, { post: true }),
  ];
  it("custom range 2021–2024 keeps only those seasons", () => {
    expect(filterGames(games, { from: 2021, to: 2024 }).map((x) => x.id)).toEqual(["2", "3"]);
  });
  it("'since 2019' vs one team", () => {
    expect(filterGames(games, { from: 2019, oppId: "OKC" })).toHaveLength(2);
  });
  it("shooting % is recomputed from makes and attempts, not averaged", () => {
    const fg = averages(h, games.slice(0, 2)).find((a) => a.name === "fieldGoalPct")!;
    expect(fg.display).toBe("37.5");
  });
  it("last 5 seasons ends at the latest season", () => {
    expect(presetRange([2018, 2020, 2024], "last5")).toEqual({ from: 2020, to: 2024 });
  });
  it("head to head only counts games on opposite teams", () => {
    const b = [g("1", 2019, "MIN", {}, { teamId: "OKC" }), g("2", 2021, "X", {}, { teamId: "MIN" })];
    expect(headToHead(games, b).map((p) => p.a.id)).toEqual(["1"]);
  });
});

import { opponentRanks } from "@/lib/player-history";
describe("opponent ranks", () => {
  it("ranks an opponent among all teams faced, best first", () => {
    const gs = [
      g("1", 2024, "OKC", { points: "30" }),
      g("2", 2024, "DEN", { points: "20" }),
      g("3", 2024, "LAL", { points: "25" }),
    ];
    const r = opponentRanks({ labels: ["PTS"], names: ["points"] }, gs, "LAL", ["points"]);
    expect(r["points"]).toEqual({ rank: 2, of: 3 });
  });
});
