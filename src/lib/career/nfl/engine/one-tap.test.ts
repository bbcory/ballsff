import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { rebuildPackUrl, type RebuildPack } from "@/lib/rebuild/pack";
import { footAsk } from "../../../../../scripts/film/ask";
import { autoStep } from "./auto";
import { type Kick, kicksSaid, special } from "./kicks";
import { keepSession, openSession } from "./open";

const kick = (k: Partial<Kick>): Kick => ({ kind: "xp", ours: true, good: true, togo: 0, yl: 85, far: 33, back: null, touchback: false, forWhat: null, q: 1, left: 300, text: "", ...k });
describe("one tap to his next down", () => {
  it("what is skipped is said in a line, what is special is still seen", () => {
    expect(kicksSaid([kick({}), kick({ kind: "ko", yl: 35, far: 60, back: 25, to: 30 })])).toBe("Kick is good. They start at their 30.");
    expect(kicksSaid([kick({ kind: "punt", ours: false, yl: 30, far: 40, back: 5 })])).toBe("They punt. We start at our 35.");
    expect(kicksSaid([kick({ kind: "punt", yl: 60, far: 40, touchback: true })])).toBe("We punt. They start at their 20.");
    expect(kicksSaid([kick({ kind: "ko", ours: false, to: 62 })])).toBe("We start at their 38.");
    expect(kicksSaid([])).toBe("");
    expect([kick({ good: false }), kick({ blocked: { by: "x", line: "" } }), kick({ kind: "ko", back: 48 }), kick({ kind: "ko", onside: "got" }), kick({ kind: "fg", forWhat: "win" }), kick({ kind: "ko", td: true })].every(special)).toBe(true);
    expect([kick({}), kick({ kind: "ko", back: 22 }), kick({ kind: "punt", back: 8 }), kick({ kind: "fg" })].some(special)).toBe(false);
  });
});

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack, box = new Map<string, string>(), O = { arcade: true, rotate: false };
beforeEach(() => {
  box.clear();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) };
});
afterEach(() => void delete (globalThis as { localStorage?: unknown }).localStorage);
describe("a passer's own choice after his team's touchdown", () => {
  it("one or two is his, the down for two is in nobody's numbers, and a reload finds the same game", () => {
    let ones = 0, twos = 0, good = 0;
    for (let g = 1; g <= 8; g++) {
      const ask = footAsk(pack, "QB", g, "full"), s = openSession(ask, O), rng = makeRng(g), where = (x: typeof s) => [x.game.q, x.game.clock, ...x.game.score, x.game.yl, x.game.plays.length, x.game.waiting?.kind];
      s.next();
      for (let n = 0; n < 160 && !s.game.over; n++) {
        if (s.asksTwo) {
          const p = (ones + twos) % 2 ? "one" as const : "two" as const;
          expect(s.press(p)).toBe(true);
          p === "one" ? ones++ : twos++;
          keepSession(ask, O, s);
          expect(where(openSession(ask, O))).toEqual(where(s));
        }
        const b = s.next();
        if (!b) break;
        const [n0, had] = [s.reports.length, s.game.stats[s.me.id]?.py ?? 0];
        b.down.sim.snap();
        for (let i = 0; i < 2400 && !b.down.sim.result; i++) autoStep(b.down, 0.8, rng), b.down.step();
        s.done(b.down.report());
        if (b.q.two) {
          expect([b.q.yl, s.reports.length]).toEqual([95, n0]);
          expect(s.game.stats[s.me.id]?.py ?? 0).toBe(had);
          if (s.game.plays.some((x) => x.k === "two")) good++;
          keepSession(ask, O, s);
          expect(where(openSession(ask, O))).toEqual(where(s));
        }
      }
    }
    expect([ones > 1, twos > 1, good > 0]).toEqual([true, true, true]);
  });
  it("a back is never asked: the coach has his card", () => {
    const s = openSession(footAsk(pack, "RB", 3, "full"), O), rng = makeRng(3);
    for (let b = s.next(), n = 0; b && n < 120; b = s.next(), n++) {
      expect([s.asksTwo, b.q.two]).toEqual([null, undefined]);
      b.down.sim.snap();
      for (let i = 0; i < 2400 && !b.down.sim.result; i++) autoStep(b.down, 0.7, rng), b.down.step();
      s.done(b.down.report());
    }
  });
});
