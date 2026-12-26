import { describe, expect, it } from "vitest";
import type { NAttrs } from "../types";
import { fineOf } from "./career";
import { FEEL, tired } from "./ratings";
import { HoopSim, type PPlayer, type SimOptions } from "./sim";

const man = (tag: string, k: number, v: number): PPlayer => ({ id: `${tag}${k}`, n: `${tag} ${k}`, j: String(k), p: (["PG", "SG", "SF", "PF", "C"] as const)[k % 5]!, ht: 75 + (k % 5) * 2, wt: 205, a: { ins: v, mid: v, tp: v, ft: v, hnd: v, pas: v, orb: v, drb: v, idf: v, pdf: v, stl: v, blk: v, ath: v, iq: v } as NAttrs, td: { us: 50, t3: 50, rim: 50, fd: 45 } });
const team = (tag: string) => Array.from({ length: 10 }, (_, k) => man(tag, k, 78));
/** A long shift with his stamina at `sta`. */
function shift(sta: number, more: Partial<SimOptions> = {}) {
  const us = team("h");
  us[1] = { ...us[1]!, id: "me", cx: { f: { ...fineOf(us[1]!), sta } } };
  return new HoopSim({ seed: 3, off: [], teams: [us, team("a")], mode: "game", quarter: 12, human: [true, false], arcade: { flow: true, clock: 2 }, career: { team: 0, id: "me", chem: 60, trust: 60 }, start: { q: 2, left: 12 * 60, score: [20, 20], fouls: [0, 0], off: 0, pf: [[], []], energy: [[], []] }, ...more });
}
const play = (s: HoopSim, left: number) => {
  while (s.phase !== "final" && s.gclock > left * 60 && s.me()) s.step();
  return s;
};

describe("stamina, in an arcade career", () => {
  it("late in a long shift a man who skipped it is spent and one who bought it is not", () => {
    const [poor, good] = [play(shift(68), 4 * 60), play(shift(88), 4 * 60)];
    expect(tired(poor, poor.me()!)).toBeGreaterThan(0.8);
    expect(tired(good, good.me()!)).toBeLessThan(0.35);
    // He is told, once.
    expect(poor.events.filter((e) => e.k === "tired").length).toBe(1);
    expect(good.events.some((e) => e.k === "tired")).toBe(false);
  });
  it("early on nobody notices anything", () => {
    const s = play(shift(68), 9 * 60);
    expect(tired(s, s.me()!)).toBeLessThan(0.35);
  });
  it("is his alone, and the arcade career's alone", () => {
    const s = play(shift(40), 4 * 60);
    for (const e of s.ents) if (e !== s.me()) expect(tired(s, e)).toBe(0);
    const old = play(shift(40, { arcade: undefined as never }), 6 * 60);
    expect(tired(old, old.me()!)).toBe(0);
    expect(FEEL.tired.speed).toBeLessThan(0.15);
  });
});
