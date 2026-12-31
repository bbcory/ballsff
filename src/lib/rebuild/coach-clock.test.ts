import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeRng } from "../games/rng";
import { hurryOf, kicksNow, spikesAfter, takesTimeout } from "./coach-clock";
import { lineupFrom } from "./depth";
import { answerCall, startCall, userGameNow } from "./live";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { pickOffPlay } from "./play/ai";
import { depthOf, newSave, rosterOf } from "./season";
import { Game } from "./sim";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
const save = newSave(pack, 6, 0, 3), L = (t: number) => lineupFrom(depthOf(save, t), rosterOf(save, t));
const play = (i: number, wise?: boolean) => {
  const g = new Game(L(i % 32), L((i * 7 + 9) % 32), makeRng(i), { keepPlays: true, ...(wise === undefined ? {} : { wise }) });
  g.run();
  return g;
};

describe("the coaches and the clock", () => {
  it("kicks while there is still time, keeps a timeout, spikes only for a kick", () => {
    expect([kicksNow(19, 0), kicksNow(19, 1), kicksNow(8, 1), kicksNow(21, 0)]).toEqual([true, false, true, false]);
    expect([takesTimeout(100, 3, false), takesTimeout(100, 3, true), takesTimeout(100, 1, false), takesTimeout(50, 1, false), takesTimeout(35, 1, true), takesTimeout(130, 3, false), takesTimeout(0, 3, false)]).toEqual([true, false, false, false, true, false, false]);
    expect([spikesAfter(28, 0, 1), spikesAfter(12, 0, 2), spikesAfter(28, 1, 1), spikesAfter(28, 0, 4), spikesAfter(60, 0, 1), spikesAfter(5, 0, 1)]).toEqual([13, 6, null, null, null, null]);
  });
  it("left out or off, every game is the same as before", () => {
    for (let i = 0; i < 25; i++) expect(play(i, false).plays).toEqual(play(i).plays);
  });
  it("no first half ends in range without a kick, and nobody punts behind in overtime", () => {
    for (let i = 0; i < 250; i++) {
      const g = new Game(L(i % 32), L((i * 7 + 9) % 32), makeRng(i), { keepPlays: true, wise: true }), snap = g.snapPlay.bind(g);
      let last = { q: 0, t: 0, can: false, plays: 0 };
      g.snapPlay = () => {
        const [behind, ot, n] = [g.deficit > 0, g.q >= 5, g.plays.length];
        last = { q: g.q, t: g.clock, can: g.fgDistance() <= g.fgRange() + 3, plays: n };
        snap();
        if (ot && behind) expect(g.plays.slice(n).some((p) => p.k === "punt")).toBe(false);
        if (last.q === 2 && last.can && g.clock <= 0) expect(g.plays.slice(n).some((p) => /^(fg|inc|int|fum|sack|xp|two|pen|turnover)/.test(p.k) || p.td), `game ${i}: ${JSON.stringify(g.plays.slice(-2))}`).toBe(true);
      };
      g.run();
    }
  });
  it("the computer throws when it is behind late and keeps it on the ground when it leads", () => {
    const runs = (late?: { q: number; left: number; lead: number }) => { const r = makeRng(5); let n = 0; for (let i = 0; i < 400; i++) n += pickOffPlay(1, 10, 45, r, false, late).kind === "run" ? 1 : 0; return n / 400; };
    expect(runs({ q: 4, left: 50, lead: -4 })).toBeLessThan(0.06);
    expect(runs({ q: 4, left: 100, lead: 4 })).toBeGreaterThan(0.8);
    expect(runs({ q: 1, left: 1500, lead: -4 })).toBe(runs());
    expect([hurryOf({ q: 4, left: 400, lead: -10 }), hurryOf({ q: 4, left: 400, lead: -3 }), hurryOf({ q: 3, left: 50, lead: -3 })]).toEqual(["score", null, null]);
  });
  it("a game begun before it goes on without it", () => {
    const old = newSave(pack, 6, 0, 3), next = newSave(pack, 6, 0, 3);
    if (!userGameNow(old)) return;
    const a = startCall(old, "full")!;
    answerCall(old, a, null);
    expect(old.call?.w).toBeUndefined();
    startCall(old, "full", false, true);
    expect(old.call?.w).toBeUndefined();
    startCall(next, "full", false, true);
    expect(next.call?.w).toBe(1);
  });
});
