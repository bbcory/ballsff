/**
 * Run with: bun test ./tests/dynasty-draft-sim.bun.ts  (not part of the vitest CI run: the TanStack
 * Start vite plugin keeps vi.mock from replacing the database client inside the engine there).
 *
 * Full startup-draft runs through the real draft engine (engine.server.ts:
 * startDraft, makePick, advanceDraft, autopickFor, sweepExpiredPick,
 * cancelDraft) on an in-memory database (tests/helpers/fake-supabase.ts).
 * League = Cory's dynasty: 12 teams, superflex, full PPR, no K/DEF,
 * QB/RB/RB/WR/WR/TE/FLEX/FLEX/SFLEX + 10 bench, 3 taxi, 2 IR, 19 rounds,
 * startup picks traded before the draft. Covers normal drafting, every phone
 * racing the same pick, flaky writes, double starts, pause, cancel/restart.
 */
import { describe, expect, it, vi } from "vitest";
import { FakeDb } from "./helpers/fake-supabase";

const G = globalThis as any;

// Always the current test's database (the runner may copy the module's exports once).
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: new Proxy({}, { get: (_t, k) => { const db = (globalThis as any).__db; const v = db[k]; return typeof v === "function" ? v.bind(db) : v; } }),
}));
vi.mock("../src/integrations/supabase/client.server", () => ({
  supabaseAdmin: new Proxy({}, { get: (_t, k) => { const db = (globalThis as any).__db; const v = db[k]; return typeof v === "function" ? v.bind(db) : v; } }),
}));
vi.mock("../src/lib/sleeper.server", () => ({
  syncNflPlayers: async () => ({ lastUpdated: null, error: null }),
  syncNflState: async () => ({ season: 2026, week: 12 }),
  syncSeasonRanks: async () => null,
}));
vi.mock("../src/lib/notify.server", () => ({
  notifyDraftState: async () => null,
  notifyDraftTurn: async () => null,
  notifyDraftReminder: async () => null,
  notifyDraftAutoStartFailed: async () => null,
  once: async (key: string) => { const s = ((globalThis as any).__once ??= new Set()); if (s.has(key)) return false; s.add(key); return true; },
  notify: async () => null,
}));
vi.mock("../src/lib/background.server", () => ({ runInBackground: () => false, runAfterReply: () => false }));
vi.mock("../src/lib/lineup.server", () => ({
  currentWeek: async () => ({ season: 2026, week: 12 }),
  generateSchedule: async (id: string) => { (globalThis as any).__calls.push(["generateSchedule", id]); },
  fillStartersAfterDraft: async (id: string, teams: string[]) => { (globalThis as any).__calls.push(["fillStarters", id, teams.length]); },
  leagueFormatOf: async () => "dynasty",
}));
vi.mock("../src/lib/dynasty.server", () => ({
  ensurePickAssets: async (id: string) => { (globalThis as any).__calls.push(["ensurePickAssets", id]); },
  setSeasonStage: async () => null,
  rookieBoard: async () => [],
}));
vi.mock("../src/lib/draft-ranking.server", () => ({
  rankedNflDraftPool: async () => (globalThis as any).__pool,
}));

const LEAGUE = "league-dyn";
const TEAMS = 12;
const ROUNDS = 19;

