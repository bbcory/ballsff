import { describe, expect, it } from "vitest";

import { sameLeaguePlaceholder, setScopeLeague, setScopeSport } from "@/lib/league-scope";

const NFL_NEWS = { items: [{ id: "1", headline: "NFL headline" }] };
const NBA_KEY = ["news", "breaking", "nba", 8] as const;
const NFL_KEY = ["news", "breaking", "nfl", 8] as const;

describe("sameLeaguePlaceholder sport scoping", () => {
  it("drops the previous sport's news when the league on screen is a different sport", () => {
    setScopeLeague("league-nfl", ["league-nfl", "league-nba"]);
    setScopeSport("nfl");
    expect(sameLeaguePlaceholder(NFL_NEWS, { queryKey: NBA_KEY })).toBeUndefined();
  });

  it("keeps the previous screen when the sport matches", () => {
    setScopeSport("nfl");
    expect(sameLeaguePlaceholder(NFL_NEWS, { queryKey: NFL_KEY })).toBe(NFL_NEWS);
  });

  it("still keeps sport-free keys regardless of the current sport", () => {
    setScopeSport("nba");
    expect(sameLeaguePlaceholder(NFL_NEWS, { queryKey: ["some", "other"] })).toBe(NFL_NEWS);
  });
});

describe("sameLeaguePlaceholder on public sport screens", () => {
  const NFL_SLATE = { games: [{ id: "jax-bal" }] };
  it("never shows the previous sport's scores while another sport loads", () => {
    setScopeLeague("league-nfl", ["league-nfl"]);
    setScopeSport("nfl");
    expect(sameLeaguePlaceholder(NFL_SLATE, { queryKey: ["scoreboard", "nfl", "", ""] })).toBeUndefined();
    expect(sameLeaguePlaceholder(NFL_SLATE, { queryKey: ["game-days", "nfl", "", "2026-11"] })).toBeUndefined();
    expect(sameLeaguePlaceholder(NFL_SLATE, { queryKey: ["player-stats", "ncaaw", "123"] })).toBeUndefined();
  });
  it("knows every covered sport, not just the big five", () => {
    setScopeSport("nfl");
    expect(sameLeaguePlaceholder(NFL_NEWS, { queryKey: ["news", "breaking", "ncaaw", 8] })).toBeUndefined();
    expect(sameLeaguePlaceholder(NFL_NEWS, { queryKey: ["news", "breaking", "soccer", 8] })).toBeUndefined();
  });
  it("still keeps the fantasy week on screen while the next week loads", () => {
    setScopeLeague("league-nfl", ["league-nfl"]);
    setScopeSport("nfl");
    expect(sameLeaguePlaceholder(NFL_SLATE, { queryKey: ["engine", "scoreboard", "league-nfl", 9] })).toBe(NFL_SLATE);
  });
});
