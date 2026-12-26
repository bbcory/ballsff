import { describe, expect, it } from "vitest";
import type { NAttrs } from "../types";
import { HoopSim, HZ, type PPlayer, type SimOptions } from "./sim";

const attrs = (v: number): NAttrs => ({ ins: v, mid: v, tp: v, ft: v, hnd: v, pas: v, orb: v, drb: v, idf: v, pdf: v, stl: v, blk: v, ath: v, iq: v });
const squadFor = (tag: string): PPlayer[] =>
  [0, 1].flatMap((b) => (["PG", "SG", "SF", "PF", "C"] as const).map((p, k) => ({ id: `${tag}${b}${p}`, n: `${p} ${tag}`, j: String(b * 5 + k + 1), p, ht: 75 + k * 2, a: attrs(77 - b * 6), td: { us: 50, t3: 45, rim: 50, fd: 50 } })));

/** A game that was closed late in the second quarter, picked up again. */
const from = (more: Partial<SimOptions>): HoopSim => {
  const [h, a] = [squadFor("h"), squadFor("a")];
  const none = h.map(() => 0);
  const full = h.map(() => 1);
  return new HoopSim({ seed: 7, off: [], teams: [h, a], mode: "game", quarter: 3, human: [false, false], start: { q: 2, left: 3, score: [31, 28], fouls: [1, 2], off: 0, pf: [none, [...none]], energy: [full, [...full]] }, ...more });
};
const run = (sim: HoopSim, seconds: number) => {
  for (let n = 0; n < seconds * HZ && sim.phase !== "final"; n++) sim.step();
  return sim;
};

describe("a game picked up again", () => {
  it("goes on past the horn when it is a whole game", () => {
    const sim = run(from({ whole: true }), 60);
    expect(sim.phase).not.toBe("final");
    expect(sim.q).toBe(3);
    expect(sim.score[0]).toBeGreaterThanOrEqual(31);
  });
  it("stops at the horn when it is a stretch of a longer game", () => {
    const sim = run(from({}), 60);
    expect(sim.phase).toBe("final");
    expect(sim.q).toBe(2);
  });
});
