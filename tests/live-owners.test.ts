import { describe, expect, it } from "vitest";
import { liveOwnerLeagues, ownersForPlay } from "@/lib/live-owners";

describe("who has him (live feed)", () => {
  it("only this season's real leagues count", () => {
    const leagues = [
      { id: "dyn", status: "active", season_year: 2026, is_test_league: false, league_format: "dynasty" },
      { id: "dyn-practice", status: "active", season_year: 2026, is_test_league: true, league_format: "dynasty" },
      { id: "dyn-2025", status: "active", season_year: 2025, is_test_league: false, league_format: "dynasty" },
      { id: "old", status: "archived", season_year: 2026, is_test_league: false, league_format: "redraft" },
      { id: "playoff-not-started", status: "lobby", season_year: 2026, is_test_league: false, league_format: "playoff" },
      { id: "playoff-live", status: "active", season_year: 2026, is_test_league: false, league_format: "playoff" },
    ];
    expect(liveOwnerLeagues(leagues, 2026).map((l) => l.id)).toEqual(["dyn", "playoff-live"]);
  });
  it("keeps every owner when the ESPN id belongs to one player record", () => {
    const o = [{ playerId: "a", playerTeam: "DET", team: "Jaidan" }, { playerId: "a", playerTeam: "DET", team: "Carson" }];
    expect(ownersForPlay(o, "DET")).toBe(o);
    expect(ownersForPlay(undefined, "DET")).toBeUndefined();
  });
  it("two records sharing one ESPN id: keeps the one on the play's team, else shows nobody", () => {
    const o = [{ playerId: "amon", playerTeam: "DET", team: "Cory" }, { playerId: "other", playerTeam: "WAS", team: "Jaidan" }];
    expect(ownersForPlay(o, "DET").map((x) => x.team)).toEqual(["Cory"]);
    expect(ownersForPlay(o, "WSH").map((x) => x.team)).toEqual(["Jaidan"]);
    expect(ownersForPlay(o, "KC")).toEqual([]);
  });
});
