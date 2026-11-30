import { describe, expect, it } from "vitest";
import { applyCeiling, ceilingFor, dataGate, jumpCheck, marketGap, trimFlags } from "./projection-guards";

describe("projection safeguards", () => {
  it("caps a player well above what he has shown", () => {
    const games = [10, 10, 10, 10, 10, 10];
    expect(ceilingFor("WR", games)).toBeCloseTo(10 * 1.3 + 2.5, 1);
    const capped = applyCeiling({ id: "a", position: "WR", points: 22 }, games, false);
    expect(capped.points).toBe(15.5);
    expect(capped.flag?.kind).toBe("ceiling");
    expect(applyCeiling({ id: "a", position: "WR", points: 14 }, games, false).flag).toBeNull();
  });
  it("gives room when his role really grew, and never judges a player on two games", () => {
    const games = [8, 10, 9, 11, 10, 9];
    expect(applyCeiling({ id: "a", position: "WR", points: 19 }, games, true).flag).toBeNull();
    expect(ceilingFor("RB", [30, 2])).toBe(28);
    expect(ceilingFor("QB", [40, 41, 42, 45])).toBe(30);
  });
  it("uses a hot recent stretch as the level, not just the season", () => {
    expect(ceilingFor("RB", [4, 5, 4, 5, 18, 20, 19, 21])).toBeGreaterThan(26);
  });

  it("damps a big move with nothing behind it and lets a move with a reason stand", () => {
    const held = jumpCheck("a", { points: 16, sig: "8|1|x|qb" }, { points: 6, sig: "8|1|x|qb" });
    expect(held.points).toBe(11);
    expect(held.flag?.kind).toBe("jump");
    expect(jumpCheck("a", { points: 16, sig: "8|1|x|qb" }, { points: 6, sig: "9|1|x|qb" }).flag).toBeNull();
    expect(jumpCheck("a", { points: 16, sig: "s" }, { points: 13.5, sig: "s" }).flag).toBeNull();
    expect(jumpCheck("a", undefined, { points: 20, sig: "s" }).points).toBe(20);
  });

  it("refuses to rebuild on missing stats", () => {
    const teams = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
    expect(dataGate({ finalTeams: teams, teamsWithStats: new Set(teams), players: 400, previousPlayers: 410 }).ok).toBe(true);
    const bad = dataGate({ finalTeams: teams, teamsWithStats: new Set(teams.slice(0, 6)), players: 400, previousPlayers: 410 });
    expect(bad.ok).toBe(false);
    expect(bad.reason).toContain("4 of 10");
    expect(dataGate({ finalTeams: teams, teamsWithStats: new Set(teams.slice(0, 9)), players: 400, previousPlayers: 410 }).ok).toBe(true);
    expect(dataGate({ finalTeams: teams, teamsWithStats: new Set(teams), players: 200, previousPlayers: 410 }).ok).toBe(false);
    // Monday night's teams haven't played: they aren't "final", so they don't count as missing.
    expect(dataGate({ finalTeams: teams.slice(0, 8), teamsWithStats: new Set(teams.slice(0, 8)), players: 400, previousPlayers: null }).ok).toBe(true);
  });

  it("flags a large disagreement with the outside number only when someone sees a real role", () => {
    expect(marketGap(16, 6)).toBe(true);
    expect(marketGap(6, 16)).toBe(true);
    expect(marketGap(16, 12)).toBe(false);
    expect(marketGap(5, 1)).toBe(false);
    expect(marketGap(12, null)).toBe(false);
  });

  it("keeps the watch list short, worst first", () => {
    const flags = Array.from({ length: 80 }, (_, i) => ({ id: `p${i}`, kind: "market" as const, detail: "", ours: i, other: 0 }));
    const out = trimFlags([...flags, { id: "g", kind: "gate", detail: "" }], 10);
    expect(out).toHaveLength(10);
    expect(out[0]!.kind).toBe("gate");
    expect(out[1]!.id).toBe("p79");
  });
});
