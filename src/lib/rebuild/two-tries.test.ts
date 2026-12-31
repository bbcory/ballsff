import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeRng } from "../games/rng";
import { goesForTwo, tryAdvice } from "./coach-clock";
import { lineupFrom } from "./depth";
import { answerCall, startCall } from "./live";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { depthOf, newSave, rosterOf } from "./season";
import { encodePlayed, Game } from "./sim";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack, save = newSave(pack, 6, 0, 3), L = (t: number) => lineupFrom(depthOf(save, t), rosterOf(save, t));
const played = (td: boolean, y = 3) => encodePlayed({ k: "run", y: td ? 5 : y, air: 0, who: undefined, by: undefined, td, oob: false, pid: "power" } as never);

describe("two-point tries", () => {
  it("the coach's card", () => {
    expect([-2, -5, -8, -9, -10, -16, 1, 5].map((l) => goesForTwo(l, 4, 300))).toEqual([true, true, true, true, true, true, true, true]);
    expect([goesForTwo(1, 4, 800), goesForTwo(-8, 4, 700), goesForTwo(-2, 3, 500), goesForTwo(-5, 3, 500), goesForTwo(-2, 2, 30), goesForTwo(0, 4, 10), goesForTwo(-1, 4, 10)]).toEqual([false, false, true, false, false, false, false]);
    for (let l = -20; l <= 20; l++) for (const q of [1, 3, 4, 5]) expect(tryAdvice(l, q, 100).length).toBeGreaterThan(8);
    expect([tryAdvice(-2, 4, 60), tryAdvice(-1, 4, 5), tryAdvice(0, 4, 5)]).toEqual(["A two ties it.", "The kick ties it.", "The kick puts us ahead."]);
  });
  it("by the card there are no dice: every try is one the card says", () => {
    let twos = 0;
    for (let i = 0; i < 200; i++) {
      const g = new Game(L(i % 32), L((i * 7 + 9) % 32), makeRng(i), { keepPlays: true, wise: true, card: true }), td = g.touchdown.bind(g);
      g.touchdown = (side, a, b) => {
        const lead = g.score[side]! + 6 - g.score[side === 0 ? 1 : 0]!, [q, left, k] = [g.q, g.clock, g.plays.length];
        td(side, a, b);
        const p = g.plays.slice(k).find((x) => ["xp", "xpx", "two", "twox"].includes(x.k));
        if (p) expect(p.k.startsWith("two"), `${lead} in ${q}`).toBe(goesForTwo(lead, q, left));
        if (p?.k.startsWith("two")) twos++;
      };
      g.run();
    }
    expect(twos).toBeGreaterThan(5);
  });
  it("Franchise: he is asked after his own touchdown, plays the one down, and a reload finds the same game", () => {
    const seen = { kick: 0, go: 0, good: 0, bad: 0 };
    for (let seed = 1; seed <= 5; seed++) {
      const s0 = newSave(pack, 6, 0, seed), s = startCall(s0, "jumpoff", false, true)!, me = s.side;
      expect(s0.call?.tt).toBe(1);
      const at = (g: typeof s.game) => [g.q, g.clock, ...g.score, g.down, g.yl, g.plays.length, g.waiting?.kind];
      for (let n = 0; n < 200 && !s.game.over && s.game.waiting; n++) {
        const w = s.game.waiting, was = s.game.score[me]!, foe = s.game.score[1 - me]!;
        if (w.kind === "two") {
          const go = (seen.kick + seen.go) % 2 === 0;
          const from = s.game.plays.length;
          answerCall(s0, s, go ? "go" : "kick");
          if (!go) { seen.kick++; expect(s.game.plays[from]!.k).toMatch(/^xpx?$/); expect(s.game.plays[from]!.s![me] - was).toBe(s.game.plays[from]!.k === "xp" ? 1 : 0); continue; }
          seen.go++;
          expect([s.game.waiting?.kind, s.game.waiting?.two, s.game.waiting?.yl, s.game.waiting?.togo]).toEqual(["off", true, 95, 5]);
          expect(at(startCall(structuredClone(s0), "jumpoff")!.game)).toEqual(at(s.game));
          const good = seen.go % 3 !== 0, yds = s.game.team[me].yds, k = s.game.plays.length;
          answerCall(s0, s, played(good));
          expect(s.game.team[me].yds === yds || s.game.plays.slice(k).some((p) => p.o === me && ["run", "pass", "sack", "scr", "kneel"].includes(p.k))).toBe(true);
          expect(s.game.plays[k]!.k).toBe(good ? "two" : "twox");
          good ? seen.good++ : seen.bad++;
          // (The score written down with the try: up to his next question others may have scored.)
          expect(s.game.plays[k]!.s![me] - was).toBe(good ? 2 : 0);
          void foe;
          continue;
        }
        answerCall(s0, s, w.kind === "off" ? encodePlayed({ k: "run", y: 14, air: 0, who: undefined, by: undefined, td: w.yl + 14 >= 100, oob: false, pid: "stick" } as never) : null);
      }
    }
    expect([seen.kick > 1, seen.good > 1, seen.bad > 1], JSON.stringify(seen)).toEqual([true, true, true]);
  });
  it("a game begun before has neither the card nor the question", () => {
    const s0 = newSave(pack, 6, 0, 2);
    startCall(s0, "jumpoff");
    startCall(s0, "jumpoff", false, true);
    expect(s0.call?.tt).toBeUndefined();
  });
});
