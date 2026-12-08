import { describe, expect, it } from "vitest";
import { haulGrade, rng, runMock, seedOf, simTargets, simulate, usualRange, type SimPick, type SimPlayer } from "../src/lib/rookie-mock-sim";

const players: SimPlayer[] = Array.from({ length: 30 }, (_, i) => ({ id: `p${i + 1}`, pos: ["WR", "RB", "QB", "TE"][i % 4]!, score: Math.round(100 * Math.exp(-i / 9) * 10) / 10 }));
const order: SimPick[] = Array.from({ length: 24 }, (_, i) => ({ pickId: `k${i}`, teamId: `t${i % 12}` }));

describe("one run", () => {
  it("is the same for the same seed and takes each player once", () => {
    const a = runMock(order, players, {}, rng(7)), b = runMock(order, players, {}, rng(7));
    expect(a).toEqual(b);
    expect(new Set(a).size).toBe(a.length);
  });
  it("goes by the board when there is no randomness", () => {
    expect(runMock(order, players, {}, rng(1), { noise: 0 }).slice(0, 5)).toEqual(["p1", "p2", "p3", "p4", "p5"]);
  });
  it("a team that needs a position reaches for it", () => {
    // t0 picks first and badly needs a running back: p2 is the top back.
    expect(runMock(order, players, { t0: { RB: 1.3 } }, rng(1), { noise: 0 })[0]).toBe("p2");
  });
  it("honors a forced pick and stops where asked", () => {
    const out = runMock(order, players, {}, rng(3), { forced: { 0: "p9" }, upTo: 4, noise: 0 });
    expect(out).toEqual(["p9", "p1", "p2", "p3"]);
  });
  it("leans off a position a team already took", () => {
    const two: SimPick[] = [{ pickId: "a", teamId: "x" }, { pickId: "b", teamId: "x" }];
    const pool: SimPlayer[] = [{ id: "w1", pos: "WR", score: 100 }, { id: "w2", pos: "WR", score: 90 }, { id: "r1", pos: "RB", score: 85 }];
    expect(runMock(two, pool, {}, rng(1), { noise: 0 })).toEqual(["w1", "r1"]);
  });
});

describe("many runs", () => {
  const sum = simulate(order, players, {}, seedOf("league:week"), 200);
  it("everyone is there at the first pick and fewer later", () => {
    const top = sum.there.get("p1")!;
    expect(top[0]).toBe(1);
    expect(top[3]!).toBeLessThan(0.2);
    for (let i = 1; i < top.length; i++) expect(top[i]!).toBeLessThanOrEqual(top[i - 1]!);
  });
  it("a late player is usually still there in round one", () => {
    expect(sum.there.get("p25")![11]!).toBeGreaterThan(0.95);
  });
  it("gives the usual range of picks", () => {
    const r = usualRange(sum, "p5")!;
    expect(r.from).toBeGreaterThanOrEqual(1);
    expect(r.to).toBeLessThanOrEqual(9);
    expect(r.from).toBeLessThanOrEqual(r.to);
    expect(usualRange(sum, "p30")).toBeNull();
  });
  it("targets are the most wanted players who are there often enough", () => {
    const rows = players.map((p, i) => ({ id: p.id, rank: i + 1 }));
    const t = simTargets(sum, 6, rows);
    expect(t).toHaveLength(3);
    expect(t.every((x) => x.pct >= 0.35)).toBe(true);
    expect(t[0]!.rank).toBeGreaterThan(3);
    expect(t[0]!.rank).toBeLessThan(t[1]!.rank);
  });
  it("is repeatable", () => {
    const again = simulate(order, players, {}, seedOf("league:week"), 200);
    expect([...again.there.get("p7")!]).toEqual([...sum.there.get("p7")!]);
  });
});

describe("haul grade", () => {
  const byBoard = players.map((p) => p.score);
  it("by the board is a B+", () => expect(haulGrade([{ pickIndex: 2, score: byBoard[2]! }], byBoard)!.letter).toBe("B+"));
  it("a steal grades up and a reach down", () => {
    expect(haulGrade([{ pickIndex: 8, score: byBoard[3]! }], byBoard)!.letter).toMatch(/^A/);
    expect(haulGrade([{ pickIndex: 2, score: byBoard[12]! }], byBoard)!.letter).toMatch(/^[CD]/);
  });
  it("needs a pick", () => expect(haulGrade([], byBoard)).toBeNull());
});
