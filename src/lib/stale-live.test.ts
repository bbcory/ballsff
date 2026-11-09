import { describe, expect, it } from "vitest";

import { abandonedLive, staleBoards, type StaleLiveRow } from "./stale-live";

const row = (sport: string, competition: string | null, game_date: string, external_id: string): StaleLiveRow => ({ sport, competition, game_date, external_id });

describe("staleBoards", () => {
  it("reads each sport + league + day once, oldest first", () => {
    const rows = [
      row("soccer", "esp.1", "2026-11-08", "a"),
      row("soccer", "esp.1", "2026-11-08", "b"),
      row("ncaaf", "fcs", "2026-11-07", "c"),
      row("nba", null, "2026-11-08", "d"),
    ];
    expect(staleBoards(rows, 10)).toEqual([
      { sport: "ncaaf", competition: "fcs", date: "2026-11-07" },
      { sport: "soccer", competition: "esp.1", date: "2026-11-08" },
      { sport: "nba", competition: "", date: "2026-11-08" },
    ]);
  });

  it("stops at the limit", () => {
    const rows = [row("nba", "", "2026-11-01", "a"), row("nba", "", "2026-11-02", "b"), row("nba", "", "2026-11-03", "c")];
    expect(staleBoards(rows, 2).map((t) => t.date)).toEqual(["2026-11-01", "2026-11-02"]);
  });
});

describe("abandonedLive", () => {
  it("only drops games from two or more days ago", () => {
    const rows = [row("nba", "", "2026-11-09", "today"), row("nba", "", "2026-11-08", "yesterday"), row("nba", "", "2026-11-07", "old")];
    expect(abandonedLive(rows, "2026-11-09").map((r) => r.external_id)).toEqual(["old"]);
  });
});
