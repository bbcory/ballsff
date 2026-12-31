import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { answerCall, startCall, timeoutCall, twoMinute } from "@/lib/rebuild/live";
import { rebuildPackUrl, type RebuildPack } from "@/lib/rebuild/pack";
import { newSave } from "@/lib/rebuild/season";
import { encodeOff, encodePlayed } from "@/lib/rebuild/sim";
import { footAsk } from "../../../../../scripts/film/ask";
import { autoStep } from "./auto";
import { keepSession, openSession } from "./open";
import type { CareerSession } from "./session";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
const box = new Map<string, string>();
beforeEach(() => {
  box.clear();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) };
});
afterEach(() => void delete (globalThis as { localStorage?: unknown }).localStorage);
const O = { arcade: true, rotate: false };
/** His downs by the thumb of the counts, and `want` before each of them. */
const play = (s: CareerSession, seed: number, want: (s: CareerSession) => boolean) => {
  const rng = makeRng(seed);
  let stop = false;
  for (let b = s.next(), n = 0; b && n < 200 && !stop; b = s.next(), n++) {
    stop = want(s);
    if (stop) break;
    const d = s.next()?.down;
    if (!d) break;
    d.sim.snap();
    for (let i = 0; i < 2400 && !d.sim.result; i++) autoStep(d, 0.8, rng), d.step();
    s.done(d.report());
  }
};
const where = (s: CareerSession) => [s.game.q, s.game.clock, ...s.game.score, ...s.game.timeouts, s.game.down, s.game.togo, s.game.yl, s.game.plays.length];

describe("the passer in the last two minutes", () => {
  it("a timeout gives the seconds back, a spike costs the down, and a reload finds the same game", () => {
    let timeouts = 0, spikes = 0, off = 0;
    for (let g = 1; g <= 14; g++) {
      const ask = footAsk(pack, "QB", g, "full"), s = openSession(ask, O);
      play(s, g, () => {
        const t = s.twoMinute;
        if (!t.left && !t.spike) return (off++, false);
        expect(s.game.halfLeft).toBeLessThanOrEqual(120);
        const [clock, left, n] = [s.game.clock, s.game.timeouts[s.side], s.game.plays.length];
        if (t.left && (g + s.downs.length) % 2 === 0) {
          expect(s.press("timeout")).toBe(true);
          expect(s.game.clock).toBeGreaterThan(clock);
          expect(s.game.timeouts[s.side]).toBe(left - 1);
          expect(s.press("timeout")).toBe(false);
          timeouts++;
        } else if (t.spike) {
          expect(s.press("spike")).toBe(true);
          expect(s.game.plays[n]!.txt).toMatch(/spikes the ball/);
          spikes++;
        }
        keepSession(ask, O, s);
        expect(where(openSession(ask, O))).toEqual(where(s));
        return false;
      });
    }
    expect([timeouts > 3, spikes > 3, off > 100]).toEqual([true, true, true]);
  });
  it("nobody but a passer has them, and not in the old look", () => {
    for (const [pos, arcade] of [["RB", true], ["QB", false]] as const) {
      const s = openSession(footAsk(pack, pos, 3, "full"), { arcade, rotate: false });
      play(s, 3, () => (expect(s.twoMinute).toEqual({ left: null, spike: false }), false));
      box.clear();
    }
  });
  it("Franchise: the same game after a reload, with the timeout and the spike in it", () => {
    let pressed = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const save = newSave(pack, 6, 0, seed), s = startCall(save, "jumpoff", false, true)!, rng = makeRng(seed);
      const again = () => { const x = structuredClone(save); return startCall(x, "jumpoff")!.game; };
      const at = (g: typeof s.game) => [g.q, g.clock, ...g.score, ...g.timeouts, g.down, g.yl, g.plays.length];
      for (let n = 0; n < 160 && !s.game.over && s.game.waiting; n++) {
        const t = twoMinute(save, s), w = s.game.waiting;
        if (t.left) {
          expect(timeoutCall(save, s)).toBe(true);
          expect(timeoutCall(save, s)).toBe(false);
          pressed++;
          expect(at(again())).toEqual(at(s.game));
        } else if (t.spike) {
          answerCall(save, s, encodeOff({ c: "inside", spike: true }));
          pressed++;
          if (!s.game.over) expect(at(again())).toEqual(at(s.game));
          continue;
        }
        answerCall(save, s, w.kind === "off" ? encodePlayed({ k: rng.next() < 0.4 ? "run" : "pass", y: rng.int(9), air: 3, who: undefined, by: undefined, td: false, oob: false, pid: "stick" } as never) : null);
        if (!s.game.over && n % 9 === 0) expect(at(again())).toEqual(at(s.game));
      }
    }
    expect(pressed).toBeGreaterThan(4);
  });
});
