/**
 * Run with: bun test ./tests/projection-shadow-run.bun.ts (bun only, like the draft sim).
 * The real projection rebuild on an in-memory database: a quarterback named the starter in the
 * news, a player held out until a later week, numbers frozen at kickoff, and the no-Sleeper shadow
 * saved beside the live projection and graded.
 */
import { describe, expect, it, vi } from "vitest";
import { FakeDb } from "./helpers/fake-supabase";

const G = globalThis as any;
const proxy = () => ({ supabaseAdmin: new Proxy({}, { get: (_t, k) => { const db = G.__db; const v = db[k]; return typeof v === "function" ? v.bind(db) : v; } }) });
vi.mock("@/integrations/supabase/client.server", proxy);
vi.mock("../src/integrations/supabase/client.server", proxy);
vi.mock("../src/lib/matchup-grade.server", () => ({ GRADE_POSITIONS: ["QB", "RB", "WR", "TE", "K", "DEF"], getGradeTable: async () => ({ allowed: () => null }) }));
vi.mock("../src/lib/odds.server", () => ({ oddsByTeam: async () => new Map() }));
vi.mock("../src/lib/weather.server", () => ({ weatherByTeam: async () => new Map() }));
vi.mock("../src/lib/pbp-context.server", () => ({ loadPbpContext: async () => null }));
vi.mock("../src/lib/pff-access.server", () => ({ pffPublic: async () => false }));
vi.mock("../src/lib/player-value.server", () => ({ seasonContextRates: async () => new Map() }));
vi.mock("../src/lib/lab-cache.server", () => ({ durableFeed: async () => G.__depth ?? [] }));
vi.mock("../src/lib/lineup.server", () => ({ currentWeek: async () => ({ season: 2026, week: 13 }) }));

const S = 2026, W = 13;
const hours = (n: number) => new Date(Date.now() + n * 3600_000).toISOString();
const qbGame = { pass_att: 34, pass_cmp: 22, pass_yd: 250, pass_td: 1.5, pass_int: 0.5, rush_att: 3, rush_yd: 12, off_snp: 65 };
const wrGame = { rec_tgt: 9, rec: 6, rec_yd: 82, rec_td: 0.5, off_snp: 55 };

function setup() {
  const db = new FakeDb();
  db.unique["lab_cache"] = [["key"]];
  db.unique["site_settings"] = [["key"]];
  db.unique["player_projections_app"] = [["player_id", "season", "week"]];
  db.unique["projection_accuracy_runs"] = [["season", "week", "source"]];
  G.__db = db;
  G.__depth = [["CLE", ["watson", "sanders"]]];
  const player = (id: string, position: string, nfl_team: string, proj_ppr: number) => ({ id, full_name: id, position, nfl_team, proj_ppr, injury_status: "", is_fantasy: true, is_active: true, espn_id: `e-${id}` });
  db.seed("nfl_players", [
    player("watson", "QB", "CLE", 255), player("sanders", "QB", "CLE", 40),
    player("daniels", "QB", "WAS", 300), player("wr1", "WR", "CLE", 200), player("aiyuk", "WR", "WAS", 180), player("wr2", "WR", "WAS", 170),
  ]);
  db.seed("nfl_games", [
    { season: S, week: W, home_team: "CLE", away_team: "SF", status: "pre", kickoff: hours(100) },
    { season: S, week: W, home_team: "WAS", away_team: "DEN", status: "pre", kickoff: hours(104) },
  ]);
  db.seed("nfl_games", [9, 10, 11, 12].map((week) => ({ season: S, week, home_team: "CLE", away_team: "WAS", status: "post", kickoff: hours(-24 * 7 * (W - week)) })));
  const stats: any[] = [];
  for (const week of [9, 10, 11, 12]) {
    stats.push({ player_id: "watson", season: S, week, season_type: "regular", stats_json: qbGame, pts_ppr: 16 });
    stats.push({ player_id: "daniels", season: S, week, season_type: "regular", stats_json: qbGame, pts_ppr: 18 });
    stats.push({ player_id: "wr1", season: S, week, season_type: "regular", stats_json: wrGame, pts_ppr: 17 });
    stats.push({ player_id: "wr2", season: S, week, season_type: "regular", stats_json: wrGame, pts_ppr: 17 });
  }
  db.seed("player_stats", stats);
  // Sleeper's weekly numbers, posted before the team named Sanders: Watson still priced as the starter.
  db.seed("player_projections", [
    { player_id: "watson", season: S, week: W, proj_ppr: 15 },
    { player_id: "sanders", season: S, week: W, proj_ppr: 1.5 },
    { player_id: "daniels", season: S, week: W, proj_ppr: 19 },
    { player_id: "wr1", season: S, week: W, proj_ppr: 14 },
    { player_id: "wr2", season: S, week: W, proj_ppr: 13 },
    { player_id: "aiyuk", season: S, week: W, proj_ppr: 6 },
  ]);
  db.seed("site_settings", [
    { key: "projection_factors", value: { flags: { qbSwitch: false } } },
    {
      key: "news_calls",
      value: {
        backfilled: hours(-1),
        starters: { CLE: { id: "sanders", at: hours(-20), headline: "Browns name Shedeur Sanders starter" } },
        holds: { aiyuk: { until: 14, season: S, at: hours(-48), headline: "Aiyuk won't play until at least Week 14" } },
      },
    },
  ]);
  return db;
}
const app = (db: FakeDb, id: string) => Number(db.t("player_projections_app").find((r) => r.player_id === id && r.week === W)?.points_ppr ?? -1);
const shadow = (db: FakeDb) => db.t("lab_cache").find((r) => r.key === `proj-shadow:v1:${S}:${W}`)?.payload as { rows: Record<string, number>; replay: boolean } | undefined;
const v2 = (db: FakeDb) => db.t("lab_cache").find((r) => r.key === `proj-shadow2:v1:${S}:${W}`)?.payload as { rows: Record<string, number>; replay: boolean; flags: Array<{ id: string; kind: string }>; gate: string | null; sigs: Record<string, string> } | undefined;

