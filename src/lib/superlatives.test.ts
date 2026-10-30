import { describe, expect, it } from "vitest";
import { computeSuperlatives, computeWeekAwards, optimalPoints, WEEK_AWARDS, type SuperlativesInput } from "./superlatives";
import type { RetroPlayerFacts } from "./trade-retro";

const P = (id: string, position: string, pts: Record<number, number>): RetroPlayerFacts => ({ id, name: id, position, nflTeam: null, headshot: null, injury: null, bye: null, proj: {}, pts });

function league() { return computeSuperlatives(base()); }
function base(): SuperlativesInput {
  const facts = new Map([P("qa", "QB", { 1: 20 }), P("qa2", "QB", { 1: 30 }), P("qb", "QB", { 1: 25 }), P("fa", "QB", { 1: 0 })].map((p) => [p.id, p]));
  return {
    teams: [{ id: "A", name: "A" }, { id: "B", name: "B" }],
    weeks: [1],
    games: [{ week: 1, home: "A", away: "B" }],
    score: (t) => (t === "A" ? { actual: 20, projected: 30 } : { actual: 25, projected: 20 }),
    lineup: (t) => (t === "A" ? { starters: ["qa"], bench: ["qa2"] } : { starters: ["qb"], bench: [] }),
    facts,
    slots: [{ slot: "QB", count: 1 }],
    draft: [{ teamId: "A", playerId: "qa", round: 1, overall: 1, name: "qa" }, { teamId: "B", playerId: "qb", round: 1, overall: 2, name: "qb" }],
    trades: [],
    acquisitions: [],
    whatIf: [],
  };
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
  it("no logged adds hides the pickup awards instead of showing 0.0 winners", () => {
    expect(league().find((x) => x.key === "waiver-wizard")).toBeUndefined();
    expect(league().find((x) => x.key === "best-add")).toBeUndefined();
  });

  it("weekly view only includes single-week awards", () => {
    const keys = new Set(Object.keys(WEEK_AWARDS));
    expect(computeWeekAwards(base(), 1).every((a) => keys.has(a.key))).toBe(true);
  });

  it("only a logged waiver/free-agent add counts as a pickup", () => {
    const facts = new Map([P("star", "WR", { 1: 10, 2: 30 }), P("fa", "WR", { 2: 20 })].map((p) => [p.id, p]));
    const a = computeSuperlatives({
      teams: [{ id: "A", name: "A" }, { id: "B", name: "B" }],
      weeks: [1, 2], games: [],
      score: () => ({ actual: 0, projected: 0 }),
      lineup: (t, w) => (w === 1 ? (t === "B" ? { starters: ["star"], bench: [] } : { starters: [], bench: [] }) : t === "A" ? { starters: ["star", "fa"], bench: [] } : { starters: [], bench: [] }),
      facts, slots: [{ slot: "WR", count: 2 }],
      draft: [{ teamId: "B", playerId: "star", round: 1, overall: 1, name: "star" }],
      trades: [], whatIf: [],
      acquisitions: [{ teamId: "A", playerId: "star", week: 2, how: "trade" }, { teamId: "A", playerId: "fa", week: 2, how: "pickup" }],
    });
    const ww = a.find((x) => x.key === "waiver-wizard")!;
    expect(ww.rows.find((r) => r.teamId === "A")!.value).toBe(20);
  });
});
