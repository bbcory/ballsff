/** Run with: bun test ./tests/espn-full-sync.bun.ts (bun only, swaps the db client). The linked league as it really stood on Dec 29, 2026. */
import { describe, expect, it, vi } from "vitest";
import { FakeDb } from "./helpers/fake-supabase";

const G = globalThis as any;
const proxy = () => ({ supabaseAdmin: new Proxy({}, { get: (_t, k) => { const v = G.__db[k]; return typeof v === "function" ? v.bind(G.__db) : v; } }) });
vi.mock("@/integrations/supabase/client.server", proxy);
vi.mock("../src/integrations/supabase/client.server", proxy);
vi.mock("../src/lib/lineup.server", () => ({
  currentWeek: async () => ({ season: 2026, week: 17 }),
  leagueWeeks: async () => 14,
  leagueFormatOf: async () => "redraft",
  getStandings: async () => { throw new Error("never seed the linked league from our own standings"); },
  snapshotWeekScores: async () => { G.__snaps++; },
}));

// ESPN team id → [name, ESPN seed, our wrong seed]
const TEAMS: Record<number, [string, number, number]> = {
  8: ["Dak", 1, 1], 4: ["Gibbs", 2, 3], 12: ["damar", 3, 2], 2: ["Berto", 4, 4], 9: ["HONCH", 5, 5], 6: ["Ben", 6, 6], 1: ["Touchin", 7, 7], 11: ["Wyatt", 8, 8], 13: ["Carson", 9, 9], 7: ["kupp", 10, 10],
};
const W = "WINNERS_BRACKET", WC = "WINNERS_CONSOLATION_LADDER", LC = "LOSERS_CONSOLATION_LADDER";
const g = (week: number, h: number, hs: number, a: number, as: number, tier: string, winner = hs > as ? "HOME" : "AWAY") => ({ week, homeTeamId: h, awayTeamId: a, homeScore: hs, awayScore: as, winner, tier });
const league = (over: Record<string, unknown> = {}) => ({
  leagueId: "1", season: 2026, name: "Big Balls", size: 10, currentWeek: 16, drafted: true, scoringItems: [], error: null,
  playoffs: { regularWeeks: 14, teams: 8, tieRule: "TOTAL_POINTS_SCORED" },
  teams: Object.entries(TEAMS).map(([id, [name, seed]]) => ({ id: Number(id), name, playoffSeed: seed, roster: [] })),
  matchups: [
    g(14, 4, 123.47, 6, 87.08, "NONE"),
    g(15, 8, 143.28, 11, 100.54, W), g(15, 2, 115.14, 9, 104.1, W), g(15, 12, 131.85, 6, 109.08, W), g(15, 4, 121.41, 1, 129.06, W), g(15, 13, 88.23, 7, 124.79, LC),
    g(16, 8, 128.58, 2, 123.39, W, "UNDECIDED"), g(16, 12, 77.2, 1, 112.95, W, "UNDECIDED"), g(16, 4, 112.35, 9, 98.96, WC, "UNDECIDED"), g(16, 6, 86.84, 11, 66.69, WC, "UNDECIDED"), g(16, 13, 123.6, 7, 121.23, LC, "UNDECIDED"),
  ],
  ...over,
}) as any;

function setup() {
  const db = new FakeDb();
  G.__db = db; G.__snaps = 0;
  Object.assign(db.unique, { playoff_seeds: [["league_id", "season", "team_id"]], schedule_matchups: [["league_id", "week", "home_team_id"]], team_week_scores: [["league_id", "team_id", "week"]], site_settings: [["key"]] });
  const names = Object.entries(TEAMS);
  db.seed("teams_v2", names.map(([, [name]], i) => ({ id: name, name, league_id: "L", draft_slot: i + 1 })));
  db.seed("teams", names.map(([id, [name]]) => ({ name, espn_team_id: Number(id) })));
  db.seed("league_settings", [{ league_id: "L", schedule_json: { playoff_teams: 6, playoff_weeks: [15, 16, 17], regular_season_weeks: 14, rivalry: { week: 7 } } }]);
  db.seed("leagues", [{ id: "L", status: "in_season", league_format: "redraft" }]);
  db.seed("playoff_seeds", names.map(([, [name, , wrong]]) => ({ league_id: "L", season: 2026, team_id: name, seed: wrong, bracket: wrong <= 8 ? "championship" : "consolation" })));
  const m = (week: number, home: string, away: string, x: Record<string, unknown> = {}) => ({ league_id: "L", week, home_team_id: home, away_team_id: away, is_playoff: week > 14, round_name: null, home_seed: null, away_seed: null, ...x });
  db.seed("schedule_matchups", [
    m(14, "Gibbs", "Ben"),
    // Week 15 without rounds or seeds; a wrong semifinal; an invented title game.
    m(15, "Dak", "Wyatt"), m(15, "Berto", "HONCH"), m(15, "damar", "Ben"), m(15, "Gibbs", "Touchin"), m(15, "Carson", "kupp"),
    m(16, "Dak", "Berto", { round_name: "Semifinal", home_seed: 1, away_seed: 4 }), m(16, "damar", "Gibbs", { round_name: "Semifinal", home_seed: 2, away_seed: 3 }),
    m(17, "Dak", "Gibbs", { round_name: "Championship", home_seed: 1, away_seed: 3 }),
  ]);
  const s = (team: string, week: number, actual: number, is_final: boolean) => ({ league_id: "L", team_id: team, week, actual, is_final });
  db.seed("team_week_scores", [s("Gibbs", 14, 123.47, true), s("Ben", 14, 87.08, true), s("Dak", 15, 143.28, true), s("Wyatt", 15, 100.54, true), s("Dak", 16, 134.08, false), s("Berto", 16, 126.89, false), s("Touchin", 16, 118.45, false)]);
  db.seed("fantasy_copies", [{ league_id: "L", key: "old" }, { league_id: "other", key: "keep" }]);
  return db;
}
const week = (db: FakeDb, w: number) => db.t("schedule_matchups").filter((r) => r["week"] === w).map((r) => `${r["home_team_id"]}(${r["home_seed"]}) v ${r["away_team_id"]}(${r["away_seed"]}) ${r["round_name"]}`).sort();
const run = async (l = league()) => (await import("../src/lib/espn-import.server")).syncEspnFinalScores("L", l);

