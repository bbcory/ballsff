import { describe, expect, it } from "vitest";
import { sleeperPickMoves, sleeperScoring, sleeperSettings, sleeperSlots, sleeperTeams } from "../src/lib/sleeper-import";

describe("Sleeper import mapping", () => {
  it("lineup spots: counts, superflex, IR, and IDP left out", () => {
    const { slots, dropped } = sleeperSlots(["QB", "RB", "RB", "WR", "WR", "TE", "FLEX", "FLEX", "SUPER_FLEX", "DL", "LB", "BN", "BN", "BN"], 3);
    expect(slots).toEqual([{ slot: "QB", count: 1 }, { slot: "RB", count: 2 }, { slot: "WR", count: 2 }, { slot: "TE", count: 1 }, { slot: "FLEX", count: 2 }, { slot: "SUPERFLEX", count: 1 }, { slot: "BN", count: 3 }, { slot: "IR", count: 3 }]);
    expect(dropped).toEqual(["DL", "LB"]);
  });
  it("scoring: plain PPR keeps its preset, TE premium and bonuses become custom", () => {
    expect(sleeperScoring({ rec: 1, pass_td: 4, pass_yd: 0.04 }).preset).toBe("ppr");
    expect(sleeperScoring({ rec: 0.5 }).preset).toBe("half_ppr");
    const te = sleeperScoring({ rec: 1, bonus_rec_te: 0.5, pass_td: 6, bonus_rush_yd_100: 3, rush_fd: 0.5 });
    expect(te.preset).toBe("custom");
    expect(te.rec_te_bonus).toBe(0.5);
    expect(te.pass_td).toBe(6);
    expect(te.bonus_rush_100).toBe(3);
    expect(te.rush_fd).toBe(0.5);
  });
  it("settings: dynasty, taxi, FAAB, playoffs and the median game", () => {
    const { settings, notes } = sleeperSettings({ name: "Big League", total_rosters: 12, roster_positions: ["QB", "RB", "WR", "TE", "FLEX", "BN"], scoring_settings: { rec: 1 }, settings: { type: 2, taxi_slots: 4, taxi_years: 2, waiver_type: 2, waiver_budget: 200, playoff_week_start: 15, playoff_teams: 6, draft_rounds: 4, league_average_match: 1, reserve_slots: 2 } });
    expect(settings.format).toBe("dynasty");
    expect(settings.teamCount).toBe(12);
    expect(settings.dynasty.taxiEnabled).toBe(true);
    expect(settings.dynasty.taxiSize).toBe(4);
    expect(settings.dynasty.taxiMaxYears).toBe(2);
    expect(settings.waivers).toMatchObject({ type: "faab", faab_budget: 200 });
    expect(settings.schedule).toMatchObject({ regular_season_weeks: 14, playoff_teams: 6, playoff_weeks: [15, 16, 17], median_game: true });
    expect(notes).toEqual([]);
  });
  it("a redraft league has no taxi, and an 18-team league is flagged", () => {
    const { settings, notes } = sleeperSettings({ name: "x", total_rosters: 18, settings: { type: 0, taxi_slots: 3 } });
    expect(settings.format).toBe("redraft");
    expect(settings.dynasty.taxiEnabled).toBe(false);
    expect(settings.teamCount).toBe(16);
    expect(notes[0]).toContain("18");
  });
  it("teams: the importer's roster comes first, names fall back sensibly", () => {
    const teams = sleeperTeams(
      [{ roster_id: 1, owner_id: "u1", players: [] }, { roster_id: 2, owner_id: "u2", players: [] }, { roster_id: 3, owner_id: null, players: [] }],
      [{ user_id: "u1", display_name: "rylee" }, { user_id: "u2", display_name: "cory", metadata: { team_name: "Chasin Flowers" } }],
      "u2",
    );
    expect(teams).toEqual([{ rosterId: 2, name: "Chasin Flowers", owner: "cory" }, { rosterId: 1, name: "rylee", owner: "rylee" }, { rosterId: 3, name: "Team 3", owner: "" }]);
  });
  it("traded picks: only real moves in seasons and rounds the league has", () => {
    const moves = sleeperPickMoves([{ season: "2027", round: 1, roster_id: 3, owner_id: 5 }, { season: "2027", round: 2, roster_id: 4, owner_id: 4 }, { season: "2026", round: 1, roster_id: 1, owner_id: 2 }, { season: "2028", round: 7, roster_id: 1, owner_id: 2 }], [2027, 2028], 4);
    expect(moves).toEqual([{ season: 2027, round: 1, from: 3, to: 5 }]);
  });
});