async function setup(dbOpts: ConstructorParameters<typeof FakeDb>[0] = {}) {
  const db = new FakeDb(dbOpts);
  G.__db = db;
  G.__calls = [];
  G.__once = new Set();
  const { normalizeSettings, settingsToRow } = await import("../src/lib/league-settings");
  const s = normalizeSettings({ league_format: "dynasty" } as never);
  s.format = "dynasty";
  s.teamCount = TEAMS;
  s.slots = [
    { slot: "QB", count: 1 }, { slot: "RB", count: 2 }, { slot: "WR", count: 2 }, { slot: "TE", count: 1 },
    { slot: "FLEX", count: 2 }, { slot: "SUPERFLEX", count: 1 }, { slot: "BN", count: 10 }, { slot: "TAXI", count: 3 }, { slot: "IR", count: 2 },
  ];
  s.scoring = { ...s.scoring, preset: "ppr" } as never;
  s.schedule = { ...s.schedule, regular_season_weeks: 14, playoff_teams: 8, playoff_weeks: [15, 16, 17] };
  s.draft = { ...s.draft, rounds: ROUNDS, seconds_per_pick: 60 } as never;
  db.seed("leagues", [{ id: LEAGUE, name: "Dynasty", sport: "nfl", league_format: "dynasty", status: "setup", season_year: 2026 }]);
  db.seed("league_settings", [{ league_id: LEAGUE, ...settingsToRow(s) }]);
  const teams = Array.from({ length: TEAMS }, (_, i) => ({ id: `team-${i + 1}`, league_id: LEAGUE, name: `Team ${i + 1}`, owner_user_id: `user-${i + 1}`, draft_slot: i + 1 }));
  db.seed("teams_v2", teams);
  // Player pool: ranked best-first, includes kickers and defenses (the league starts neither).
  const r = (() => { let x = 99; return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32); })();
  const mix: Array<[string, number]> = [["QB", 70], ["RB", 120], ["WR", 160], ["TE", 60], ["K", 34], ["DEF", 32]];
  const players: any[] = [];
  for (const [pos, n] of mix) for (let i = 0; i < n; i++) players.push({ id: `p-${pos}-${i}`, full_name: `${pos} ${i}`, position: pos, nfl_team: "KC", value: (pos === "K" || pos === "DEF" ? 5 : 100) * Math.pow(0.97, i) * (0.8 + r() * 0.4) * (pos === "QB" ? 1.15 : 1) });
  players.sort((a, b) => b.value - a.value);
  db.seed("nfl_players", players.map(({ value: _v, ...p }) => ({ ...p, is_fantasy: true, is_active: true })));
  G.__pool = players.map((p, i) => ({ id: p.id, name: p.full_name, position: p.position, nflTeam: p.nfl_team, injury: "", headshot: null, rank: i + 1, age: 25, dynastyValue: null, ageMult: null, outlook: 10, basis: "dynasty" }));
  const engine = await import("../src/lib/engine.server");
  engine.forgetLeagueSettings(LEAGUE);
  return { db, engine, teams };
}

const expire = (db: FakeDb) => { const d = db.t("drafts")[0]; if (d) d.pick_expires_at = new Date(Date.now() - 1000).toISOString(); };

/** Everything that must hold after a finished draft. */
function checkFinished(db: FakeDb, expectedTeamPicks?: Map<string, number>) {
  expect(db.t("drafts")).toHaveLength(1);
  const draft = db.t("drafts")[0]!;
  expect(draft.status).toBe("complete");
  const picks = db.t("draft_picks_v2");
  expect(picks).toHaveLength(TEAMS * ROUNDS);
  expect(picks.every((p) => p.player_id)).toBe(true);
  const ids = picks.map((p) => p.player_id);
  expect(new Set(ids).size).toBe(ids.length); // nobody drafted twice
  const roster = db.t("roster_spots");
  expect(roster).toHaveLength(picks.length); // every pick is on a roster, nothing extra
  for (const p of picks) expect(roster.some((r) => r.player_id === p.player_id && r.team_id === p.team_id)).toBe(true);
  const pos = new Map(db.t("nfl_players").map((p) => [p.id, p.position]));
  expect(roster.filter((r) => ["K", "DEF"].includes(pos.get(r.player_id)!))).toHaveLength(0); // league starts no K/DEF
  if (expectedTeamPicks) for (const [team, n] of expectedTeamPicks) expect(roster.filter((r) => r.team_id === team)).toHaveLength(n);
  for (const t of new Set(roster.map((r) => r.team_id))) {
    const mine = roster.filter((r) => r.team_id === t).map((r) => pos.get(r.player_id));
    for (const need of ["QB", "RB", "WR", "TE"]) expect(mine.includes(need)).toBe(true);
    expect(mine.filter((x) => x === "QB").length).toBeGreaterThanOrEqual(2); // superflex: autopick fills it
  }
  expect(db.t("leagues")[0]!.status).toBe("in_season");
  expect(G.__calls.some((c: any[]) => c[0] === "fillStarters")).toBe(true);
  expect(G.__calls.some((c: any[]) => c[0] === "ensurePickAssets")).toBe(true);
  const sched = db.t("league_settings")[0]!.schedule_json as { first_week?: number };
  expect(sched.first_week).toBe(12); // mid-season startup starts the league this week
}

