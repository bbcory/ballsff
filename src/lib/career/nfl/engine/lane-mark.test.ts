import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { startCall } from "@/lib/rebuild/live";
import { rebuildPackUrl, type RebuildPack } from "@/lib/rebuild/pack";
import { LANE } from "@/lib/rebuild/play/sight";
import { newSave } from "@/lib/rebuild/season";
import { footAsk } from "../../../../../scripts/film/ask";
import { autoStep } from "./auto";
import { keepSession, openSession } from "./open";
import type { CareerSession } from "./session";

/** The harder back (Dec 31, 2026): a game begun before it, reopened after the update, goes on down for down as it would have. */
const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack, box = new Map<string, string>(), O = { arcade: true, rotate: false }, KEY = "bb-career-night-nfl";
beforeEach(() => {
  box.clear();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) };
});
afterEach(() => {
  LANE.honest = true;
  delete (globalThis as { localStorage?: unknown }).localStorage;
});
/** His downs with a thumb that follows the light: what came of each, and every light he was shown. */
const downs = (s: CareerSession, n: number, seed: number) => {
  const out: string[] = [], rng = makeRng(seed);
  for (let b = s.next(), i = 0; b && i < n; b = s.next(), i++) {
    const sim = b.down.sim, lit: string[] = [];
    sim.snap();
    for (let k = 0; k < 2400 && !sim.result; k++) {
      autoStep(b.down, 0.8, rng);
      if (sim.lane && sim.phase === "run" && sim.ball.held === s.me.id && k % 8 === 0) sim.steerDir(Math.sin(sim.lane.a), Math.cos(sim.lane.a)), lit.push(sim.lane.a.toFixed(2));
      b.down.step();
    }
    out.push(`${sim.o.play.id} ${sim.result?.kind} ${sim.result?.yards} | ${lit.join(",")}`);
    s.done(b.down.report());
  }
  return out;
};
const ask = (g: number) => footAsk(pack, "RB", g, "full");

describe("the back's honest lane is marked in the game", () => {
  it("career: a stored game without the mark plays the same downs as before the switch, a new one doesn't", () => {
    let other = 0, lights = 0;
    for (let g = 1; g <= 3; g++) {
      // As it was: the switch off, seven downs, then the rest of it.
      LANE.honest = false;
      const s = openSession(ask(g), O);
      downs(s, 7, g);
      keepSession(ask(g), O, s);
      const kept = box.get(KEY)!, rest = downs(openSession(ask(g), O), 14, 50 + g);
      expect(JSON.parse(kept).guess).toBeUndefined();
      // The update comes, and the same stored game is opened again.
      LANE.honest = true;
      const again = openSession(ask(g), O);
      expect(again.guess).toBe(false);
      expect(downs(again, 14, 50 + g)).toEqual(rest);
      lights += rest.filter((x) => /\|\s*\S/.test(x)).length;
      // The same moment in a game that has the mark.
      box.set(KEY, JSON.stringify({ ...JSON.parse(kept), guess: true }));
      const marked = openSession(ask(g), O);
      expect(marked.guess).toBe(true);
      if (JSON.stringify(downs(marked, 14, 50 + g)) !== JSON.stringify(rest)) other++;
      box.clear();
    }
    expect(lights).toBeGreaterThan(5);
    expect(other).toBe(3);
  });
  it("a game begun now has it and keeps it, in the new look only", () => {
    const s = openSession(ask(2), O);
    expect(s.guess).toBe(true);
    keepSession(ask(2), O, s);
    expect([JSON.parse(box.get(KEY)!).guess, openSession(ask(2), O).guess]).toEqual([true, true]);
    box.clear();
    expect(openSession(ask(2), { arcade: false, rotate: false }).guess).toBe(false);
  });
  it("Franchise: the same mark on the game that is being played", () => {
    const a = newSave(pack, 6, 0, 3), b = newSave(pack, 6, 0, 3);
    startCall(a, "jump");
    startCall(a, "jump", false, true);
    startCall(b, "jump", false, true);
    expect([a.call?.ln, b.call?.ln]).toEqual([undefined, 1]);
  });
});
