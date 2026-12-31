import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LAST, lastShotSim, LastTry, type TryResult } from "./last-shot";
import { HZ, toPlayer, type PPlayer } from "./play/sim";

type P = Parameters<typeof toPlayer>[0] & { t: number; mpg: number };
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as { players: P[] };
const roster = (t: number): PPlayer[] =>
  pack.players
    .filter((p) => p.t === t)
    .sort((a, b) => b.mpg - a.mpg)
    .slice(0, 10)
    .map(toPlayer);
const teams: [PPlayer[], PPlayer[]] = [roster(0), roster(7)];

/** The computer plays both fives. */
function play(seed: number): { r: TryResult; sim: ReturnType<typeof lastShotSim> } {
  const sim = lastShotSim(teams, seed, { human: [false, false] });
  const watch = new LastTry();
  for (let i = 0; i < 90 * HZ; i++) {
    sim.step();
    const r = watch.see(sim);
    if (r) return { r, sim };
  }
  throw new Error(`try ${seed} never ended`);
}

describe("last shot", () => {
  it("starts with 12 seconds, down by 1, his ball", () => {
    const sim = lastShotSim(teams, 3);
    expect([sim.q, sim.gclock, sim.score[0], sim.score[1], sim.offTeam]).toEqual([LAST.q, LAST.left * HZ, LAST.me, LAST.them, 0]);
  });
  it("ends every try, never in overtime, and is won only from ahead", () => {
    const lines = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const { r, sim } = play(seed);
      expect(sim.q, `seed ${seed}`).toBe(LAST.q);
      expect(r.won, `seed ${seed}`).toBe(sim.score[0] > sim.score[1]);
      lines.add(r.line);
    }
    expect(lines.size).toBeGreaterThan(2);
  });
  it("says what happened", () => {
    const at = (me: number, them: number, o: { left?: number; horn?: boolean; theirs?: boolean; shots?: number } = {}) => ({
      score: [me, them] as [number, number],
      gclock: (o.left ?? 3) * HZ,
      phase: (o.horn ? "final" : "live") as never,
      offTeam: (o.theirs ? 1 : 0) as 0 | 1,
      box: [[{ fga: o.shots ?? 0, fta: 0 }], []] as never,
    });
    expect(new LastTry().see(at(99, 100))).toBeNull();
    expect(new LastTry().see(at(101, 100, { left: 0, horn: true }))).toEqual({ won: true, line: "Buzzer beater." });
    const early = new LastTry();
    expect(early.see(at(101, 100, { left: 6, theirs: true }))).toBeNull();
    expect(early.see(at(101, 102, { left: 0, horn: true, theirs: true }))).toEqual({ won: false, line: "Too early, they answered." });
    expect(new LastTry().see(at(99, 100, { theirs: true, shots: 1 }))!.line).toBe("Missed.");
    expect(new LastTry().see(at(99, 100, { theirs: true }))!.line).toBe("Turned it over.");
    expect(new LastTry().see(at(99, 100, { left: 0, horn: true }))!.line).toBe("The buzzer beat you.");
    expect(new LastTry().see(at(100, 100, { horn: true }))!.line).toBe("Tied. A tie isn't a win.");
  });
});