/** Drive the draft to the end: the team on the clock either picks (top legal player) or lets the clock run out. */
async function driveDraft(db: FakeDb, engine: any, opts: { manualRate: number; racers?: number; maxSteps?: number }) {
  let steps = 0;
  const rand = (() => { let x = 7; return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32); })();
  while (db.t("drafts")[0]?.status === "live") {
    if (++steps > (opts.maxSteps ?? 4000)) throw new Error(`draft stuck at pick ${db.t("drafts")[0]?.current_overall_pick}`);
    const d = db.t("drafts")[0]!;
    const team = d.current_team_id as string;
    const jobs: Promise<unknown>[] = [];
    if (rand() < opts.manualRate) {
      const board = await engine.getAvailableBoard(LEAGUE, 40);
      const choice = board[Math.floor(rand() * Math.min(6, board.length))];
      // Double tap + the real pick.
      for (let k = 0; k < (opts.racers ? 2 : 1); k++) jobs.push(engine.makePick({ leagueId: LEAGUE, teamId: team, playerId: choice.id }).catch((e: Error) => e));
    }
    if (opts.racers || rand() >= opts.manualRate) {
      expire(db);
      // Every open room (and the minute job) asks for the autopick at once.
      for (let k = 0; k < (opts.racers ?? 1); k++) jobs.push(engine.sweepExpiredPick(LEAGUE).catch((e: Error) => e));
    }
    await Promise.all(jobs);
    // A failed lease leaves a short retry clock; let it run out.
    const after = db.t("drafts")[0];
    if (after?.status === "live" && after.pick_expires_at && Date.parse(after.pick_expires_at) > Date.now() + 5_000 && after.current_overall_pick === d.current_overall_pick) after.pick_expires_at = new Date(Date.now() - 1).toISOString();
  }
}


