import { describe, expect, it } from "vitest";
import type { GameAsk } from "../../contract";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { BX } from "@/lib/rebuild/nba/types";
import { CareerGame, type GameTune } from "./game";
import { askFor, mePlayer } from "./made-up";
import { endOf, tripWords, type Trip } from "./trips";

const ARC: GameTune = { ease: 0.3, cpu: 0, arcade: true, sharp: true, shifts: true, flow: true, plays: true, stunts: true };
function night(pos: number, seed: number, tune: GameTune, over: Partial<GameAsk> = {}) {
  const game = new CareerGame(askFor("moments", seed, { player: mePlayer(pos, 1, 25), home: seed % 2 === 0, ...over }), tune), rng = makeRng(seed + 1);
  const spells: { k: string; on: boolean; per: number; had: boolean; atOnce: boolean; mine: boolean; off: number; steps: number; note: string }[] = [];
  while (game.carry()) {
    const h = game.hoop!, w = game.now!, bot = new WholeThumb(h, game.side, rng), me0 = h.me()!, holds = h.handler();
    const x = { k: w.k, on: !!w.on, per: w.per, had: false, atOnce: holds === me0, mine: !!holds && holds.i === me0.man, off: h.offTeam === game.side ? 1 : 0, steps: 0, note: w.note };
    for (; x.steps < 60 * 120; x.steps++) {
      bot.press();
      const over = game.tick();
      if (h.handler() && h.handler() === h.me()) x.had = true;
      if (over) break;
    }
    spells.push(x);
    game.settle();
  }
  return { game, spells, r: game.result() };
}

describe("just the moments, a trip at a time", () => {
  it.each([{ pos: 0, who: "guard" }, { pos: 2, who: "wing" }, { pos: 4, who: "big man" }])("$who: eight a night, five of them his team's with the ball his, two on defense", ({ pos }) => {
    let [n, off, atOnce, had, long, defs, mine] = [0, 0, 0, 0, 0, 0, 0];
    for (let seed = 1; seed <= 12; seed++) {
      const { game, spells, r } = night(pos, seed, { ...ARC, trips: true });
      expect(game.eng.done).toBe(true);
      const reg = spells.filter((x) => x.per < 4);
      expect(reg.length, `seed ${seed}`).toBeGreaterThanOrEqual(6);
      expect(reg.length).toBeLessThanOrEqual(8);
      for (const x of spells) {
        expect(x.off, "he is on the side the trip is about").toBe(x.k === "def" ? 0 : 1);
        expect(x.steps, "it ends").toBeLessThan(60 * 119);
        n++;
        if (x.k === "off") (off++, (atOnce += x.atOnce ? 1 : 0));
        if (x.k === "def") (defs++, (mine += x.mine ? 1 : 0));
        had += x.had ? 1 : 0;
        long = Math.max(long, x.steps / 60);
      }
      expect(reg.filter((x) => !x.on).length, "a page before each pair, no more").toBeLessThanOrEqual(5);
      // The book still adds up: his team's points are its men's points.
      const s = game.eng.sides[game.side];
      expect(s.st.reduce((a, row) => a + row[BX.pts]!, 0 as number)).toBe(s.score);
      expect(r.score[0]).toBe(s.score);
      expect(r.score[0]).not.toBe(r.score[1]);
    }
    expect(off / n).toBeGreaterThan(0.55);
    if (pos < 3) expect(atOnce / off, "the ball is his as it begins").toBeGreaterThan(0.95);
    if (pos === 4) expect(atOnce / off, "or down low every other time").toBeGreaterThan(0.45);
    if (pos < 3) expect(mine / defs, "and on defense his man has it").toBeGreaterThan(0.9);
    expect(had / n, "he has the ball in more than half of them").toBeGreaterThan(0.6);
  }, 60_000);
  it("without it the short game is what it was, to the last number", () => {
    for (let seed = 1; seed <= 4; seed++) {
      const a = night(1, seed, ARC), b = night(1, seed, { ...ARC, trips: false });
      expect(b.r).toEqual(a.r);
      expect(a.spells.some((x) => ["off", "ask", "def"].includes(x.k))).toBe(false);
      // Not in the look without arcade, and not in the long game.
      expect(night(1, seed, { trips: true }).r).toEqual(night(1, seed, {}).r);
    }
    const full = (tune: GameTune) => { const g = new CareerGame(askFor("full", 3), tune); g.carry(); return [g.now, g.coach?.minutes()]; };
    expect(full({ ...ARC, trips: true })).toEqual(full(ARC));
  }, 60_000);
  it("the same night again is the same night", () => {
    expect(night(0, 5, { ...ARC, trips: true }).r).toEqual(night(0, 5, { ...ARC, trips: true }).r);
  });
  it("behind or level the last one is his shot, in front it is the stop, and it is said", () => {
    const two = (): Trip[] => [{ per: 3, from: 60, k: "def", first: true }, { per: 3, from: 35, k: "off", first: false }];
    for (const [lead, last] of [[-3, "off"], [0, "off"], [4, "def"]] as const) {
      const t = two();
      endOf(t, 0, lead);
      expect(t[1]!.k).toBe(last);
      expect(new Set(t.map((x) => x.k)).size).toBe(2);
    }
    expect(tripWords({ per: 3, from: 35, k: "off" }, -2, false).note).toBe("Down 2. Your ball.");
    expect(tripWords({ per: 3, from: 35, k: "def" }, 3, false).note).toBe("Up 3. One stop.");
    // (A big man's man doesn't bring it up: he isn't told so.)
    expect(tripWords({ per: 2, from: 120, k: "def" }, 3, true).note).not.toMatch(/Your man/);
    expect(tripWords({ per: 0, from: 480, k: "off" }, 0, true, true).note).toMatch(/You have it/);
    expect(tripWords({ per: 0, from: 200, k: "ask" }, -9, false)).toEqual({ title: "3:20 left in the first", note: "They have to find you. Cut, or call for it." });
  });
  it("letting the rest be played for him ends it", () => {
    const g = new CareerGame(askFor("moments", 4), { ...ARC, trips: true });
    expect(g.carry()).toBe(true);
    g.simRest();
    expect(g.carry()).toBe(false);
    expect(g.eng.done).toBe(true);
  });
  it("what is played for him counts in his grade: a big night after he let go is a good one, a poor one isn't", () => {
    const nights = Array.from({ length: 24 }, (_, i) => {
      const g = new CareerGame(askFor("moments", 40 + i), { ...ARC, trips: true });
      g.carry();
      g.simRest();
      const r = g.result(), s = r.stats;
      expect(r.grade).toBeGreaterThanOrEqual(0);
      expect(r.grade).toBeLessThanOrEqual(100);
      return { grade: r.grade, much: (s["pts"]! + s["reb"]! + s["ast"]! * 1.5 + s["stl"]! * 2 + s["blk"]! * 2 - s["tov"]! * 1.5 - (s["fga"]! - s["fgm"]!)) / Math.max(1, s["min"]!) };
    }).sort((a, b) => a.much - b.much), mean = (xs: typeof nights) => xs.reduce((n, x) => n + x.grade, 0) / xs.length;
    expect(mean(nights.slice(-8))).toBeGreaterThan(mean(nights.slice(0, 8)) + 12);
  });
});
