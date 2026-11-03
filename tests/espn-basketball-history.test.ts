import { describe, expect, it } from "vitest";
import { confirmedHistoryGames, historyRosterRows, historySeason, historyUrl, historySlots, historyPositions, matchupWeek } from "../src/lib/espn-history";
import { isStarter, optimalScore, careers, type LoreGame } from "../src/lib/league-lore";
import { goatLadder } from "../src/lib/goat-ladder";

const source = { sport: "nba" as const, espnId: "1004722371", season: 2026, teams: {} };
describe("football-equivalent ESPN basketball history", () => {
  it("imports published matchup points without adding the same daily totals twice", () => {
    const game = { matchupPeriodId: 1, winner: "HOME", home: { teamId: 1, totalPoints: 1343, pointsByScoringPeriod: { 1: 1000, 2: 343 } }, away: { teamId: 9, totalPoints: 1000 } };
    expect(confirmedHistoryGames({ schedule: [game, { ...game, winner: "UNDECIDED" }] })).toEqual([{ week: 1, home: 1, away: 9, hp: 1343, ap: 1000, playoff: false }]);
  });
  it("imports only the selected day's athlete and ignores another matchup's stale roster", () => {
    const side = { teamId: 1, pointsByScoringPeriod: { 6: 38 }, rosterForCurrentScoringPeriod: { entries: [{ playerId: 5104157, lineupSlotId: 5, playerPoolEntry: { appliedStatTotal: 38, player: { fullName: "Guard", defaultPositionId: 1 } } }] } };
    const data = { schedule: [{ matchupPeriodId: 1, home: side }, { matchupPeriodId: 2, home: { ...side, pointsByScoringPeriod: { 7: 100 }, rosterForCurrentScoringPeriod: { entries: [{ ...side.rosterForCurrentScoringPeriod.entries[0], playerPoolEntry: { appliedStatTotal: 999 } }] } } }] };
    const rows = historyRosterRows(source, "league", 2026, 6, data, data);
    expect(rows).toHaveLength(1); expect(rows[0]?.points).toBe(38); expect(rows[0]?.player_espn_id).toBe("5104157"); expect(rows[0]?.matchup_week).toBe(1);
  });
  it("selects the basketball league and ending-year provider season", () => {
    expect(historyUrl(source, 2026, "view=mTeam")).toBe("https://lm-api-reads.fantasy.espn.com/apis/v3/games/fba/seasons/2027/segments/0/leagues/1004722371?view=mTeam");
    expect(historySeason(source, 2024)).toBe(2023);
    expect(historyUrl({ ...source, sport: "nfl", espnId: "1275383238" }, 2026, "view=mTeam")).toContain("ffl/seasons/2026/");
  });
  it("keeps daily scoring period 6 in fantasy matchup week 1, not week 6", () => {
    expect(matchupWeek({ schedule: [{ matchupPeriodId: 1, home: { pointsByScoringPeriod: { 1: 38, 6: 125 } } }, { matchupPeriodId: 2, home: { pointsByScoringPeriod: { 7: 45 } } }] }, 6)).toBe(1);
    expect(matchupWeek({ schedule: [] }, 6)).toBeNull();
  });
  it("uses basketball positions and treats ESPN bench and IR as non-starters", () => {
    expect(historySlots("nba")[12]).toBe("BE"); expect(historyPositions("nba")[5]).toBe("C");
    expect(isStarter("BN")).toBe(false); expect(isStarter("BE")).toBe(false); expect(isStarter("IR")).toBe(false);
    expect(optimalScore(["G", "F", "UTIL"], [{ player: "1", pos: "PG", pts: 38 }, { player: "2", pos: "SF", pts: 40 }, { player: "3", pos: "C", pts: 50 }])).toBe(128);
  });
  it("feeds imported basketball championships and all-time records to the shared GOAT ladder", () => {
    const games: LoreGame[] = [
      { id: "1", season: 2025, week: 1, homeId: "a", awayId: "b", homePts: 1343, awayPts: 1000, playoff: false, box: true },
      { id: "2", season: 2025, week: 23, homeId: "a", awayId: "b", homePts: 1500, awayPts: 1400, playoff: true, box: true },
    ];
    expect(careers(games).find((c) => c.team === "a")?.titles).toEqual([2025]);
    const rows = [1, 2].flatMap((period) => [{ season: 2025, week: 1, period, team: "a", player: "1", name: "Guard", pos: "PG", slot: "G", pts: 40 }, { season: 2025, week: 1, period, team: "a", player: "2", name: "Bench", pos: "PG", slot: "BE", pts: 20 }]);
    const ladder = goatLadder(games, rows, [], []);
    expect(ladder.find((r) => r.team === "a")?.titles).toBe(1);
    expect(ladder.find((r) => r.team === "a")?.coaching).toBe(100);
    expect(ladder.find((r) => r.team === "a")?.tradeNet).toBeNull();
  });
});