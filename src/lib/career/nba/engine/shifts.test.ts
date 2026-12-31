import { describe, expect, it } from "vitest";
import type { GameAsk } from "../../contract";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { CareerGame, type GameTune } from "./game";
import { askFor } from "./made-up";
import type { Bench } from "./shifts";

const ON: GameTune = { arcade: true, sharp: true, shifts: true, flow: true, plays: true, stunts: true };
/** A whole game by a scripted thumb. `sim` = which shifts (by number) are handed over. */
function play(ask: GameAsk, o: { tune?: GameTune; skip?: number[] } = {}) {
  const g = new CareerGame(ask, o.tune ?? ON);
  const rng = makeRng(ask.seed + 5);
  const benches: Bench[] = [];
  const shifts: { k: string; per: number; from: number; out: number; sat: string | null }[] = [];
  let steps = 0;
  const keep = () => g.bench && benches.push(g.bench);
  while (g.carry()) {
    keep();
    if (o.skip?.includes(shifts.length)) {
      shifts.push({ k: "sim", per: g.now!.per, from: g.now!.from, out: 0, sat: null });
      g.simShift();
      continue;
    }
    const w = g.now!;
    const t = new WholeThumb(g.hoop!, g.side, rng, "ordinary", "ordinary");
    do (t.press(), steps++);
    while (!g.tick());
    shifts.push({ k: w.k, per: w.per, from: w.from, out: Math.max(0, g.hoop!.gclock / 60), sat: g.sat });
    g.settle();
  }
  keep();
  return { g, benches, shifts, steps, r: g.result() };
}
const starter = (seed: number) => askFor("full", seed);
const bench = (seed: number) => askFor("full", seed, { role: { starter: false, share: 0.35 }, trust: 50 });

describe("every shift the coach gives him", () => {
  it("is his to play: none of his minutes are played for him", () => {
    for (const ask of [starter(3), starter(4), bench(5), bench(6)]) {
      const { g, r } = play(ask);
      // (A possession that starts with a couple of seconds on the clock is left to the engine.)
      expect(Math.abs(r.stats["min"]! - g.byHand.sec / 60)).toBeLessThan(0.4);
    }
  }, 60_000);

  it("adds up: the score, his line and a basket of the box", () => {
    const { g, r } = play(starter(7));
    expect(g.over).toBe(true);
    for (const s of g.eng.sides) {
      expect(s.st.reduce((a, row) => a + row[2]!, 0)).toBe(s.score);
      expect(Math.round(s.st.reduce((a, row) => a + row[1]!, 0) / 60)).toBe(240 + Math.max(0, g.eng.per - 3) * 25);
    }
    expect(r.stats["pts"]).toBe(2 * (r.stats["fgm"]! - r.stats["tpm"]!) + 3 * r.stats["tpm"]! + r.stats["ftm"]!);
  }, 30_000);

  it("gives the same game for the same seed and thumbs", () => {
    const [a, b] = [play(bench(9)), play(bench(9))];
    expect(b.r).toEqual(a.r);
    expect(b.shifts).toEqual(a.shifts);
    expect(b.benches).toEqual(a.benches);
  }, 30_000);

  it("shows what really happened while he sat", () => {
    let relief = 0;
    for (const ask of [starter(11), bench(12), bench(13)]) {
      for (const b of play(ask).benches) {
        const last = b.lines.at(-1);
        // The last line is the score he comes back to, and every line only ever adds.
        if (last) expect([last.us, last.them]).toEqual(b.after);
        let [us, them] = b.before;
        for (const l of b.lines) {
          expect(l.us + l.them).toBe(us + them + l.pts);
          [us, them] = [l.us, l.them];
        }
        if (b.relief) {
          relief++;
          expect(b.lines.filter((l) => l.his).reduce((n, l) => n + l.pts, 0)).toBe(b.relief.pts);
        }
      }
    }
    expect(relief).toBeGreaterThan(3);
  }, 60_000);

  it("always says why he came out", () => {
    for (let seed = 20; seed < 26; seed++) {
      const { benches, shifts } = play(seed % 2 ? starter(seed) : bench(seed));
      for (const b of benches.slice(1)) expect(b.why?.text).toBeTruthy();
      expect(shifts.length).toBeLessThanOrEqual(14);
    }
  }, 90_000);

  it("the man who comes on for him is the man the bench talks about", () => {
    let [same, all] = [0, 0];
    for (let seed = 40; seed < 52; seed++) {
      const g = new CareerGame(seed % 2 ? starter(seed) : bench(seed), ON);
      const rng = makeRng(seed);
      let on = "";
      while (g.carry()) {
        if (on && g.bench?.relief) (all++, (same += +(g.bench.relief.name === on)));
        const t = new WholeThumb(g.hoop!, g.side, rng, "ordinary", "ordinary");
        do t.press();
        while (!g.tick());
        on = !g.hoop!.me() && g.leaving ? g.leaving.name : "";
        g.settle();
      }
    }
    expect(all).toBeGreaterThan(10);
    expect(same).toBe(all);
  }, 60_000);

  it("a man at the end of the bench who chooses to play gets in, and nobody loses his minutes at the table", () => {
    for (let seed = 60; seed < 70; seed++) expect(play(askFor("full", seed, { role: { starter: false, share: 0.07 } })).r.stats["min"]!, `seed ${seed}`).toBeGreaterThan(0);
    let [got, plan] = [0, 0];
    for (let seed = 70; seed < 80; seed++) {
      const ask = askFor("full", seed, { role: { starter: false, share: 0.25 } });
      plan += new CareerGame(ask, ON).coach!.minutes();
      got += play(ask).r.stats["min"]!;
    }
    // (He waits for a whistle to go in, and for one to come out.)
    expect(got / plan).toBeGreaterThan(0.8);
    expect(got / plan).toBeLessThan(1.3);
  }, 90_000);

  it("a shift he hands over is played by the engine, and only that one", () => {
    const { g, r, shifts } = play(starter(31), { skip: [1] });
    expect(shifts[1]!.k).toBe("sim");
    expect(shifts.length).toBeGreaterThan(2);
    expect(g.byHand.sec / 60).toBeLessThan(r.stats["min"]! - 1.5);
    expect(g.byHand.sec / 60).toBeGreaterThan(r.stats["min"]! * 0.4);
  }, 30_000);

  it("leaves Moments alone, and the old Full without it", () => {
    const m = askFor("moments", 41);
    expect(new CareerGame(m, ON).stretches).toEqual(new CareerGame(m, { arcade: true, sharp: true }).stretches);
    const old = new CareerGame(starter(42), { arcade: true, sharp: true });
    expect(old.coach).toBeNull();
    expect(old.stretches.length).toBeGreaterThanOrEqual(3);
  });
});
