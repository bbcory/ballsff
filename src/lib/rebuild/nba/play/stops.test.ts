import { describe, expect, it } from "vitest";
import { mePlayer, squad } from "@/lib/career/nba/engine/made-up";
import { toGame } from "@/lib/career/nba/engine/player";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "./bot";
import { HoopSim, HZ, type SimOptions } from "./sim";

const me = toGame(mePlayer(1, 1, 25));
const game = (seed: number, stops: boolean, flow = true) =>
  new HoopSim({
    seed, off: [], teams: [[squad("u", 76)[0]!, me, ...squad("u", 76).slice(2)], squad("t", 76)], mode: "game", quarter: 12, human: [true, false],
    start: { q: 2, left: 600, score: [30, 30], fouls: [0, 0], off: 0, pf: [[], []], energy: [[], []] },
    arcade: { clock: 2, ...(flow ? { flow: true, plays: true, stunts: true } : {}) },
    career: { team: 0, id: me.id, chem: 60, trust: 60, ...(stops ? { stops: true } : {}) },
  } as SimOptions);
const run = (sim: HoopSim, seed: number, each: (sim: HoopSim) => void) => {
  const w = new WholeThumb(sim, 0, makeRng(seed), "ordinary", "ordinary");
  while (sim.phase !== "final") (w.press(), sim.step(), each(sim));
};

describe("where play stops in a career game", () => {
  it("nothing is any different while nobody waits and nobody asks", () => {
    for (const flow of [true, false]) {
      const [a, b] = [game(5, false, flow), game(5, true, flow)];
      run(a, 5, () => {});
      run(b, 5, () => {});
      expect(b.score).toEqual(a.score);
      // (Subs of the other nine may come a moment earlier: at the line too, without `flow`.)
      if (flow) expect(b.events).toEqual(a.events);
    }
  }, 30_000);

  it("he only ever leaves on a whistle, and doesn't wait long for one", () => {
    const waits: number[] = [];
    for (let seed = 1; seed <= 8; seed++) {
      const sim = game(seed, true, seed % 3 !== 0);
      let at = 0;
      let phase = "live";
      run(sim, seed, (s) => {
        if (!at && s.gclock < 480 * HZ && s.phase === "live") {
          at = s.gclock;
          s.coach(0, false);
          s.stops!.since = s.n;
        }
        if (at > 0 && !s.me()) {
          waits.push((at - s.gclock) / HZ);
          at = -1;
          const why = [...s.events].reverse().find((e) => e.k === "stop" || (e.k === "foul" && e.shots > 0))!;
          expect(s.n - why.n).toBeLessThan(150);
          expect(phase).toBe("dead");
        }
        phase = s.phase;
      });
      expect(at).toBe(-1);
    }
    waits.sort((a, b) => a - b);
    expect(waits[4]).toBeLessThan(75);
  }, 60_000);

  it("a timeout comes when the ball is in hand, once, and the same team has it afterwards", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const sim = game(seed, true);
      const team = (seed % 2) as 0 | 1;
      let asked = false;
      let back = -1;
      let [stood, after, had] = [-1, -1, -1];
      run(sim, seed, (s) => {
        if (!asked && s.gclock < 500 * HZ) (asked = true), (s.stops!.asked = team);
        const stop = s.events.find((e) => e.k === "stop");
        // The shot clock stands where it stood.
        if (stop && s.phase === "dead" && stood < 0) [stood, had] = [s.clock, s.offTeam];
        if (stop && back < 0 && s.phase === "live") (back = s.offTeam), (after = s.clock);
      });
      const stops = sim.events.filter((e) => e.k === "stop");
      expect(stops).toHaveLength(1);
      expect(stops[0]).toMatchObject({ why: "timeout", team });
      expect(back).toBe(team);
      // (Called after a basket, it is their ball now, with a new clock.)
      if (had === team) expect(Math.abs(after - stood)).toBeLessThan(6);
      else expect(after).toBeGreaterThan(20 * HZ);
    }
  }, 60_000);
});
