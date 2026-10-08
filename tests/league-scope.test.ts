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
