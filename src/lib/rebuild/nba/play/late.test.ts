import { describe, expect, it } from "vitest";
import type { NAttrs } from "../types";
import { holds, hunts, stalls } from "./late";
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
const up = (s: HoopSim) => {
  for (let i = 0; i < 600 && !(s.phase === "live" && s.ball.state === "held"); i++) s.step();
  return s.ents[s.ball.holder]!;
};

describe("the end of a close game (late.ts)", () => {
  it("ahead, he keeps it; off, nothing changes", () => {
    for (const wise of [true, false]) {
      const s = ending(40, [70, 66], wise), h = up(s);
      expect(stalls(s, h, false)).toBe(wise);
      expect(stalls(s, h, true)).toBe(false);
    }
  });
  it("tied, he holds for the last shot and then goes", () => {
    const s = ending(20, [70, 70], true), h = up(s);
    expect(stalls(s, h, false)).toBe(true);
    s.gclock = 5 * 60;
    expect(stalls(s, h, false)).toBe(false);
  });
  it("down three, only a three will do", () => {
    const s = ending(20, [67, 70], true), h = up(s);
    expect(hunts(s, h)).toBe(true);
    expect(holds(s, h, { kind: "jumper", three: false })).toBe(true);
    expect(holds(s, h, { kind: "jumper", three: true })).toBe(false);
  });
  it("behind, the computer fouls under 35 seconds", () => {
    let on = 0;
    let off = 0;
    for (let seed = 1; seed <= 6; seed++) {
      for (const wise of [true, false]) {
        const s = run(ending(30, [72, 68], wise, seed));
        const n = s.events.filter((e) => e.k === "foul" && s.ents[e.by]!.team === 1).length;
        if (wise) on += n;
        else off += n;
      }
    }
    expect(on).toBeGreaterThan(off + 3);
  });
});