describe("projection rebuild with news calls and the shadow model", async () => {
  const proj = await import("../src/lib/projection.server");

  it("projects the named starter as the starter and holds a player out until his week", async () => {
    const db = setup();
    await proj.rebuildProjections(S, W);
    expect(app(db, "sanders")).toBeGreaterThan(9);
    expect(app(db, "watson")).toBeLessThan(3);
    expect(app(db, "aiyuk")).toBe(0);
    expect(app(db, "wr1")).toBeGreaterThan(9);
  });

  it("without the news call the market's starter stands", async () => {
    const db = setup();
    db.t("site_settings").find((r) => r.key === "news_calls")!.value = { backfilled: hours(-1), starters: {}, holds: {} };
    await new Promise((r) => setTimeout(r, 0));
    const calls = await import("../src/lib/news-calls.server");
    await calls.loadNewsCalls(true);
    await proj.rebuildProjections(S, W);
    expect(app(db, "watson")).toBeGreaterThan(9);
    expect(app(db, "sanders")).toBeLessThan(3);
    // Sleeper gave Aiyuk 6 and nothing holds him out now, so he is projected again.
    expect(app(db, "aiyuk")).toBeGreaterThan(0);
  });

  it("saves the shadow beside it: a real number for a regular with Sleeper switched off", async () => {
    const db = setup();
    await (await import("../src/lib/news-calls.server")).loadNewsCalls(true);
    await proj.rebuildProjections(S, W);
    const s = shadow(db)!;
    expect(s.replay).toBe(false);
    expect(s.rows["wr1"]).toBeGreaterThan(9);
    expect(s.rows["sanders"]).toBeGreaterThan(9);
    expect(s.rows["watson"]).toBeLessThan(3);
    expect(s.rows["aiyuk"]).toBe(0);
    // The shadow didn't just copy Sleeper: change Sleeper's number and the shadow stays put.
    db.t("player_projections").find((r) => r.player_id === "wr2")!.proj_ppr = 30;
    const before = s.rows["wr2"];
    await proj.rebuildProjections(S, W);
    expect(shadow(db)!.rows["wr2"]).toBe(before);
    expect(app(db, "wr2")).toBeGreaterThan(20);
  });

  it("keeps a game's numbers once it has kicked off", async () => {
    const db = setup();
    await (await import("../src/lib/news-calls.server")).loadNewsCalls(true);
    await proj.rebuildProjections(S, W);
    const liveBefore = app(db, "wr1"), shadowBefore = shadow(db)!.rows["wr1"], otherBefore = app(db, "wr2");
    db.t("nfl_games").find((g) => g.home_team === "CLE")!.status = "in";
    db.t("nfl_players").find((p) => p.id === "wr1")!.injury_status = "Out"; // hurt in the game
    db.t("player_projections").find((r) => r.player_id === "wr2")!.proj_ppr = 22;
    await proj.rebuildProjections(S, W);
    expect(app(db, "wr1")).toBe(liveBefore);
    expect(shadow(db)!.rows["wr1"]).toBe(shadowBefore);
    // A team that hasn't played yet still updates.
    expect(app(db, "wr2")).toBeGreaterThan(otherBefore);
  });

  it("grades the shadow next to the live model and Sleeper", async () => {
    const db = setup();
    await (await import("../src/lib/news-calls.server")).loadNewsCalls(true);
    await proj.rebuildProjections(S, W);
    db.seed("player_stats", [
      { player_id: "wr1", season: S, week: W, season_type: "regular", stats_json: wrGame, pts_ppr: 18 },
      { player_id: "wr2", season: S, week: W, season_type: "regular", stats_json: wrGame, pts_ppr: 9 },
      { player_id: "sanders", season: S, week: W, season_type: "regular", stats_json: qbGame, pts_ppr: 14 },
    ]);
    const sh = await import("../src/lib/projection-shadow.server");
    const out = await sh.gradeShadow(S, [W], new Set());
    expect(out.graded).toEqual([W]);
    const sources = db.t("projection_accuracy_runs").map((r) => r.source).sort();
    expect(sources).toEqual(["cmp:app", "cmp:sleeper", "cmp:v1", "cmp:v2"]);
    const summary = await sh.readShadowSummary(S);
    expect(summary.weeks).toHaveLength(1);
    expect(summary.weeks[0]!.sampleSize).toBe(3);
    expect(summary.totals?.weeks).toBe(1);
    // Where it misses: a by-position line, its biggest misses with names, and the version running.
    expect(summary.byPosition.map((p) => p.position).sort()).toEqual(["QB", "WR"]);
    expect(summary.misses?.rows[0]?.name).toBeTruthy();
    expect(summary.version).toBe("td-2");
    // The saved week keeps each player's number before the correction, and his position.
    expect(v2(db)!.raw["wr1"]).toBeGreaterThan(0);
    expect(v2(db)!.pos["wr1"]).toBe("WR");
  });

  it("rebuilds a replay made by older maths before grading it, and leaves it out until then", async () => {
    const db = setup();
    await (await import("../src/lib/news-calls.server")).loadNewsCalls(true);
    const sh = await import("../src/lib/projection-shadow.server");
    // A replay saved by td-1, with no rebuilds left this run: not graded, listed as waiting.
    const key = `proj-shadow2:v1:${S}:${W}`;
    db.seed("lab_cache", [
      { key, payload: { season: S, week: W, builtAt: "2026-11-01T00:00:00Z", replay: true, rows: { wr1: 1 }, teams: { wr1: "CLE" }, version: "td-1" }, built_at: "2026-11-01T00:00:00Z" },
      { key: `proj-shadow:v1:${S}:${W}`, payload: { season: S, week: W, builtAt: "2026-11-01T00:00:00Z", replay: true, rows: { wr1: 1 }, teams: { wr1: "CLE" } }, built_at: "2026-11-01T00:00:00Z" },
    ]);
    db.seed("player_stats", [{ player_id: "wr1", season: S, week: W, season_type: "regular", stats_json: wrGame, pts_ppr: 18 }]);
    expect((await sh.readTopDown(S, W))!.version).toBe("td-1");
    // gradeShadow rebuilds it (oldest first, within the per-run limit) with the current version.
    const out = await sh.gradeShadow(S, [W], new Set());
    expect(out.replayed).toEqual([W]);
    expect((await sh.readTopDown(S, W))!.version).toBe("td-2");
  });

  it("version 2: the team adds up, the named starter starts, a held player is out, numbers freeze at kickoff", async () => {
    const db = setup();
    await (await import("../src/lib/news-calls.server")).loadNewsCalls(true);
    await proj.rebuildProjections(S, W);
    const a = v2(db)!;
    expect(a.replay).toBe(false);
    expect(a.gate).toBeNull();
    expect(a.rows["sanders"]).toBeGreaterThan(9);
    expect(a.rows["watson"]).toBe(0);
    expect(a.rows["aiyuk"]).toBe(0);
    expect(a.rows["wr1"]).toBeGreaterThan(9);
    expect(a.rows["wr1"]).toBeLessThan(26);
    expect(a.sigs["wr1"]).toBeTruthy();
    const before = a.rows["wr1"];
    db.t("nfl_games").find((g) => g.home_team === "CLE" && g.week === W)!.status = "in";
    db.t("nfl_players").find((p) => p.id === "wr1")!.injury_status = "Out";
    await proj.rebuildProjections(S, W);
    expect(v2(db)!.rows["wr1"]).toBe(before);
  });

  it("version 2 refuses a rebuild when last week's stats are missing and keeps the numbers it had", async () => {
    const db = setup();
    await (await import("../src/lib/news-calls.server")).loadNewsCalls(true);
    await proj.rebuildProjections(S, W);
    const before = { ...v2(db)!.rows };
    // The stats feed loses last week for everyone.
    db.tables["player_stats"] = db.t("player_stats").filter((r) => r.week !== 12);
    // Enough teams for the gate to judge: four more finished games last week.
    db.seed("nfl_games", ["A", "C", "E", "G"].map((t, i) => ({ season: S, week: 12, home_team: t, away_team: ["B", "D", "F", "H"][i], status: "post", kickoff: hours(-200) })));
    await proj.rebuildProjections(S, W);
    const after = v2(db)!;
    expect(after.gate).toContain("stats are missing");
    expect(after.rows).toEqual(before);
    expect(after.flags[0]!.kind).toBe("gate");
  });

  it("reads return weeks and named starters out of the news, old items included the first time", async () => {
    const db = setup();
    db.tables["site_settings"] = db.t("site_settings").filter((r) => r.key !== "news_calls");
    db.seed("news_items", [
      { headline: "Commanders' Brandon Aiyuk won't play until at least Week 14", summary: "", player_ids: ["aiyuk"], published_at: hours(-90) },
      { headline: "Brandon Aiyuk and Shedeur Sanders trade jerseys in Week 15 charity event", summary: "", player_ids: ["aiyuk", "sanders"], published_at: hours(-30) },
    ]);
    const calls = await import("../src/lib/news-calls.server");
    const names = new Map([["aiyuk", "brandon aiyuk"], ["sanders", "shedeur sanders"], ["watson", "deshaun watson"]]);
    const lower = (t: string) => t.toLowerCase();
    const changed = await calls.applyNewsCalls(db as never, [
      { headline: "Browns name Shedeur Sanders starter for Week 13", summary: "", playerIds: ["sanders"], publishedAt: hours(-1) },
      { headline: "Deshaun Watson could start if cleared", summary: "", playerIds: ["watson"], publishedAt: hours(-2) },
    ], names, lower);
    expect(changed).toBe(2);
    const saved = db.t("site_settings").find((r) => r.key === "news_calls")!.value;
    expect(saved.holds["aiyuk"].until).toBe(14);
    expect(saved.starters["CLE"].id).toBe("sanders");
    expect(saved.backfilled).toBeTruthy();
    // Nothing new: nothing changes, and the old news isn't read again.
    db.tables["news_items"] = [];
    expect(await calls.applyNewsCalls(db as never, [], names, lower)).toBe(0);
    // He's cleared: the hold ends.
    expect(await calls.applyNewsCalls(db as never, [{ headline: "Brandon Aiyuk activated from IR, will play Sunday", summary: "", playerIds: ["aiyuk"], publishedAt: hours(-0.5) }], names, lower)).toBe(1);
    expect(db.t("site_settings").find((r) => r.key === "news_calls")!.value.holds["aiyuk"]).toBeUndefined();
  });
});
