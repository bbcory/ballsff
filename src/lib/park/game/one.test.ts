import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "./game";
import { afterOne, NO_ROW, ONE, oneMan, oneSetup, riseOf } from "./one";
import { testSquad } from "./teams";
import { ParkThumb } from "./thumbs";

const you = testSquad()[0]!;
function play(number: number, seed: number, kind: "good" | "average" = "good") {
  const g = new ParkGame(oneSetup(you, number, seed));
  const t = new ParkThumb(g, makeRng(seed + 1), kind);
  let [dead, longest, steps] = [0, 0, 0];
  for (; steps < 60 * 60 * 6 && !g.over; steps++) {
    t.press();
    g.step();
    dead = g.checking || g.sim.park!.run || g.sim.phase !== "live" ? dead + 1 : 0;
    longest = Math.max(longest, dead);
  }
  return { g, longest, steps };
}

describe("one on one at the Cage", () => {
  it("is him and one man, to 7 by ones and twos, and whoever is there first has won", () => {
    for (const [n, seed] of [[1, 3], [5, 8], [12, 21]] as const) {
      const { g } = play(n, seed);
      expect(g.over).toBe(true);
      expect(g.sim.ents.length).toBe(2);
      const [a, b] = g.sim.score;
      expect(Math.max(a, b)).toBeGreaterThanOrEqual(ONE.to);
      expect(Math.max(a, b)).toBeLessThanOrEqual(ONE.to + 1);
      expect(Math.min(a, b)).toBeLessThan(ONE.to);
    }
  });
  it("never makes him wait: a basket, and within a second somebody has the ball again", () => {
    for (let seed = 1; seed <= 6; seed++) expect(play(4, seed * 5).longest).toBeLessThanOrEqual(75);
  });
  it("whoever was scored on has it, and it has to go back past the arc", () => {
    const { g } = play(3, 11);
    const ev = g.sim.events;
    let seen = 0;
    ev.forEach((e, k) => {
      if (e.k !== "make") return;
      const next = ev.slice(k + 1).find((x) => x.k === "catch");
      if (next?.k !== "catch") return;
      seen++;
      expect(g.sim.ents[next.e]!.team).not.toBe(g.sim.ents[e.e]!.team);
    });
    expect(seen).toBeGreaterThan(3);
  });
  it("nobody takes it off a man who has just been scored on before he is back past the arc", () => {
    for (let seed = 1; seed <= 8; seed++) {
      const g = new ParkGame(oneSetup(you, 5, seed * 7));
      const t = new ParkThumb(g, makeRng(seed), "average");
      let [at, free] = [0, false];
      for (let i = 0; i < 60 * 60 * 4 && !g.over; i++) {
        t.press();
        const was = g.sim.park!.free;
        g.step();
        free ||= was;
        for (; at < g.sim.events.length; at++) {
          const e = g.sim.events[at]!;
          if (e.k === "steal" && e.how === "strip") expect(was).toBe(false);
        }
      }
      expect(free).toBe(true);
    }
  });
  it("the men come in a fixed order, come back better, and never run out", () => {
    // (The same man, a round later, is better than he was.)
    for (let n = 4; n < 40; n++) expect(riseOf(n + 10)).toBeGreaterThan(riseOf(n));
    expect(oneMan(1).player.n).toBe("Pops");
    expect(new Set(Array.from({ length: 13 }, (_, k) => oneMan(k + 1).player.id)).size).toBe(13);
    expect(oneMan(60).player.n).toBeTruthy();
    // (His team's own man isn't touched.)
    expect(oneMan(5).player.a.pdf).toBeGreaterThan(oneMan(5).team.players[2]!.a.pdf);
  });
  it("a win goes on, a loss ends the row, and walking out is a loss", () => {
    let row = { ...NO_ROW, best: 2 };
    for (const s of [[7, 3], [7, 5], [8, 6]] as const) {
      const r = afterOne(row, s);
      expect(r.lost).toBeNull();
      row = r.next;
    }
    expect(row).toEqual({ won: [[7, 3], [7, 5], [8, 6]], best: 2 });
    expect(afterOne(row, [4, 7])).toEqual({ lost: [4, 7], won: row.won, next: { won: [], best: 3 } });
    expect(afterOne(row, null).next).toEqual({ won: [], best: 3 });
  });
});
