/** Run with: bun test ./tests/injury-alerts.bun.ts (bun only, swaps the db client). */
import { describe, expect, it, vi } from "vitest";
import { FakeDb } from "./helpers/fake-supabase";

const G = globalThis as any;
const proxy = () => ({ supabaseAdmin: new Proxy({}, { get: (_t, k) => { const db = G.__db; const v = db[k]; return typeof v === "function" ? v.bind(db) : v; } }) });
vi.mock("@/integrations/supabase/client.server", proxy);
vi.mock("../src/integrations/supabase/client.server", proxy);
vi.mock("../src/lib/lineup.server", () => ({ currentWeek: async () => ({ season: 2026, week: 12 }) }));
vi.mock("../src/lib/notify.server", () => ({
  once: async (k: string) => { if (G.__once.has(k)) return false; G.__once.add(k); return true; },
  notify: async (users: string[], cat: string, msg: any) => { G.__sent.push({ users, cat, ...msg }); },
}));

function setup() {
  const db = new FakeDb();
  G.__db = db; G.__sent = []; G.__once = new Set();
  db.seed("nfl_players", [
    { id: "kw", full_name: "Kenneth Walker", position: "RB", nfl_team: "SEA", espn_id: "4567048" },
    { id: "jc", full_name: "Ja'Marr Chase", position: "WR", nfl_team: "CIN", espn_id: "4362628" },
  ]);
  db.seed("leagues", [{ id: "L1", name: "Big Balls Dynasty", league_format: "dynasty" }, { id: "L2", name: "Work League", league_format: "redraft" }]);
  db.seed("teams_v2", [
    { id: "T1", name: "Cory's Team", league_id: "L1", owner_user_id: "cory" },
    { id: "T2", name: "Team Ben", league_id: "L2", owner_user_id: "ben" },
  ]);
  db.seed("roster_spots", [
    { league_id: "L1", team_id: "T1", player_id: "kw" },
    { league_id: "L2", team_id: "T2", player_id: "kw" },
    { league_id: "L1", team_id: "T1", player_id: "jc" },
  ]);
  db.seed("lineups", [{ id: "LU1", team_id: "T1", league_id: "L1", week: 12 }, { id: "LU2", team_id: "T2", league_id: "L2", week: 12 }]);
  db.seed("lineup_slots", [
    { id: "s1", lineup_id: "LU1", slot_type: "RB", player_id: "kw" },   // Cory starts Walker
    { id: "s2", lineup_id: "LU2", slot_type: "BN", player_id: "kw" },   // Ben benches him
    { id: "s3", lineup_id: "LU1", slot_type: "BN", player_id: "jc" },
  ]);
  db.seed("player_injury_alert_state", []);
}

describe("status change alerts", async () => {
  const { notifyStatusChanges } = await import("../src/lib/injury-alerts.server");

  it("ruled out: every manager who has him, starters told to swap", async () => {
    setup();
    await notifyStatusChanges([{ playerId: "kw", from: "Questionable", to: "Out", source: "news", headline: "Kenneth Walker ruled out for Sunday" }]);
    expect(G.__sent.length).toBe(2);
    const cory = G.__sent.find((s: any) => s.users[0] === "cory");
    expect(cory.title).toBe("Kenneth Walker is OUT");
    expect(cory.body).toMatch(/starting lineup for Cory's Team \(Big Balls Dynasty\)/);
    expect(cory.path).toBe("/roster?league=L1");
    const ben = G.__sent.find((s: any) => s.users[0] === "ben");
    expect(ben.path).toBe("/status?sport=nfl&player=4567048");
    expect(G.__db.t("player_injury_alert_state")[0]).toMatchObject({ player_id: "kw", last_status: "out" });
  });

  it("only once per player + status + week", async () => {
    setup();
    const c = [{ playerId: "kw", from: "", to: "Out", source: "report" as const }];
    await notifyStatusChanges(c);
    await notifyStatusChanges(c);
    expect(G.__sent.length).toBe(2);
  });

  it("questionable only pings managers starting him", async () => {
    setup();
    await notifyStatusChanges([{ playerId: "jc", from: "", to: "Questionable", source: "report" }]);
    expect(G.__sent.length).toBe(0); // Chase is on Cory's bench
    await notifyStatusChanges([{ playerId: "kw", from: "", to: "Questionable", source: "report" }]);
    expect(G.__sent.map((s: any) => s.users[0])).toEqual(["cory"]);
  });

  it("good news when he's cleared; Sleeper restorations never ping", async () => {
    setup();
    await notifyStatusChanges([{ playerId: "kw", from: "Out", to: "", source: "sleeper" }]);
    expect(G.__sent.length).toBe(0);
    await notifyStatusChanges([{ playerId: "kw", from: "Doubtful", to: "", source: "news" }]);
    expect(G.__sent.find((s: any) => s.users[0] === "cory").title).toBe("Kenneth Walker is good to go");
  });
});
