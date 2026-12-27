/**
 * Run with: bun test ./tests/trade-hub-fast.bun.ts (bun only, see add-drop.bun.ts).
 * Trade HQ opens from saved numbers: the heavy value build never runs before the reply.
 */
import { describe, expect, it, vi } from "vitest";
import { FakeDb } from "./helpers/fake-supabase";

const G = globalThis as any;
const proxy = () => ({ supabaseAdmin: new Proxy({}, { get: (_t, k) => { const db = G.__db; const v = db[k]; return typeof v === "function" ? v.bind(db) : v; } }) });
vi.mock("@/integrations/supabase/client.server", proxy);
vi.mock("../src/integrations/supabase/client.server", proxy);
vi.mock("../src/lib/team-access.server", () => ({ managedTeamIds: async () => ["A"] }));
vi.mock("../src/lib/startup-picks.server", () => ({ listStartupPicks: async () => [] }));
vi.mock("../src/lib/transactions.server", () => ({ tradeableTeams: async () => ["A", "B"] }));
vi.mock("../src/lib/player-value.server", () => ({ normalizeGroup: (x: string) => x }));
vi.mock("../src/lib/background.server", () => ({
  runInBackground: (w: () => Promise<unknown>) => { if (G.__noBg) return false; G.__later.push(w); return true; },
  runAfterReply: (w: () => Promise<unknown>) => { if (G.__noBg) return false; G.__later.push(w); return true; },
}));
const board = () => ({ assets: [{ kind: "player", id: "p1", value: 40 }, { kind: "player", id: "p2", value: 70 }, { kind: "pick", id: "k", value: 9 }] });
vi.mock("../src/lib/admin-trade-lab.server", () => ({
  valueBoardKey: async (l: string) => `value-board:v3:${l}:2026:16`,
  boardValues: (b: any) => new Map(b.assets.filter((a: any) => a.kind !== "pick").map((a: any) => [a.id, a.value])),
  cachedValueBoard: async () => { G.__builds++; return board(); },
}));

let n = 0;
function setup() {
  const L = `lg-${++n}`; // a new league each time: the server keeps answers in memory by league
  const db = new FakeDb();
  G.__db = db; G.__later = []; G.__builds = 0; G.__noBg = false;
  db.seed("leagues", [{ id: L, sport: "nfl", league_format: "dynasty" }]);
  db.seed("teams_v2", ["A", "B"].map((id) => ({ id, name: id, abbr: id, league_id: L, owner_user_id: id })));
  db.seed("nfl_players", ["p1", "p2"].map((id) => ({ id, full_name: id, position: "WR", nfl_team: "CIN" })));
  db.seed("roster_spots", [{ league_id: L, team_id: "A", player_id: "p1" }, { league_id: L, team_id: "B", player_id: "p2" }]);
  return { db, L };
}
const save = (db: FakeDb, key: string, payload: unknown, ageMs: number) => db.seed("lab_cache", [{ key, payload, built_at: new Date(Date.now() - ageMs).toISOString() }]);
const H = 3_600_000;

describe("trade hub", async () => {
  const { getTradeHub } = await import("../src/lib/trade-block.server");

  it("recent saved values: shown, nothing to refresh, nothing built", async () => {
    const { db, L } = setup();
    save(db, `trade-values:v1:${L}`, { v: { p1: 40, p2: 70 } }, H);
    const h = await getTradeHub(L, "u", "member");
    expect(h.players.map((p) => [p.playerId, p.value])).toEqual([["p2", 70], ["p1", 40]]);
    expect(h).toMatchObject({ refreshing: false, myTeamId: "A", tradeable: ["A", "B"] });
    expect(G.__builds).toBe(0);
  });

  it("days-old values are still shown at once; the build waits until after the reply and is saved", async () => {
    const { db, L } = setup();
    save(db, `trade-values:v1:${L}`, { v: { p1: 1, p2: 2 } }, 90 * H);
    const h = await getTradeHub(L, "u", "member");
    expect(h.players[0]!.value).toBe(2);
    expect(h.refreshing).toBe(true);
    expect(G.__builds).toBe(0);
    for (const w of G.__later) await w();
    expect(G.__builds).toBe(1);
    const again = await getTradeHub(L, "u", "member");
    expect(again.players[0]!.value).toBe(70);
    expect(again.refreshing).toBe(false);
  });

  it("first open after this shipped: values come from this week's saved board", async () => {
    const { db, L } = setup();
    save(db, `value-board:v3:${L}:2026:16`, board(), H);
    const h = await getTradeHub(L, "u", "member");
    expect(h.players[0]!.value).toBe(70);
    expect(G.__builds).toBe(0);
  });

  it("a new league opens with rosters straight away and says values are coming; with nowhere to work later it builds first", async () => {
    const a = setup();
    const h = await getTradeHub(a.L, "u", "member");
    expect(h.players).toHaveLength(2);
    expect(h.refreshing).toBe(true);
    expect(G.__builds).toBe(0);
    const b = setup();
    G.__noBg = true;
    expect((await getTradeHub(b.L, "u", "member")).players[0]!.value).toBe(70);
  });
});
