import { describe, expect, it } from "vitest";
import { expectedPickValue, isStartupPick, parseStartupPick, snakeOverall, startupBalanceProblem, startupPickKey, startupPickLabel } from "../src/lib/startup-picks";
import { projectedSlotPct, windowPlans, pastPrime } from "../src/lib/dynasty";

describe("startup pick keys", () => {
  it("round-trips and is told apart from rookie picks", () => {
    const k = startupPickKey(3, "team-uuid-1");
    expect(k).toBe("su:3:team-uuid-1");
    expect(parseStartupPick(k)).toEqual({ round: 3, originalTeamId: "team-uuid-1" });
    expect(isStartupPick("4f1c0d3e-0000-0000-0000-000000000000")).toBe(false);
    expect(parseStartupPick("su:x:t")).toBe(null);
  });
  it("snake order: odd rounds go 1→n, even rounds n→1", () => {
    expect(snakeOverall(1, 4, 12)).toEqual({ overall: 4, inRound: 4 });
    expect(snakeOverall(2, 4, 12)).toEqual({ overall: 21, inRound: 9 });
    expect(snakeOverall(2, 12, 12)).toEqual({ overall: 13, inRound: 1 });
    expect(startupPickLabel(2, 9)).toBe("Startup 2.09");
  });
});

describe("startup balance rule", () => {
  const pick = (id: string, from: string, to: string) => ({ kind: "pick" as const, id, from, to });
  const player = (id: string, from: string, to: string) => ({ kind: "player" as const, id, from, to });
  it("pick for pick is fine", () => {
    expect(startupBalanceProblem([pick("su:1:A", "A", "B"), pick("su:2:B", "B", "A")])).toBe(null);
  });
  it("two picks for one is blocked", () => {
    expect(startupBalanceProblem([pick("su:1:A", "A", "B"), pick("su:2:B", "B", "A"), pick("su:3:B", "B", "A")], (id) => id)).toContain("A would send 1 player or startup pick and get 2");
  });
  it("a drafted player for a pick keeps both rosters the same size", () => {
    expect(startupBalanceProblem([player("p1", "A", "B"), pick("su:5:B", "B", "A")])).toBe(null);
  });
  it("rookie picks don't count either way", () => {
    expect(startupBalanceProblem([pick("su:1:A", "A", "B"), pick("su:1:B", "B", "A"), pick("rookie-uuid", "B", "A"), pick("rookie-2", "B", "A")])).toBe(null);
    expect(startupBalanceProblem([pick("su:1:A", "A", "B"), pick("rookie-uuid", "B", "A")])).not.toBe(null);
  });
  it("works for three-team deals", () => {
    expect(startupBalanceProblem([pick("su:1:A", "A", "B"), pick("su:1:B", "B", "C"), pick("su:1:C", "C", "A")])).toBe(null);
    expect(startupBalanceProblem([pick("su:1:A", "A", "B"), pick("su:1:C", "C", "B")])).not.toBe(null);
  });
});

describe("startup pick value", () => {
  const available = [100, 90, 80, 70, 60];
  it("is the player expected to be there", () => {
    expect(expectedPickValue(1, 1, available)).toBe(100);
    expect(expectedPickValue(3, 1, available)).toBe(80);
    expect(expectedPickValue(12, 10, available)).toBe(80);
    expect(expectedPickValue(99, 1, available)).toBe(60);
    expect(expectedPickValue(1, 1, [])).toBe(0);
  });
});



describe("projected rookie pick slot", () => {
  it("leans on the standings as the season goes", () => {
    expect(projectedSlotPct(0, 12, 0, 14)).toBe(0.5);
    expect(projectedSlotPct(0, 12, 14, 14)).toBe(0);
    expect(projectedSlotPct(11, 12, 7, 14)).toBe(0.75);
    expect(projectedSlotPct(0, 1, 7, 14)).toBe(null);
  });
});

describe("buy / sell plans", () => {
  const p = (id: string, position: string, age: number, value: number) => ({ id, name: id, position, age, value });
  const plans = windowPlans([
    { teamId: "R", window: "rebuild", players: [p("oldRB", "RB", 27, 6000), p("youngWR", "WR", 23, 8000), p("oldBackup", "WR", 30, 900)] },
    { teamId: "C", window: "contend", players: [p("star", "WR", 25, 9000)] },
  ]);
  it("rebuilders sell valuable players past their prime", () => {
    expect(plans.get("R")!.sell.map((x) => x.id)).toEqual(["oldRB"]);
    expect(plans.get("R")!.buy).toEqual([]);
  });
  it("contenders are pointed at those players", () => {
    expect(plans.get("C")!.buy.map((x) => `${x.id}@${x.teamId}`)).toEqual(["oldRB@R"]);
  });
  it("knows when a position ages out", () => {
    expect(pastPrime("RB", 26)).toBe(true);
    expect(pastPrime("WR", 26)).toBe(false);
    expect(pastPrime("QB", 31)).toBe(false);
    expect(pastPrime("K", 40)).toBe(false);
  });
});
