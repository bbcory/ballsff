import { describe, expect, it } from "vitest";
import { currentPlayerHonors } from "./player-honors";
import { easternYear, honorYear, keepFinished, newLeagueYear, offSeason } from "./season-turn";

const at = (iso: string) => new Date(iso);
const DEC31_1859 = at("2026-12-31T18:59:00-05:00");
const DEC31_1901 = at("2026-12-31T19:01:00-05:00");
const JAN1 = at("2027-01-01T00:01:00-05:00");
const FEB28 = at("2027-02-28T23:59:00-05:00");
const MAR1 = at("2027-03-01T00:01:00-05:00");

describe("at New Year nothing changes that is not the sport's own season change", () => {
  it("a new league keeps the year it had on Dec 31 until the sport turns", () => {
    for (const sport of ["nfl", "ncaaf", "nba", "nhl"] as const) {
      for (const when of [DEC31_1859, DEC31_1901, JAN1, FEB28]) expect(newLeagueYear(sport, when)).toBe(2026);
    }
    expect(newLeagueYear("nfl", MAR1)).toBe(2027);
    expect(newLeagueYear("nba", MAR1)).toBe(2026);
    expect(newLeagueYear("nhl", at("2027-06-30T23:59:00-04:00"))).toBe(2026);
    expect(newLeagueYear("nba", at("2027-07-01T00:01:00-04:00"))).toBe(2027);
    expect(newLeagueYear("mlb", DEC31_1901)).toBe(2026);
    expect(newLeagueYear("mlb", JAN1)).toBe(2027);
  });

  it("football honors from last season stay through February", () => {
    const mvp = [{ id: "a", name: "NFL MVP", count: "1x", seasons: ["2025"] }];
    for (const when of [DEC31_1859, DEC31_1901, JAN1, FEB28]) {
      expect(honorYear("nfl", when)).toBe(2026);
      expect(currentPlayerHonors("nfl", mvp, honorYear("nfl", when))).toHaveLength(1);
    }
    expect(honorYear("nfl", MAR1)).toBe(2027);
    expect(honorYear("nba", JAN1)).toBe(2027);
  });

  it("the finished racing season stays until the new one's first start", () => {
    expect(easternYear(DEC31_1901)).toBe(2026);
    expect(easternYear(JAN1)).toBe(2027);
    const starts = ["2027-02-14T19:30:00Z", undefined];
    expect(keepFinished(starts, JAN1.getTime())).toBe(true);
    expect(keepFinished(starts, at("2027-02-15T00:00:00Z").getTime())).toBe(false);
    expect(keepFinished([], JAN1.getTime())).toBe(true);
  });

  it("a source that answers empty in the season does not bring last year back", () => {
    expect(keepFinished([], at("2027-06-15T12:00:00Z").getTime())).toBe(false);
    expect(offSeason(at("2027-03-31T23:00:00-04:00"))).toBe(true);
    expect(offSeason(at("2027-04-01T00:01:00-04:00"))).toBe(false);
  });
});
