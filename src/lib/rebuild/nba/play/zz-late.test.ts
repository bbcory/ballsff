import { it } from "vitest";
import type { NAttrs } from "../types";
import { HoopSim, type PPlayer, type SimOptions } from "./sim";

const man = (tag: string, k: number): PPlayer => ({ id: `${tag}${k}`, n: `${tag} ${k}`, j: String(k), p: (["PG", "SG", "SF", "PF", "C"] as const)[k % 5]!, ht: 75 + (k % 5) * 2, wt: 205, a: Object.fromEntries("ins mid tp ft hnd pas orb drb pdf idf stl blk ath iq".split(" ").map((x) => [x, 76])) as unknown as NAttrs, td: { us: 50, t3: 50, rim: 50, fd: 45 } as PPlayer["td"] });
const team = (tag: string) => Array.from({ length: 10 }, (_, k) => man(tag, k));
/** The last `left` seconds of a game at `score`, both sides the computer's, the first one with the ball. */
const ending = (left: number, score: [number, number], wise: boolean, seed = 3) =>
  new HoopSim({ seed, off: [], teams: [team("h"), team("a")], mode: "game", quarter: 4, human: [false, false], arcade: { flow: true, plays: true, clock: 2 }, start: { q: 4, left, score: [...score], fouls: [5, 5], off: 0, pf: [[], []], energy: [[], []] }, ...(wise ? { lateWise: true as const } : {}) } as SimOptions);
const run = (s: HoopSim, steps = 60 * 600) => {
  for (let i = 0; i < steps && s.phase !== "final" && s.q === 4; i++) s.step();
  return s;
};
it("twenty close endings, before and after", { timeout: 900_000 }, () => {
  const margins = [-3, -2, -1, 0, 1, 2, 3, -4, 4, 6];
  for (const wise of [false, true]) {
    let home = 0, tied = 0, leader = 0, led = 0, steps = 0, longest = 0, fouls = 0;
    for (let n = 0; n < 20; n++) {
      const d = margins[n % margins.length]!;
      const s = run(ending(60, [70 + d, 70], wise, 100 + n));
      const by = s.score[0]! - s.score[1]!;
      if (by > 0) home++;
      if (by === 0) tied++;
      if (d !== 0) (led++, Math.sign(by) === Math.sign(d) && leader++);
      steps += s.n;
      longest = Math.max(longest, s.n);
      fouls += s.events.filter((e) => e.k === "foul").length;
    }
    console.log(`LATE ${wise ? "on" : "off"} | team with the ball first won ${home}/20, to overtime ${tied} | whoever led at 1:00 won ${leader}/${led} | last minute ${(steps / 20 / 60).toFixed(0)} s of real time, longest ${(longest / 60).toFixed(0)} s | fouls ${(fouls / 20).toFixed(1)}`);
  }
});
