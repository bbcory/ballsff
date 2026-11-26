import { describe, expect, it } from "vitest";

import { ordinal, seasonLabel, standingsView, teamSpots, type ViewGroup } from "./standings-views";

const t = (code: string, wins: number, losses: number) => ({ code, name: code, wins, losses, ties: 0, otLosses: 0, winPct: wins / (wins + losses) });
const groups: ViewGroup[] = [
  { group: "AFC North", parent: "AFC", teams: [t("BAL", 9, 2), t("CIN", 7, 4)] },
  { group: "AFC East", parent: "AFC", teams: [t("BUF", 10, 1), t("MIA", 3, 8)] },
  { group: "NFC North", parent: "NFC", teams: [t("DET", 8, 3), t("GB", 6, 5)] },
];

describe("standings views", () => {
  it("groups by conference and sorts by record", () => {
    const conf = standingsView(groups, "conference", "nfl");
    expect(conf.map((g) => g.group)).toEqual(["AFC", "NFC"]);
    expect(conf[0]!.teams.map((x) => x.code)).toEqual(["BUF", "BAL", "CIN", "MIA"]);
  });
  it("lists the whole league in one table", () => {
    const all = standingsView(groups, "league", "nfl", "NFL");
    expect(all).toHaveLength(1);
    expect(all[0]!.teams.map((x) => x.code)).toEqual(["BUF", "BAL", "DET", "CIN", "GB", "MIA"]);
  });
  it("finds a team's spot in each", () => {
    const s = teamSpots(groups, "cin", "nfl");
    expect(s.division).toEqual({ rank: 2, of: 2, name: "AFC North" });
    expect(s.conference).toEqual({ rank: 3, of: 4, name: "AFC" });
    expect(s.league?.rank).toBe(4);
  });
  it("labels", () => {
    expect(ordinal(1)).toBe("1st");
    expect(ordinal(12)).toBe("12th");
    expect(ordinal(23)).toBe("23rd");
    expect(seasonLabel("nba", 2026)).toBe("2025-26");
    expect(seasonLabel("nfl", 2026)).toBe("2026");
  });
});