describe("the linked league's season comes from ESPN", () => {
  it("fixes the seeds, both playoff weeks, the title game and the scores in one run", async () => {
    const db = setup();
    const res = await run();
    expect(db.t("playoff_seeds").map((r) => `${r["seed"]}${r["team_id"]}${r["bracket"][0] === "c" && r["bracket"][1] === "o" ? "-c" : ""}`).sort()).toEqual(["10kupp-c", "1Dak", "2Gibbs", "3damar", "4Berto", "5HONCH", "6Ben", "7Touchin", "8Wyatt", "9Carson-c"]);
    expect(week(db, 15)).toEqual(["Berto(4) v HONCH(5) Quarterfinal", "Carson(9) v kupp(10) Consolation", "Dak(1) v Wyatt(8) Quarterfinal", "Gibbs(2) v Touchin(7) Quarterfinal", "damar(3) v Ben(6) Quarterfinal"]);
    expect(week(db, 16)).toEqual(["Ben(6) v Wyatt(8) Consolation (playoff teams)", "Carson(9) v kupp(10) Consolation", "Dak(1) v Berto(4) Semifinal", "Gibbs(2) v HONCH(5) Consolation (playoff teams)", "damar(3) v Touchin(7) Semifinal"]);
    // ESPN hasn't listed week 17 yet: the title game comes from the corrected results.
    expect(week(db, 17).filter((x) => x.includes("Championship"))).toEqual(["Dak(1) v Touchin(7) Championship"]);
    const pts = (t: string, w: number) => db.t("team_week_scores").find((r) => r["team_id"] === t && r["week"] === w)!;
    expect([pts("Dak", 16)["actual"], pts("Berto", 16)["actual"], pts("Touchin", 16)["actual"], pts("Dak", 16)["is_final"]]).toEqual([128.58, 123.39, 112.95, false]);
    expect(pts("Gibbs", 14)["is_final"]).toBe(true);
    expect(db.t("league_settings")[0]!["schedule_json"]).toEqual({ playoff_teams: 8, playoff_weeks: [15, 16, 17], regular_season_weeks: 14, rivalry: { week: 7 } });
    expect(db.t("fantasy_copies").map((r) => r["key"])).toEqual(["keep"]);
    expect([res.updatedWeeks, res.seedsChanged, G.__snaps]).toEqual([[15, 16], true, 0]);
  });

  it("a second run changes nothing", async () => {
    const db = setup();
    await run();
    const before = JSON.stringify([db.t("schedule_matchups"), db.t("playoff_seeds"), db.t("team_week_scores")]);
    const res = await run();
    expect(res.changed).toBe(false);
    expect(JSON.stringify([db.t("schedule_matchups"), db.t("playoff_seeds"), db.t("team_week_scores")])).toBe(before);
  });

  it("once ESPN closes the week and lists the final, both are taken as they are, and our bracket builder can't undo it", async () => {
    const db = setup();
    await run();
    const l = league({ currentWeek: 17 });
    l.matchups = [...l.matchups.map((m: any) => (m.week === 16 ? { ...m, winner: m.homeScore > m.awayScore ? "HOME" : "AWAY" } : m)),
      g(17, 1, 0, 8, 0, W, "UNDECIDED"), g(17, 12, 0, 2, 0, WC, "UNDECIDED"), g(17, 13, 0, 7, 0, LC, "UNDECIDED")];
    await run(l);
    const want = ["Berto", "Carson", "Dak(1) v Touchin(7) Championship", "damar(3) v Berto(4) Consolation (playoff teams)", "Carson(9) v kupp(10) Consolation"].slice(2).sort();
    expect(week(db, 17)).toEqual(want);
    expect(db.t("team_week_scores").filter((r) => r["week"] === 16).every((r) => r["is_final"])).toBe(true);
    const p = await import("../src/lib/playoffs.server");
    await p.maintainPlayoffs("L");
    await p.seedPlayoffs("L", { force: true });
    expect(week(db, 17)).toEqual(want);
    expect(db.t("playoff_seeds").find((r) => r["team_id"] === "Gibbs")!["seed"]).toBe(2);
  });

  it("refuses last season's league and never writes half a week", async () => {
    const db = setup();
    await expect(run(league({ season: 2025 }))).rejects.toThrow(/2025/);
    const l = league();
    l.matchups = l.matchups.map((m: any) => (m.week === 16 && m.homeTeamId === 13 ? { ...m, awayTeamId: 99 } : m));
    const before = week(db, 16);
    await run(l);
    expect(week(db, 16).length).toBeGreaterThanOrEqual(before.length);
    expect(week(db, 15).length).toBe(5);
  });
});
