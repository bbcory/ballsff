/** Run with: bun test ./tests/commish-lineups.bun.ts (bun only, swaps the db client). */
import { describe, expect, it, vi } from "vitest";
import { FakeDb } from "./helpers/fake-supabase";

const G = globalThis as any;
const proxy = () => ({ supabaseAdmin: new Proxy({}, { get: (_t, k) => { const db = G.__db; const v = db[k]; return typeof v === "function" ? v.bind(db) : v; } }) });
vi.mock("@/integrations/supabase/client.server", proxy);
vi.mock("../src/integrations/supabase/client.server", proxy);

const P = (id: string, position: string, projected: number, extra: Record<string, unknown> = {}) => ({ id, name: `Player ${id}`, position, projected, injury: "", gameStatus: "pre", ...extra });
// Team A: nobody set it; a better QB sits on the bench, a locked WR must stay.
// Team B: the manager set it (edited_by = owner) — the bulk button must skip it.
// Team C: starts an OUT player.
const WEEKS: Record<string, any> = {
  A: { lineupId: "LA", status: "open", team: { name: "Team A" }, emptyStarters: 0, slots: [
    { slotId: "a1", slot: "QB", player: P("qb2", "QB", 12) },
    { slotId: "a2", slot: "WR", player: P("wr1", "WR", 4, { gameStatus: "in" }) },
    { slotId: "a3", slot: "BN", player: P("qb1", "QB", 22) },
    { slotId: "a4", slot: "BN", player: P("wr2", "WR", 15) },
  ], unassigned: [] },
  B: { lineupId: "LB", status: "open", team: { name: "Team B" }, emptyStarters: 0, slots: [
    { slotId: "b1", slot: "QB", player: P("bq2", "QB", 5) },
    { slotId: "b2", slot: "BN", player: P("bq1", "QB", 20) },
  ], unassigned: [] },
  C: { lineupId: "LC", status: "open", team: { name: "Team C" }, emptyStarters: 0, slots: [
    { slotId: "c1", slot: "RB", player: P("rb1", "RB", 14, { injury: "OUT" }) },
    { slotId: "c2", slot: "BN", player: P("rb2", "RB", 9) },
  ], unassigned: [] },
};
vi.mock("../src/lib/lineup.server", () => ({
  leagueNow: async () => ({ season: 2026, week: 12 }),
  getTeamWeek: async (_l: string, teamId: string) => structuredClone(WEEKS[teamId]),
  saveLineup: async (_l: string, teamId: string, _w: number, assignments: unknown, opts: Record<string, unknown>) => { G.__saves.push({ teamId, assignments, opts }); return { ok: true }; },
}));

function setup() {
  const db = new FakeDb();
  G.__db = db; G.__saves = [];
  db.seed("teams_v2", [
    { id: "A", name: "Team A", league_id: "L", owner_user_id: "uA" },
    { id: "B", name: "Team B", league_id: "L", owner_user_id: "uB" },
    { id: "C", name: "Team C", league_id: "L", owner_user_id: "uC" },
  ]);
  db.seed("lineups", [
    { id: "LA", league_id: "L", team_id: "A", week: 12, status: "open", edited_by: null, edited_at: null },
    { id: "LB", league_id: "L", team_id: "B", week: 12, status: "open", edited_by: "uB", edited_at: "2026-11-19T12:00:00Z" },
    { id: "LC", league_id: "L", team_id: "C", week: 12, status: "open", edited_by: null, edited_at: null },
  ]);
  db.seed("team_managers", []);
  return db;
}

describe("commissioner lineups", async () => {
  const m = await import("../src/lib/lineup-commish.server");

  it("shows who set each lineup, the best possible score and starters who won't play", async () => {
    setup();
    const b = await m.lineupBoard("L");
    expect(b.tracked).toBe(true);
    const by = Object.fromEntries(b.rows.map((r) => [r.teamId, r]));
    expect(by.A).toMatchObject({ status: "untouched", projected: 16, best: 26 });
    expect(by.B).toMatchObject({ status: "manager" });
    expect(by.C!.problems).toEqual(["Player rb1 (OUT)"]);
  });

  it("sets best lineups only for untouched teams, keeps locked players, never marks them as edited", async () => {
    setup();
    const r = await m.setBestLineups("L", { untouched: true }, "commish");
    expect(G.__saves.map((s: any) => s.teamId).sort()).toEqual(["A", "C"]);
    const a = G.__saves.find((s: any) => s.teamId === "A");
    const slot = (id: string) => a.assignments.find((x: any) => x.slotId === id)?.playerId;
    expect(slot("a1")).toBe("qb1");      // better QB starts
    expect(slot("a2")).toBe("wr1");      // locked WR stays
    expect(a.opts.userId).toBeUndefined(); // doesn't count as the manager setting it
    const c = G.__saves.find((s: any) => s.teamId === "C");
    expect(c.assignments.find((x: any) => x.slotId === "c1").playerId).toBe("rb2"); // OUT player sits
    expect(r.results.find((x) => x.teamId === "A")).toMatchObject({ gain: 10 });
    expect(G.__db.t("league_transactions").length).toBe(1);
  });

  it("one team on demand, even if its manager set it", async () => {
    setup();
    await m.setBestLineups("L", { teamIds: ["B"] }, "commish");
    expect(G.__saves.map((s: any) => s.teamId)).toEqual(["B"]);
  });
});
