import { describe, expect, it } from "vitest";

import { isFootballOffseason, isMockSeason, sportsInSeason } from "./offseason";

const d = (s: string) => new Date(`${s}T12:00:00Z`);

describe("off-season", () => {
  it("knows when football is dark", () => {
    expect(isFootballOffseason(d("2026-02-10"))).toBe(false); // Super Bowl window
    expect(isFootballOffseason(d("2026-02-20"))).toBe(true);
    expect(isFootballOffseason(d("2026-07-04"))).toBe(true);
    expect(isFootballOffseason(d("2026-09-15"))).toBe(false);
    expect(isFootballOffseason(d("2026-11-01"), "complete")).toBe(true);
  });

  it("lists the sports in season", () => {
    expect(sportsInSeason(d("2026-04-15"))).toEqual(["nba", "nhl", "mlb"]);
    expect(sportsInSeason(d("2026-08-01"))).toEqual(["mlb"]);
  });

  it("pushes mocks in the summer", () => {
    expect(isMockSeason(d("2026-07-01"))).toBe(true);
    expect(isMockSeason(d("2026-03-01"))).toBe(false);
  });
});
