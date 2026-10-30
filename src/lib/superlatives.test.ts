import { describe, expect, it } from "vitest";
import { computeSuperlatives, optimalPoints } from "./superlatives";
import type { RetroPlayerFacts } from "./trade-retro";

const P = (id: string, position: string, pts: Record<number, number>): RetroPlayerFacts => ({ id, name: id, position, nflTeam: null, headshot: null, injury: null, bye: null, proj: {}, pts });

function league() {
  const facts = new Map([P("qa", "QB", { 1: 20 }), P("qa2", "QB", { 1: 30 }), P("qb", "QB", { 1: 25 }), P("fa", "QB", { 1: 0 })].map((p) => [p.id, p]));
  return computeSuperlatives({
    teams: [{ id: "A", name: "A" }, { id: "B", name: "B" }],
    weeks: [1],
    games: [{ week: 1, home: "A", away: "B" }],
    score: (t) => (t === "A" ? { actual: 20, projected: 30 } : { actual: 25, projected: 20 }),
    lineup: (t) => (t === "A" ? { starters: ["qa"], bench: ["qa2"] } : { starters: ["qb"], bench: [] }),
    facts,
    slots: [{ slot: "QB", count: 1 }],
    draft: [{ teamId: "A", playerId: "qa", round: 1, overall: 1, name: "qa" }, { teamId: "B", playerId: "qb", round: 1, overall: 2, name: "qb" }],
    trades: [],
    tradedIn: new Map(),
    whatIf: [],
  });
}

describe("superlatives", () => {
  it("optimal lineup takes the best eligible scorer", () => {
    expect(optimalPoints([{ position: "QB", pts: 10 }, { position: "QB", pts: 30 }], [{ slot: "QB", count: 1 }])).toBe(30);
  });
  it("a loss the bench would have won counts as a costly benching", () => {
    const costly = league().find((a) => a.key === "costly")!;
    expect(costly.rows[0]).toMatchObject({ teamId: "A", value: 1 });
  });
  it("points vs projection: overachiever and disappointment", () => {
    const a = league();
    expect(a.find((x) => x.key === "overachiever")!.rows[0]!.teamId).toBe("B");
    expect(a.find((x) => x.key === "disappointment")!.rows[0]!.teamId).toBe("A");
  });
  it("bench bench player on the bench isn't a pickup; undrafted starter would be", () => {
    expect(league().find((x) => x.key === "waiver-wizard")!.rows.every((r) => r.value === 0)).toBe(true);
  });
});
