import { describe, expect, it } from "vitest";
import { PARK_TEAMS } from "@/lib/park/game/teams";
import { FOOTBALL_TEAMS } from "./teams";

describe("Park football's teams", () => {
  it("are eight, one a level, five men each: one throws, one snaps", () => {
    expect(FOOTBALL_TEAMS.map((t) => t.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const t of FOOTBALL_TEAMS) {
      expect(t.men).toHaveLength(5);
      expect(t.men.filter((m) => m.kind === "thrower"), t.name).toHaveLength(1);
      expect(t.men.filter((m) => m.kind === "snapper"), t.name).toHaveLength(1);
      expect(new Set(t.men.map((m) => m.j)).size).toBe(5);
    }
  });
  it("have no man worth more than another: what he is good at he pays for", () => {
    for (const t of FOOTBALL_TEAMS) for (const m of t.men) expect(Object.values(m.lean).reduce((a, b) => a + b, 0), `${t.name}, ${m.n}`).toBe(0);
  });
  it("are nobody else: no name twice, here or in the basketball Park", () => {
    const names = [...FOOTBALL_TEAMS.flatMap((t) => [t.name, t.id, t.ab, ...t.men.map((m) => m.n)]), ...PARK_TEAMS.flatMap((t) => [t.name, t.id, t.ab, ...t.players.map((p) => p.n)])];
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });
  it("wear something your squad's white doesn't", () => {
    for (const t of FOOTBALL_TEAMS) {
      const v = [1, 3, 5].map((i) => 244 - parseInt(t.c.slice(i, i + 2), 16));
      expect(Math.hypot(...v), t.name).toBeGreaterThan(130);
    }
  });
});
