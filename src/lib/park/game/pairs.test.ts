/** TWO ON TWO at the Cage: the switch is off, the game is played by two a side to 11 and ends, the row counts as it says, and what is kept survives rubbish. */
import { describe, expect, it } from "vitest";
import { ParkGame } from "./game";
import { afterPairs, bestPairs, keepPairs, keptPairs, matesOf, NO_PAIR_ROW, PAIRS, pairOfTwo, pairsOn, pairsSetup, TWOS } from "./pairs";
import { parkSquad } from "./squad";
import { PARK_TEAMS } from "./teams";

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
function play(g: ParkGame, max = 60 * 60 * 40) {
  while (!g.over && g.sim.n < max) g.step();
  return g;
}

describe("TWO ON TWO at the Cage", () => {
  it("is switched on, by its one line", () => {
    expect(PAIRS.on).toBe(true);
    expect(pairsOn()).toBe(true);
  });
  it("his mate is one of the squad's own two, and each of the eight teams sends its guard and one other of its own men, unchanged", () => {
    const [, a, b] = parkSquad(null);
    expect(matesOf(null)).toEqual([a, b]);
    for (let n = 1; n <= PARK_TEAMS.length; n++) {
      const p = pairOfTwo(n), team = PARK_TEAMS[n - 1]!;
      expect(p.team.id).toBe(team.id);
      expect(p.men[0]).toBe(team.players[0]);
      expect(team.players.slice(1)).toContain(p.men[1]);
    }
    expect(pairOfTwo(PARK_TEAMS.length + 1).team.id).toBe(PARK_TEAMS[0]!.id);
  });
  it("two a side, the computer playing all four: every game ends at 11 or at the next basket after six minutes, with either mate and against every team", () => {
    let mine = 0, games = 0;
    for (let n = 1; n <= PARK_TEAMS.length; n++)
      for (const mate of [0, 1] as const) {
        const s = pairsSetup(null, mate, n, 100 + n * 7 + mate);
        expect(s.squad).toHaveLength(2);
        expect(s.away!.squad).toHaveLength(2);
        const g = play(new ParkGame({ ...s, seats: [] }));
        const [a, b] = g.sim.score;
        expect(g.over, `team ${n}, mate ${mate}: ${a}:${b} after ${g.sim.n}`).toBe(true);
        expect(Math.max(a, b) >= TWOS.to || g.sim.n >= TWOS.last).toBe(true);
        expect(a).not.toBe(b);
        games++;
        if (a > b) mine++;
      }
    // (Nobody is carried and nobody is shut out: his two win some and lose some.)
    expect(mine).toBeGreaterThan(0);
    expect(mine).toBeLessThan(games);
  }, 300_000);
  it("a win is one more in the row, a loss or walking out ends it and keeps the best", () => {
    let r = afterPairs(NO_PAIR_ROW, [11, 8]);
    expect(r).toMatchObject({ won: true, row: 1, best: 0 });
    r = afterPairs(r, [11, 3]);
    expect(bestPairs(r)).toBe(2);
    r = afterPairs(r, [9, 11]);
    expect(r).toMatchObject({ won: false, row: 0, best: 2 });
    expect(afterPairs({ row: 1, best: 2 }, null)).toMatchObject({ won: false, row: 0, best: 2 });
  });
  it("what is kept on the phone comes back, and rubbish there is nothing kept", () => {
    const s = mem();
    expect(keptPairs(s)).toEqual({ row: 0, best: 0, mate: null });
    keepPairs({ row: 3, best: 5, mate: 1 }, s);
    expect(keptPairs(s)).toEqual({ row: 3, best: 5, mate: 1 });
    s.setItem("bb.park.cage.pairs", "{not json");
    expect(keptPairs(s)).toEqual({ row: 0, best: 0, mate: null });
    s.setItem("bb.park.cage.pairs", JSON.stringify({ row: -4, best: "x", mate: 7 }));
    expect(keptPairs(s)).toEqual({ row: 0, best: 0, mate: null });
  });
});
