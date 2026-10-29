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
