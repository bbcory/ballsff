import { describe, expect, it } from "vitest";
import { buildSnapshotText, lineupLine, num, ordinal, playerLine, type SnapshotInput } from "./league-snapshot";

const input = (): SnapshotInput => ({
  builtAt: new Date("2026-11-30T09:52:00Z"),
  league: { name: "Big Balls Dynasty", sport: "NFL", format: "Dynasty · Superflex", teamCount: 2, rules: ["Lineup: QB, RB x2"] },
  season: 2026,
  week: 13,
  forTeam: "Chasin Flowers",
  forManager: "Cory",
  note: "rebuilding, need RBs",
  teams: [
    {
      id: "b", name: "Fat Balls", manager: "Sam", mine: false, seed: 1, record: "9-3", pointsFor: 1402.14, pointsAgainst: 1200, playoffSpot: true,
      players: [{ name: "Bijan Robinson", pos: "RB", team: "ATL", age: 24, slot: "start", slotLabel: "RB", value: 9100, valueRank: 1, ppg: 22.4, games: 12, proj: 21 }],
      picks: [],
    },
    {
      id: "a", name: "Chasin Flowers", manager: "Cory", mine: true, seed: 9, record: "4-8", pointsFor: 1201.4, pointsAgainst: 1300, playoffSpot: false,
      players: [
        { name: "Lamar Jackson", pos: "QB", team: "BAL", age: 29, slot: "start", slotLabel: "QB", value: 7800, valueRank: 3, ppg: 20.1, games: 8, proj: 22.5 },
        { name: "Saquon Barkley", pos: "RB", team: "PHI", age: 29, slot: "bench", value: 2400, ppg: 9.1, games: 9, injury: "Q" },
        { name: "Jordan Tyson", pos: "WR", team: "NO", age: 22, slot: "taxi", yearsExp: 0, value: 3100, ppg: null, games: 0, injury: "Active" },
        { name: "Hurt Guy", pos: "WR", team: "FA", age: null, slot: "ir", value: null },
      ],
      picks: ["2027 1st (own, proj 1.03)"],
      outlook: "rebuild · 9th of 12 now",
      thisWeek: "vs Fat Balls",
      schedule: ["W14 Fat Balls"],
    },
  ],
  race: { how: "Lowest max points picks first.", quick: false, rows: [{ pick: 1, team: "Chasin Flowers", record: "4-8", value: "1,412.6", gap: "", first: 31, top3: 80, miss: null, left: 3, inPlayoffSpot: false, ifOut: null }] },
  trades: [{ date: "Nov 24", text: "A got X; B got Y" }],
  draft: { title: "STARTUP DRAFT (2026)", picks: [{ pick: "1.03", team: "Chasin Flowers", player: "Ja'Marr Chase (WR, CIN)", now: "value 9,800 (WR1), still on this team" }] },
  moves: [{ date: "Nov 25", text: "Chasin Flowers added Z (WR, NYJ)" }],
  legend: ["value = dynasty value"],
  missing: ["schedule"],
});

describe("league snapshot", () => {
  it("is one block of text with every section", () => {
    const text = buildSnapshotText(input());
    for (const s of ["BB SPORTS LEAGUE SNAPSHOT", "## HOW TO READ THIS", "## LEAGUE RULES", "## STANDINGS", "## RACE TO THE 1.01", "## ROSTERS", "## TRADES THIS SEASON", "## STARTUP DRAFT (2026)", "1.03 Chasin Flowers — Ja'Marr Chase (WR, CIN) · now: value 9,800", "## RECENT ADDS AND DROPS", "END OF SNAPSHOT"]) {
      expect(text).toContain(s);
    }
    expect(text).toContain("My note: rebuilding, need RBs");
    expect(text).toContain("couldn't load): schedule");
    expect(text).toContain("week 13 of the 2026 season");
  });

  it("puts your team first in the rosters and marks it", () => {
    const text = buildSnapshotText(input());
    const rosters = text.slice(text.indexOf("## ROSTERS"));
    expect(rosters.indexOf("Chasin Flowers (YOU)")).toBeLessThan(rosters.indexOf("Fat Balls"));
    // Standings stay in seed order.
    const standings = text.slice(text.indexOf("## STANDINGS"), text.indexOf("## RACE"));
    expect(standings.indexOf("1. Fat Balls")).toBeLessThan(standings.indexOf("9. Chasin Flowers"));
  });

  it("groups by roster spot and drops empty fields", () => {
    const text = buildSnapshotText(input());
    expect(text).toContain("Starters (1):");
    expect(text).toContain("Bench (1):");
    expect(text).toContain("IR (1):");
    expect(text).toContain("Taxi squad (1):");
    const tyson = text.split("\n").find((l) => l.includes("Jordan Tyson"))!;
    expect(tyson).toContain("rookie");
    expect(tyson).not.toContain("pts/g");
    expect(tyson).not.toContain("ACTIVE");
    const hurt = text.split("\n").find((l) => l.includes("Hurt Guy"))!;
    expect(hurt).not.toContain("value");
    expect(hurt).not.toContain("null");
  });

  it("formats a player line", () => {
    expect(playerLine({ name: "Lamar Jackson", pos: "QB", team: "BAL", age: 29, slot: "start", slotLabel: "QB", value: 7800, valueRank: 3, ppg: 20.12, games: 8, proj: 22.5, injury: "q" }))
      .toBe("  QB   Lamar Jackson (QB, BAL, 29) | value 7,800 (QB3) | 20.1 pts/g in 8 | proj 22.5 | Q");
  });

  it("never prints undefined or NaN", () => {
    const text = buildSnapshotText({ ...input(), race: null, trades: [], moves: [], note: null, forTeam: null });
    expect(text).not.toMatch(/undefined|NaN|null/);
    expect(text).not.toContain("## RACE");
    expect(text).not.toContain("## TRADES");
  });

  it("helpers", () => {
    expect(num(1402.14)).toBe("1,402.1");
    expect(num(null)).toBe("—");
    expect(ordinal(1)).toBe("1st");
    expect(ordinal(12)).toBe("12th");
    expect(ordinal(23)).toBe("23rd");
    expect(lineupLine([{ slot: "QB", count: 1 }, { slot: "RB", count: 2 }, { slot: "SUPERFLEX", count: 1 }, { slot: "BN", count: 10 }, { slot: "IR", count: 3 }]))
      .toBe("QB, RB x2, Superflex · Bench 10 · IR 3");
  });
});
