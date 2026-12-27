/**
 * Run with: bun test ./tests/add-drop.bun.ts (bun only, like the draft sim: vi.mock can't reach
 * the database client inside server modules under the vitest CI run).
 * The add/drop flow on an in-memory database: full roster, drop + add, a failed check
 * never costs the dropped player, someone else grabbing him first puts the drop back,
 * and the league hears about the pickup.
 */
import { describe, expect, it, vi } from "vitest";
import { FakeDb } from "./helpers/fake-supabase";

const G = globalThis as any;
const proxy = () => ({ supabaseAdmin: new Proxy({}, { get: (_t, k) => { const db = G.__db; const v = db[k]; return typeof v === "function" ? v.bind(db) : v; } }) });
vi.mock("@/integrations/supabase/client.server", proxy);
vi.mock("../src/integrations/supabase/client.server", proxy);
vi.mock("../src/lib/lineup.server", () => ({
  leagueNow: async () => ({ season: 2026, week: 12 }),
  currentWeek: async () => ({ season: 2026, week: 12 }),
  taxiPlayerIds: async () => new Set<string>(G.__taxi ?? []),
  releaseFromLineups: async () => { G.__calls.push("release"); },
  seatNewPlayers: async () => { G.__calls.push("seat"); },
}));
vi.mock("../src/lib/waivers.server", () => ({
  isOnWaivers: async (_l: string, id: string) => id === "p-waiver",
  gameLockedUntil: async (_s: string, id: string) => (id === "p-locked" ? "later" : null),
  placeOnWaivers: async () => { G.__calls.push("waivers"); },
}));
vi.mock("../src/lib/dynasty.server", () => ({ assertNotLockedRookie: async () => null, clearTaxi: async () => null }));
vi.mock("../src/lib/knockout.server", () => ({ assertNotEliminated: async () => null }));
vi.mock("../src/lib/playoff-league.server", () => ({ assertPlayoffAddable: async () => null }));
vi.mock("../src/lib/engine.server", () => ({
  getLeagueSettings: async () => ({ slots: [{ slot: "QB", count: 1 }, { slot: "BN", count: 2 }], waivers: { max_acquisitions_per_week: 0 } }),
  assertPositionStartable: async () => null,
}));
vi.mock("../src/lib/notify.server", () => ({ notifyLeaguePickup: async (o: unknown) => { G.__pickups.push(o); } }));
vi.mock("../src/lib/background.server", () => ({ runInBackground: () => false, runAfterReply: () => false }));

const L = "lg", T = "team-a";
function setup(roster: string[]) {
  const db = new FakeDb();
  G.__db = db; G.__calls = []; G.__pickups = []; G.__taxi = [];
  db.seed("teams_v2", [{ id: T, name: "Big Balls Cory", abbr: "BBC", league_id: L, owner_user_id: "u1" }, { id: "team-b", name: "Team Ben", abbr: "BEN", league_id: L, owner_user_id: "u2" }]);
  db.seed("nfl_players", ["p1", "p2", "p3", "p-new", "p-waiver", "p-locked", "p-taken"].map((id) => ({ id, full_name: `Player ${id}`, position: "WR", nfl_team: "CIN" })));
  db.seed("roster_spots", roster.map((player_id) => ({ league_id: L, team_id: T, player_id, acquisition: "draft" })));
  db.seed("roster_spots", [{ league_id: L, team_id: "team-b", player_id: "p-taken", acquisition: "draft" }]);
  return db;
}
const mine = (db: FakeDb) => db.t("roster_spots").filter((r) => r.team_id === T).map((r) => r.player_id).sort();

describe("add / drop", async () => {
  const tx = await import("../src/lib/transactions.server");

  it("adds straight away when there's room and tells the league", async () => {
    const db = setup(["p1", "p2"]);
    const r = await tx.addDropPlayer({ leagueId: L, teamId: T, userId: "u1", addPlayerId: "p-new" });
    expect(r.added).toBe("Player p-new");
    expect(mine(db)).toEqual(["p-new", "p1", "p2"]);
    expect(G.__pickups[0]).toMatchObject({ teamName: "Big Balls Cory", added: "Player p-new", dropped: null });
    expect(db.t("league_transactions")[0]).toMatchObject({ kind: "add" });
    expect(G.__calls).toContain("seat");
  });

  it("refuses a full roster without a drop, and nothing changes", async () => {
    const db = setup(["p1", "p2", "p3"]);
    await expect(tx.addDropPlayer({ leagueId: L, teamId: T, userId: "u1", addPlayerId: "p-new" })).rejects.toThrow(/roster is full/i);
    expect(mine(db)).toEqual(["p1", "p2", "p3"]);
    expect(G.__pickups.length).toBe(0);
  });

  it("drop + add in one move on a full roster", async () => {
    const db = setup(["p1", "p2", "p3"]);
    const r = await tx.addDropPlayer({ leagueId: L, teamId: T, userId: "u1", addPlayerId: "p-new", dropPlayerId: "p3" });
    expect(r).toMatchObject({ added: "Player p-new", dropped: "Player p3" });
    expect(mine(db)).toEqual(["p-new", "p1", "p2"]);
    expect(G.__calls).toEqual(expect.arrayContaining(["release", "waivers", "seat"]));
    expect(db.t("league_transactions")[0]).toMatchObject({ kind: "add_drop" });
  });

  it("a failed check never costs the dropped player", async () => {
    for (const bad of ["p-waiver", "p-locked", "p-taken"]) {
      const db = setup(["p1", "p2", "p3"]);
      await expect(tx.addDropPlayer({ leagueId: L, teamId: T, userId: "u1", addPlayerId: bad, dropPlayerId: "p3" })).rejects.toThrow();
      expect(mine(db)).toEqual(["p1", "p2", "p3"]);
    }
  });

  it("taxi players don't use a roster spot", async () => {
    const db = setup(["p1", "p2", "p3"]);
    G.__taxi = ["p3"];
    await tx.addDropPlayer({ leagueId: L, teamId: T, userId: "u1", addPlayerId: "p-new" });
    expect(mine(db)).toContain("p-new");
  });

  it("drop only", async () => {
    const db = setup(["p1", "p2", "p3"]);
    await tx.addDropPlayer({ leagueId: L, teamId: T, userId: "u1", dropPlayerId: "p2" });
    expect(mine(db)).toEqual(["p1", "p3"]);
    expect(G.__pickups[0]).toMatchObject({ added: null, dropped: "Player p2" });
  });

  it("the drop picker sees the roster, the limit and how many spots are used", async () => {
    setup(["p1", "p2", "p3"]);
    G.__db.seed("leagues", [{ id: L, sport: "nfl" }]);
    const c = await tx.dropChoices(L, T);
    expect(c).toMatchObject({ limit: 3, used: 3 });
    expect(c.players.map((p) => p.id).sort()).toEqual(["p1", "p2", "p3"]);
  });
});
