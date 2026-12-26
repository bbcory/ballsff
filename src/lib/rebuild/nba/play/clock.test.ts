import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { NAttrs } from "../types";
import { WholeThumb } from "./bot";
import { fineOf, TO_SHOOT } from "./career";
import { HoopSim, HZ, type PPlayer } from "./sim";

const man = (tag: string, k: number): PPlayer => ({ id: `${tag}${k}`, n: `${tag} ${k}`, j: String(k), p: (["PG", "SG", "SF", "PF", "C"] as const)[k % 5]!, ht: 75 + (k % 5) * 2, wt: 205, a: Object.fromEntries("ins mid tp ft hnd pas orb drb pdf idf stl blk ath iq".split(" ").map((x) => [x, 74])) as unknown as NAttrs, td: { us: 60, t3: 50, rim: 50, fd: 50, to: 50, sh: 50 } as PPlayer["td"] });
const team = (tag: string) => Array.from({ length: 10 }, (_, k) => man(tag, k));
/** Every time the shot clock goes up in a whole game: what it was, what it is, and what had just happened. */
function resets(level: "hs" | "college" | "pro" | null, seed: number) {
  const us = team("h");
  if (level) us[1] = { ...us[1]!, id: "me", cx: { f: { ...fineOf(us[1]!) }, feel: true } };
  const s = new HoopSim({ seed, off: [], teams: [us, team("a")], mode: "game", quarter: 5, human: [true, false], arcade: { flow: true, plays: true, stunts: true, ...(level ? { clock: 2 } : {}) }, ...(level ? { career: { team: 0 as const, id: "me", chem: 60, trust: 60, level } } : {}) });
  const t = new WholeThumb(s, 0, makeRng(seed + 1), "ordinary", "ordinary");
  const out: { from: number; to: number; why: string }[] = [];
  let [was, seen, off, start] = [s.clock, s.events.length, s.offTeam, s.clock];
  for (let i = 0; i < 120000 && s.phase !== "final"; i++) {
    t.press();
    s.step();
    const fresh = s.events.slice(seen);
    seen = s.events.length;
    if (s.clock > was + 1) {
      const why = s.offTeam !== off || fresh.some((e) => e.k === "trip" || e.k === "period" || e.k === "flip") ? "new" : fresh.some((e) => e.k === "reb" && e.off) ? "oreb" : fresh.some((e) => e.k === "foul") ? "foul" : "other";
      out.push({ from: was / HZ, to: s.clock / HZ, why });
    }
    off = s.offTeam;
    was = s.clock;
  }
  return { out, start: start / HZ };
}

describe("the shot clock is its level's, every time it is set", () => {
  for (const level of ["hs", "college", "pro", null] as const) {
    const [full, again] = TO_SHOOT[level ?? "pro"];
    it(`${level ?? "not a career"}: ${full}, and ${again} for a second chance`, () => {
      const all = [1, 2].map((seed) => resets(level, seed));
      for (const { start } of all) expect(start).toBe(full);
      const out = all.flatMap((x) => x.out);
      const of = (why: string) => out.filter((x) => x.why === why);
      expect(of("new").length).toBeGreaterThan(40);
      expect(of("oreb").length).toBeGreaterThan(0);
      // The other team's ball, or a new period: all of it (less what a ball brought in or run down has already used, as before).
      for (const x of of("new")) {
        expect(x.to).toBeLessThanOrEqual(full);
        expect(x.to).toBeGreaterThan(again - 6);
      }
      expect(of("new").filter((x) => x.to > full - 0.1).length).toBeGreaterThan(of("new").length * 0.4);
      // A second chance: never more than that, whatever was left; a foul on the floor gives at least that, and never takes any away.
      for (const x of of("oreb")) expect(x.to).toBeCloseTo(again, 1);
      for (const x of of("foul")) expect(x.to).toBeCloseTo(again, 1);
      expect(of("other")).toEqual([]);
    }, 40000);
  }
});
