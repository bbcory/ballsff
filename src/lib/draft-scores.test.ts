import { describe, it, expect } from "vitest";
import { draftScores } from "./superlatives";

const f = (id: string, position: string, ppg: number) => ({ id, name: id, position, nflTeam: null, headshot: null, injury: null, bye: null, proj: {}, pts: { 1: ppg, 2: ppg, 3: ppg } }) as any;

describe("draftScores", () => {
  it("ranks steals within position by points per game, not raw totals", () => {
    const facts = new Map([["qb1", f("qb1", "QB", 25)], ["qb2", f("qb2", "QB", 24)], ["wr1", f("wr1", "WR", 10)], ["wr2", f("wr2", "WR", 20)]]);
    const draft = [
      { teamId: "a", playerId: "qb1", round: 1, overall: 1, name: "" },
      { teamId: "a", playerId: "wr1", round: 1, overall: 2, name: "" },
      { teamId: "b", playerId: "qb2", round: 9, overall: 90, name: "" },
      { teamId: "b", playerId: "wr2", round: 10, overall: 100, name: "" },
    ];
    const { picks } = draftScores(draft, facts, [1, 2, 3]);
    const late = picks.filter((p) => p.round >= 9).map((p) => ({ id: p.name, jump: p.draftRank - p.ppgRank }));
    expect(late.find((x) => x.id === "wr2")!.jump).toBe(1);
    expect(late.find((x) => x.id === "qb2")!.jump).toBe(0);
  });
});
