import { describe, expect, it } from "vitest";
import { fansFor, followedTeams, type FavoriteFan } from "@/lib/team-alerts";

const fans: FavoriteFan[] = [
  { userId: "a", events: ["start", "score", "final"], teams: { nfl: ["CIN"], nba: ["LAL"] } },
  { userId: "b", events: ["final"], teams: { nfl: ["KC"] } },
  { userId: "c", events: ["score"], teams: { nba: ["BOS"] } },
];

describe("favorite-team alerts", () => {
  it("finds fans of either team who want the alert", () => {
    expect(fansFor(fans, { sport: "nfl", home_code: "KC", away_code: "CIN" }, "final")).toEqual(["a", "b"]);
    expect(fansFor(fans, { sport: "nfl", home_code: "KC", away_code: "CIN" }, "score")).toEqual(["a"]);
    expect(fansFor(fans, { sport: "nba", home_code: "KC", away_code: "CIN" }, "score")).toEqual([]);
  });
  it("matches hand-typed codes", () => {
    expect(fansFor([{ userId: "x", events: ["final"], teams: { nfl: [" cin "] } }], { sport: "nfl", home_code: "CIN", away_code: "KC" }, "final")).toEqual(["x"]);
    expect(followedTeams([{ userId: "x", events: [], teams: { nfl: ["c-i,n", ""] } }])).toEqual({ nfl: ["CIN"] });
  });
  it("lists every followed team by sport once", () => {
    expect(followedTeams([...fans, { userId: "d", events: [], teams: { nfl: ["CIN"] } }])).toEqual({ nfl: ["CIN", "KC"], nba: ["LAL", "BOS"] });
  });
});
