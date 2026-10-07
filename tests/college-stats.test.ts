import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../src/integrations/supabase/types";
import { collegeGamePoints } from "../src/lib/college-stats.server";

function client(sport = "ncaaf", error: unknown = null) {
  const results: Record<string, unknown> = {
    leagues: { data: { sport }, error: null },
    league_settings: { data: { scoring_json: { rec: 1, rush_yd: 0, pass_2pt: 50 }, college_json: { teamScoring: { win: 5 } } }, error },
    weekly_fantasy_stats: { data: [
      { asset_id: "player", stats: { rec: 5, rush_yd: 20, pass_2pt: 1 }, weekly_fantasy_assets: { kind: "player" } },
      { asset_id: "team", stats: { win: 1, offensive_td: 2 }, weekly_fantasy_assets: { kind: "team_offense" } },
      { asset_id: "missing", stats: {}, weekly_fantasy_assets: { kind: "player" } },
    ], error: null },
  };
  return { from(table: string) {
    const query = { select() { return query; }, eq() { return query; }, single() { return Promise.resolve(results[table]); }, then(resolve: (value: unknown) => unknown) { return Promise.resolve(results[table]).then(resolve); } };
    return query;
  } } as unknown as SupabaseClient<Database>;
}
describe("college league scoring reads", () => {
  it("applies league-specific player/team weights, excludes NFL conversions and keeps missing stats null", async () => {
    const rows = await collegeGamePoints(client(), "league", "game");
    expect(rows.map((row) => row.points)).toEqual([5, 17, null]);
    expect(rows[2]?.stats).toEqual({});
  });
  it("rejects other sports and failed settings rather than falling back", async () => {
    await expect(collegeGamePoints(client("nfl"), "league", "game")).rejects.toThrow("unavailable");
    await expect(collegeGamePoints(client("ncaaf", { message: "failed" }), "league", "game")).rejects.toThrow("unavailable");
  });
});