describe("dynasty startup draft — full runs on the real engine", () => {
  it("starts with the right board: 19 rounds × 12, snake order, traded startup picks applied", async () => {
    const { db, engine } = await setup();
    // Before the draft: team-3 traded its 2nd-round pick to team-7, team-1 traded its 1st to team-12.
    db.seed("startup_pick_owners", [
      { league_id: LEAGUE, round: 2, original_team_id: "team-3", current_team_id: "team-7" },
      { league_id: LEAGUE, round: 1, original_team_id: "team-1", current_team_id: "team-12" },
    ]);
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    const picks = db.t("draft_picks_v2").sort((a, b) => a.overall_pick - b.overall_pick);
    expect(picks).toHaveLength(228);
    expect(picks[0]!.team_id).toBe("team-12"); // 1.01 was traded
    expect(db.t("drafts")[0]!.current_team_id).toBe("team-12");
    expect(picks[11]!.team_id).toBe("team-12");
    expect(picks[12]!.team_id).toBe("team-12"); // 2.01 is team-12's own (snake)
    expect(picks.find((p) => p.round === 2 && p.pick_in_round === 10)!.team_id).toBe("team-7"); // team-3's 2nd (2.10)
    expect(picks.filter((p) => p.team_id === "team-12")).toHaveLength(20);
    expect(picks.filter((p) => p.team_id === "team-1")).toHaveLength(18);
  });

  it("refuses fewer rounds than starters + bench (19)", async () => {
    const { engine } = await setup();
    await expect(engine.startDraft(LEAGUE, 18, 60)).rejects.toThrow(/at least 19 rounds/);
  });

  it("runs a whole draft with a mix of manual picks and clock-outs", async () => {
    const { db, engine } = await setup();
    db.seed("startup_pick_owners", [{ league_id: LEAGUE, round: 2, original_team_id: "team-3", current_team_id: "team-7" }]);
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    await driveDraft(db, engine, { manualRate: 0.6 });
    const expected = new Map(Array.from({ length: TEAMS }, (_, i) => [`team-${i + 1}`, ROUNDS] as [string, number]));
    expected.set("team-3", 18); expected.set("team-7", 20);
    checkFinished(db, expected);
  });

  it("an all-autopick draft finishes with legal superflex rosters and no K/DEF", async () => {
    const { db, engine } = await setup();
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    await driveDraft(db, engine, { manualRate: 0 });
    checkFinished(db);
  });

  it("every phone racing the same pick (double taps + 6 rooms asking for the autopick) never double-picks or stalls", async () => {
    const { db, engine } = await setup({ jitterMs: 3, seed: 11 });
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    await driveDraft(db, engine, { manualRate: 0.5, racers: 6 });
    checkFinished(db);
  }, 120_000);

  it("survives flaky writes (5% of saves fail) without losing, duplicating or freezing picks", async () => {
    const { db, engine } = await setup({ jitterMs: 2, seed: 5 });
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    db.opts.failRate = 0.05;
    db.opts.failTables = ["draft_picks_v2", "roster_spots", "drafts"];
    await driveDraft(db, engine, { manualRate: 0.5, racers: 3, maxSteps: 6000 });
    db.opts.failRate = 0;
    checkFinished(db);
  }, 120_000);

  it("two starts at once (Start tapped twice / auto-start at the same moment) leave exactly one draft", async () => {
    const { db, engine } = await setup({ jitterMs: 4, seed: 3 });
    const results = await Promise.allSettled([engine.startDraft(LEAGUE, ROUNDS, 60), engine.startDraft(LEAGUE, ROUNDS, 60), engine.startDraft(LEAGUE, ROUNDS, 60)]);
    expect(results.some((r) => r.status === "fulfilled")).toBe(true);
    expect(db.t("drafts")).toHaveLength(1);
    const d = db.t("drafts")[0]!;
    expect(db.t("draft_picks_v2").filter((p) => p.draft_id === d.id)).toHaveLength(228);
    expect(db.t("draft_picks_v2")).toHaveLength(228);
  });

  it("two starts at once still leave one draft before the one-per-league database rule (0257) is applied", async () => {
    const { db, engine } = await setup({ jitterMs: 4, seed: 9 });
    delete db.unique.drafts;
    await Promise.allSettled([engine.startDraft(LEAGUE, ROUNDS, 60), engine.startDraft(LEAGUE, ROUNDS, 60)]);
    expect(db.t("drafts")).toHaveLength(1);
    expect(db.t("draft_picks_v2").every((p) => p.draft_id === db.t("drafts")[0]!.id)).toBe(true);
    expect(db.t("draft_picks_v2")).toHaveLength(228);
  });

  it("Start can't wipe a draft that's already running", async () => {
    const { db, engine } = await setup();
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    const team = db.t("drafts")[0]!.current_team_id;
    const board = await engine.getAvailableBoard(LEAGUE, 5);
    await engine.makePick({ leagueId: LEAGUE, teamId: team, playerId: board[0].id });
    await expect(engine.startDraft(LEAGUE, ROUNDS, 60)).rejects.toThrow(/already/i);
    expect(db.t("roster_spots")).toHaveLength(1);
    expect(db.t("draft_picks_v2").filter((p) => p.player_id)).toHaveLength(1);
  });

  it("a pick that saved but never moved the clock gets unstuck by the next check", async () => {
    const { db, engine } = await setup();
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    const d = db.t("drafts")[0]!;
    // Pick 1 is filled and on a roster, but the clock still points at pick 1 (the advance step died).
    const slot = db.t("draft_picks_v2").find((p) => p.overall_pick === 1)!;
    const player = G.__pool[0].id;
    slot.player_id = player; slot.picked_at = new Date().toISOString();
    db.t("roster_spots").push({ id: "x", league_id: LEAGUE, team_id: slot.team_id, player_id: player, acquisition: "draft" });
    expire(db);
    await engine.sweepExpiredPick(LEAGUE);
    expect(d.current_overall_pick).toBeGreaterThanOrEqual(2);
    await driveDraft(db, engine, { manualRate: 0 });
    checkFinished(db);
  });

  it("paused: no picks and no autopicks until resumed", async () => {
    const { db, engine } = await setup();
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    const d = db.t("drafts")[0]!;
    d.status = "paused"; d.pick_expires_at = null;
    const board = await engine.getAvailableBoard(LEAGUE, 5);
    await expect(engine.makePick({ leagueId: LEAGUE, teamId: d.current_team_id, playerId: board[0].id })).rejects.toThrow(/not running/);
    expect((await engine.sweepExpiredPick(LEAGUE)).autopicked).toBe(false);
    expect(db.t("roster_spots")).toHaveLength(0);
  });

  it("cancel mid-draft, then start over clean", async () => {
    const { db, engine } = await setup();
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    for (let i = 0; i < 30; i++) { expire(db); await engine.sweepExpiredPick(LEAGUE); }
    expect(db.t("roster_spots").length).toBe(30);
    await engine.cancelDraft(LEAGUE);
    expect(db.t("drafts")).toHaveLength(0);
    expect(db.t("draft_picks_v2")).toHaveLength(0);
    expect(db.t("roster_spots")).toHaveLength(0);
    expect(db.t("leagues")[0]!.status).toBe("setup");
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    await driveDraft(db, engine, { manualRate: 0.3 });
    checkFinished(db);
  });

  it("refuses kickers and defenses in a league that starts neither, with a clear reason", async () => {
    const { db, engine } = await setup();
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    const team = db.t("drafts")[0]!.current_team_id;
    await expect(engine.makePick({ leagueId: LEAGUE, teamId: team, playerId: "p-K-0" })).rejects.toThrow(/doesn't start/i);
    const board = await engine.getAvailableBoard(LEAGUE, 1000);
    expect(board.some((p: any) => p.position === "K" || p.position === "DEF")).toBe(false);
  });

  it("a team's queue is used first when its clock runs out", async () => {
    const { db, engine } = await setup();
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    const team = db.t("drafts")[0]!.current_team_id;
    const deep = G.__pool.find((p: any) => p.position === "TE" && p.rank > 100);
    await engine.setDraftQueue(LEAGUE, team, [deep.id]);
    expire(db);
    await engine.sweepExpiredPick(LEAGUE);
    expect(db.t("roster_spots")[0]!.player_id).toBe(deep.id);
  });
});

describe("speed (100 ms per database trip, about a real trip from the server)", () => {
  it("an autopick lands in about a second, a manual pick faster", async () => {
    const { db, engine } = await setup();
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    for (let i = 0; i < 20; i++) { expire(db); await engine.sweepExpiredPick(LEAGUE); }
    db.opts.fixedMs = 100;
    expire(db);
    let t = Date.now();
    await engine.sweepExpiredPick(LEAGUE);
    const auto = Date.now() - t;
    const d = db.t("drafts")[0]!;
    db.opts.fixedMs = 0;
    const board = await engine.getAvailableBoard(LEAGUE, 5);
    db.opts.fixedMs = 100;
    t = Date.now();
    await engine.makePick({ leagueId: LEAGUE, teamId: d.current_team_id, playerId: board[0].id });
    const manual = Date.now() - t;
    expect(db.t("draft_picks_v2").filter((p) => p.player_id)).toHaveLength(22);
    expect(auto).toBeLessThan(1600); // was 2.4 s before the Nov 17 speed-up
    expect(manual).toBeLessThan(1200);
  }, 60_000);
});

describe("draft night checks (Nov 17, 2026, before the 8:30 startup)", () => {
  it("pick 1 gets the 10 s head start on top of the clock", async () => {
    const { db, engine } = await setup();
    const t0 = Date.now();
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    const left = Date.parse(db.t("drafts")[0]!.pick_expires_at) - t0;
    expect(left).toBeGreaterThan(68_000);
    expect(left).toBeLessThan(72_500);
  });

  it("the clock drops to 30 s from round 9 (late clock) and stays 60 s before it", async () => {
    const { db, engine } = await setup();
    const row = db.t("league_settings")[0]!;
    row.draft_json = { ...(row.draft_json ?? {}), late_clock: { from_round: 9, seconds: 30 } };
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    const d = db.t("drafts")[0]!;
    const clockAt = async (overall: number) => {
      while (d.current_overall_pick < overall) { expire(db); await engine.sweepExpiredPick(LEAGUE); }
      return Date.parse(d.pick_expires_at) - Date.now();
    };
    const r8 = await clockAt(7 * 12 + 2); // round 8
    expect(r8).toBeGreaterThan(50_000);
    const r9 = await clockAt(8 * 12 + 1); // first pick of round 9
    expect(r9).toBeLessThan(31_500);
    expect(r9).toBeGreaterThan(25_000);
  }, 60_000);

  it("commissioner force-autopick (lightning button) picks for the team on the clock, never twice when it races the clock", async () => {
    const { db, engine } = await setup({ jitterMs: 3, seed: 17 });
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    for (let i = 0; i < 24; i++) {
      const d = db.t("drafts")[0]!;
      expire(db);
      await Promise.all([
        engine.autopickFor(LEAGUE, d.current_team_id).catch((e: Error) => e),
        engine.sweepExpiredPick(LEAGUE).catch((e: Error) => e),
        engine.autopickFor(LEAGUE, d.current_team_id).catch((e: Error) => e),
      ]);
      const after = db.t("drafts")[0]!;
      if (after.pick_expires_at && Date.parse(after.pick_expires_at) > Date.now() + 5000) after.pick_expires_at = new Date(Date.now() - 1).toISOString();
    }
    const made = db.t("draft_picks_v2").filter((p) => p.player_id);
    expect(new Set(made.map((p) => p.player_id)).size).toBe(made.length);
    expect(db.t("roster_spots")).toHaveLength(made.length);
    expect(made.length).toBeGreaterThanOrEqual(24);
    expect(db.t("drafts")[0]!.current_overall_pick).toBe(made.length + 1);
  }, 60_000);

  it("Finish draft (commissioner) fills every remaining pick legally and completes the league", async () => {
    const { db, engine } = await setup();
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    for (let i = 0; i < 40; i++) { expire(db); await engine.sweepExpiredPick(LEAGUE); }
    await engine.simulateRestOfDraft(LEAGUE);
    checkFinished(db);
  }, 60_000);

  it("Finish draft right after a pause still works", async () => {
    const { db, engine } = await setup();
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    for (let i = 0; i < 5; i++) { expire(db); await engine.sweepExpiredPick(LEAGUE); }
    db.t("drafts")[0]!.status = "paused";
    await engine.simulateRestOfDraft(LEAGUE);
    checkFinished(db);
  }, 60_000);

  it("a manual pick right as the clock runs out: exactly one of them counts", async () => {
    const { db, engine } = await setup({ jitterMs: 4, seed: 23 });
    await engine.startDraft(LEAGUE, ROUNDS, 60);
    for (let i = 0; i < 30; i++) {
      const d = db.t("drafts")[0]!;
      const board = await engine.getAvailableBoard(LEAGUE, 10);
      expire(db);
      const before = d.current_overall_pick;
      await Promise.all([
        engine.makePick({ leagueId: LEAGUE, teamId: d.current_team_id, playerId: board[3].id }).catch((e: Error) => e),
        engine.sweepExpiredPick(LEAGUE).catch((e: Error) => e),
        engine.sweepExpiredPick(LEAGUE).catch((e: Error) => e),
      ]);
      const after = db.t("drafts")[0]!;
      if (after.current_overall_pick === before && after.pick_expires_at && Date.parse(after.pick_expires_at) > Date.now() + 5000) after.pick_expires_at = new Date(Date.now() - 1).toISOString();
    }
    const made = db.t("draft_picks_v2").filter((p) => p.player_id);
    expect(new Set(made.map((p) => p.player_id)).size).toBe(made.length);
    expect(db.t("roster_spots")).toHaveLength(made.length);
    for (const p of made) expect(db.t("draft_picks_v2").filter((q) => q.overall_pick === p.overall_pick)).toHaveLength(1);
  }, 60_000);
});
