import { describe, expect, it } from "vitest";
import { byesFor, simulateOdds, type OddsTeam } from "./playoff-odds";

function league(n: number, weeksPlayed: number, strong: number) {
  const teams: OddsTeam[] = Array.from({ length: n }, (_, i) => ({
    id: `t${i}`,
    name: `T${i}`,
    weekly: new Map(Array.from({ length: weeksPlayed }, (_, w) => [w + 1, i === strong ? 150 : 100])),
    strength: i === strong ? 150 : 100,
  }));
  const games: { week: number; a: string; b: string }[] = [];
  for (let w = 1; w <= 14; w++) for (let i = 0; i < n; i += 2) games.push({ week: w, a: `t${(i + w) % n}`, b: `t${(i + 1 + w) % n}` });
  return { teams, games };
}

describe("playoff odds", () => {
  it("8-team field has no byes, 6-team field gives 2", () => {
    expect(byesFor(8)).toBe(0);
    expect(byesFor(6)).toBe(2);
  });

  it("total playoff odds equal the field size and byes are 0 with 8 of 10", () => {
    const { teams, games } = league(10, 7, 0);
    const out = simulateOdds({ teams, games, currentWeek: 8, regularWeeks: 14, fieldSize: 8, sims: 3000 });
    const total = out.teams.reduce((a, t) => a + t.playoffPct, 0);
    expect(Math.round(total)).toBe(800);
    expect(out.byes).toBe(0);
    expect(out.teams.every((t) => t.byePct === 0)).toBe(true);
    expect(out.weeksLeft).toBe(7);
  });

  it("the clearly stronger team has the best odds and winning helps", () => {
    const { teams, games } = league(10, 7, 3);
    const out = simulateOdds({ teams, games, currentWeek: 8, regularWeeks: 14, fieldSize: 4, sims: 3000 });
    expect(out.teams[0]!.id).toBe("t3");
    const mid = out.teams.find((t) => t.id === "t5")!;
    expect(mid.ifWin!).toBeGreaterThan(mid.ifLose!);
  });

  it("after the regular season odds are locked to the standings", () => {
    const { teams, games } = league(4, 14, 0);
    const out = simulateOdds({ teams, games, currentWeek: 15, regularWeeks: 14, fieldSize: 2, sims: 500 });
    expect(out.weeksLeft).toBe(0);
    expect(out.teams.filter((t) => t.playoffPct === 100).length).toBe(2);
  });
});

describe("league median and points wildcards", () => {
  // Four teams, two weeks played. a beats b twice with tiny scores; c and d score big but d always loses to c.
  const teams: OddsTeam[] = [
    { id: "a", name: "A", weekly: new Map([[1, 60], [2, 60]]), strength: 60 },
    { id: "b", name: "B", weekly: new Map([[1, 50], [2, 50]]), strength: 50 },
    { id: "c", name: "C", weekly: new Map([[1, 140], [2, 140]]), strength: 140 },
    { id: "d", name: "D", weekly: new Map([[1, 130], [2, 130]]), strength: 130 },
  ];
  const games = [1, 2].flatMap((week) => [{ week, a: "a", b: "b" }, { week, a: "c", b: "d" }]);
  const run = (extra: { median?: boolean; wildcards?: number }) => simulateOdds({ teams, games, currentWeek: 3, regularWeeks: 2, fieldSize: 2, sims: 200, ...extra });
  it("the median game adds a result every week to the record", () => {
    const rec = (o: ReturnType<typeof run>, id: string) => o.teams.find((t) => t.id === id)!.record;
    expect(rec(run({}), "a")).toBe("2-0");
    expect(rec(run({ median: true }), "a")).toBe("2-2");
    expect(rec(run({ median: true }), "d")).toBe("2-2");
    expect(rec(run({ median: true }), "c")).toBe("4-0");
  });
  it("on record alone a and c get in; with a points wildcard d takes the last spot", () => {
    const made = (o: ReturnType<typeof run>) => o.teams.filter((t) => t.playoffPct === 100).map((t) => t.id).sort();
    expect(made(run({}))).toEqual(["a", "c"]);
    expect(made(run({ wildcards: 1 }))).toEqual(["c", "d"]);
  });
});
