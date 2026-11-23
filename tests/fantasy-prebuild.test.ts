import { describe, expect, it } from "vitest";
import { pickCopies, type Row } from "@/lib/fantasy-prebuild";

const now = Date.parse("2026-11-23T18:30:00Z");
const row = (over: Partial<Row>): Row => ({ key: "k", league_id: "nfl1", kind: "teamweek", team_id: "t", week: 12, built_at: new Date(now - 10_000).toISOString(), live: false, ...over });
const sports: Record<string, string> = { nfl1: "nfl", nba1: "nba", nhl1: "nhl" };
const weeks: Record<string, number> = { nfl1: 12, nba1: 5, nhl1: 7 };
const base = { now, sportOf: (id: string) => sports[id], currentWeekOf: (id: string) => weeks[id] };

describe("pickCopies", () => {
  it("keeps each sport group to its own leagues", () => {
    const rows = [row({ league_id: "nfl1" }), row({ league_id: "nba1", week: 5 }), row({ league_id: "nhl1", week: 7 })];
    expect(pickCopies(rows, { ...base, group: "nfl", targeted: true }).map((r) => r.league_id)).toEqual(["nfl1"]);
    expect(pickCopies(rows, { ...base, group: "daily", targeted: true }).map((r) => r.league_id)).toEqual(["nba1", "nhl1"]);
  });
  it("skips past weeks but keeps this-week matchups", () => {
    const rows = [row({ week: 11 }), row({ week: 12 }), row({ kind: "matchup", week: null })];
    expect(pickCopies(rows, { ...base, group: "nfl", targeted: true }).map((r) => r.week)).toEqual([12, null]);
  });
  it("on a sweep, refreshes copies built during games or more than a minute ago", () => {
    const rows = [
      row({ key: "fresh-quiet", live: false }),
      row({ key: "live", live: true }),
      row({ key: "old-quiet", built_at: new Date(now - 120_000).toISOString() }),
    ];
    expect(pickCopies(rows, { ...base, group: "nfl", targeted: false }).map((r) => r.key)).toEqual(["live", "old-quiet"]);
  });
  it("on a targeted run, rebuilds every matching copy regardless of age", () => {
    expect(pickCopies([row({ key: "fresh-quiet" })], { ...base, group: "nfl", targeted: true }).map((r) => r.key)).toEqual(["fresh-quiet"]);
  });
  it("leaves out leagues whose sport is unknown", () => {
    expect(pickCopies([row({ league_id: "gone" })], { ...base, group: "nfl", targeted: true })).toEqual([]);
  });
});
