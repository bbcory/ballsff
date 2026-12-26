/**
 * With the arcade option off, basketball is the same game it was before the option existed: the fingerprints here were
 * taken from the code as it stood before (a6c21c5), one for every way a game is played. If one changes and you meant to
 * change today's game, take new ones; if you were working on the arcade game, you have leaked into the old one.
 * Dec 26, 2026 (nightly check): the first fingerprints never matched; these are what a6c21c5 itself gives, checked.
 */
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { NAttrs } from "../types";
import { HoopSim, type PPlayer, type SimOptions } from "./sim";

const man = (tag: string, k: number, v: number): PPlayer => {
  const a = (d: number) => Math.max(35, Math.min(96, v + ((k * 7 + d * 5) % 17) - 8));
  const at: NAttrs = { ins: a(1), mid: a(2), tp: a(3), ft: a(4), hnd: a(5) - (k % 5) * 3, pas: a(6), orb: a(7) - 10, drb: a(8), idf: a(9), pdf: a(10), stl: a(11), blk: a(12) - 12, ath: a(13), iq: a(14) };
  return { id: `${tag}${k}`, n: `${tag} ${k}`, j: String(k), p: (["PG", "SG", "SF", "PF", "C"] as const)[k % 5]!, ht: 74 + (k % 5) * 2.4, a: at, td: { us: 50 + k, t3: 50, rim: 50, fd: 45 } };
};
const team = (tag: string, v: number, n = 10) => Array.from({ length: n }, (_, k) => man(tag, k, v));
/** Thumbs all over the place, on every button, for a while. */
function run(o: SimOptions, steps: number, seed: number) {
  const sim = new HoopSim(o);
  const r = makeRng(seed);
  const who = o.human?.[0] === false && o.human?.[1] ? 1 : 0;
  for (let k = 0; k < steps && sim.phase !== "final"; k++) {
    if (k % 24 === 0) sim.stick(who, r.next() * 2 - 1, r.next() * 2 - 1.3);
    if (k % 24 === 12) {
      const x = Math.floor(r.next() * 9);
      if (x === 0) sim.shootDown(who);
      else if (x === 1) sim.shootUp(who);
      else if (x === 2) sim.pass(who);
      else if (x === 3) sim.dribble(who);
      else if (x === 4) sim.contest(who);
      else if (x === 5) sim.steal(who);
      else if (x === 6) sim.swap(who);
      else if (x === 7) sim.call(who, Math.floor(r.next() * 4));
    }
    sim.step();
  }
  let h = 2166136261;
  for (const c of sim.print() + JSON.stringify(sim.events)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(16);
}
const G = { off: [], teams: [team("h", 78), team("a", 76)] as [PPlayer[], PPlayer[]], mode: "game" as const, quarter: 2 };
const start = { q: 3, left: 150, score: [60, 58] as [number, number], fouls: [2, 1] as [number, number], off: 1 as const, pf: [[0, 1, 2], [3]] as [number[], number[]], energy: [[0.8, 0.9], [0.6]] as [number[], number[]] };

describe("with the arcade option off", () => {
  const CASES: [string, SimOptions, string][] = [
    ["shootaround", { seed: 5, off: team("s", 80, 1), feed: true }, "7ad423db"],
    ["offense practice", { seed: 6, off: team("h", 78, 5), def: team("a", 76, 5), mode: "half" }, "971802ae"],
    ["defense practice", { seed: 7, off: team("h", 78, 5), def: team("a", 76, 5), mode: "half", human: [false, true] }, "37d21f6b"],
    ["solo", { ...G, seed: 8, human: [true, false], ease: 0.3 }, "b31ab92"],
    ["computer against computer", { ...G, seed: 9, human: [false, false] }, "a2185b00"],
    ["two phones", { ...G, seed: 10, human: [true, true] }, "80800ed0"],
    ["franchise stretch", { ...G, seed: 11, quarter: 12, human: [true, false], start }, "d2b822c7"],
    ["career stretch", { ...G, seed: 12, quarter: 12, human: [true, false], start, career: { team: 0, id: "h1", chem: 60, trust: 60 } }, "da1ceff1"],
  ];
  for (const [name, o, want] of CASES) it(`${name}: the same game as before`, () => expect(run(o, 60 * 150, 3)).toBe(want));
});
