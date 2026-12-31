import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import "@/lib/rebuild/nba/wire";
import { forceArcade } from "@/lib/rebuild/arcade";
import { CareerGame } from "@/lib/career/nba/engine/game";
import { askFor } from "@/lib/career/nba/engine/made-up";
import { makeRng } from "@/lib/games/rng";
import { newSave } from "@/lib/rebuild/nba/league";
import type { NbaPack } from "@/lib/rebuild/nba/pack";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { type Amount, PlayedGame, startPlayed } from "@/lib/rebuild/nba/play/franchise";
import { HoopSim, toPlayer } from "@/lib/rebuild/nba/play/sim";
import { simDay, userGameToday } from "@/lib/rebuild/nba/season";
import { hornOf } from "./horn";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;
beforeAll(() => forceArcade(true));

/** Everything the screen shows for the horns of a night, with the quarter it was in. */
class Watch {
  shows: number[] = [];
  halves: number[] = [];
  said: string[] = [];
  private seen = 0;
  private of: HoopSim | null = null;
  constructor(private readonly online?: { alone: boolean; career?: unknown }) {}
  look(h: HoopSim) {
    if (this.of !== h) [this.of, this.seen] = [h, 0];
    for (; this.seen < h.events.length; this.seen++) {
      const x = hornOf(h.events[this.seen]!, h, this.online);
      if (x?.show) this.shows.push(h.q);
      if (x?.half) this.halves.push(h.q);
      if (x?.say) this.said.push(x.say);
    }
  }
}
/** The last second of the fourth and of so many overtimes is made level. */
const level = (h: HoopSim, overtimes: number) => {
  if (h.q >= 4 && h.q < 4 + overtimes && h.gclock <= 90 && h.phase !== "final") h.score[0] = h.score[1] = Math.max(h.score[0], h.score[1]);
};
const words = (overtimes: number) => ["END OF Q1", "END OF Q2", "END OF Q3", ...(overtimes ? ["END OF REGULATION"] : []), ...Array.from({ length: Math.max(0, overtimes - 1) }, () => "END OF OVERTIME")];

function franchise(overtimes: number, amount: Amount, seed: number) {
  const s = newSave(pack, { slot: 0, team: 3, seed, start: "today" } as Parameters<typeof newSave>[1]);
  for (let k = 0; k < 10 && !userGameToday(s); k++) simDay(s);
  startPlayed(s, true);
  const g = new PlayedGame(s, userGameToday(s)!, amount, { arcade: true, byFt: true, flow: true, plays: true, stunts: true, guard: true }), w = new Watch({ alone: true });
  let last = 0;
  while (g.carry()) {
    const h = g.hoop!;
    for (let n = 0; n < 200_000 && h.phase !== "final"; n++) level(h, overtimes), h.step(), w.look(h);
    last = h.q;
    g.settle();
  }
  return { w, last, over: g.over };
}
function career(overtimes: number, seed: number) {
  const ask = askFor("full", seed), g = new CareerGame(ask, { arcade: true, byFt: true, sharp: true, gold: true, shifts: true, flow: true, plays: true, stunts: true, guard: true }), w = new Watch({ alone: true, career: () => null }), rng = makeRng(seed + 5);
  let last = 0, onIt = false;
  while (g.carry()) {
    const h = g.hoop!, t = new WholeThumb(h, g.side, rng, "ordinary", "ordinary");
    for (let done = false; !done; w.look(h)) level(h, overtimes), t.press(), (done = g.tick());
    [last, onIt] = [h.q, h.phase === "final"];
    g.settle();
  }
  return { w, last, onIt, over: g.over };
}

describe("what a horn means", () => {
  for (const overtimes of [0, 1, 2])
    it(`franchise, ${overtimes} overtimes: the show once, at the real end; every quarter's words and halftime once`, () => {
      for (const [amount, seed] of [[2, 5], [4, 6], [12, 7]] as const) {
        const { w, last, over } = franchise(overtimes, amount, seed);
        expect(over).toBe(true);
        // (Without help from here a game may go to overtime by itself.)
        const ots = last - 4;
        expect(ots).toBeGreaterThanOrEqual(overtimes);
        expect(w.shows, `${amount} minutes`).toEqual([last]);
        expect(w.halves).toEqual([2]);
        expect(w.said).toEqual(words(ots));
      }
    }, 600_000);
  it("franchise, crunch time only: the show once, no halftime he wasn't there for", () => {
    const { w, last } = franchise(1, "crunch", 5);
    expect([w.shows, w.halves, w.said]).toEqual([[last], [], words(last - 4).slice(3)]);
    expect(last).toBeGreaterThanOrEqual(5);
  }, 600_000);
  it("career: never before the real end, once if he is out there for it; no quarter said twice; its own halftime", () => {
    let shown = 0, tied = 0, twice = 0;
    for (const overtimes of [0, 1, 2])
      for (let seed = 3; seed < 9; seed++) {
        const { w, last, onIt, over } = career(overtimes, seed);
        expect(over).toBe(true);
        expect(w.shows, `${overtimes} overtimes, seed ${seed}`).toEqual(onIt ? [last] : []);
        expect(w.halves).toEqual([]);
        for (const q of ["END OF Q1", "END OF Q2", "END OF Q3", "END OF REGULATION"]) expect(w.said.filter((x) => x === q).length).toBeLessThanOrEqual(1);
        expect(w.said.filter((x) => x === "END OF OVERTIME").length).toBeLessThanOrEqual(Math.max(0, last - 5));
        if (onIt) shown++, last === 5 && tied++, last >= 6 && twice++;
      }
    expect([shown > 5, tied > 0, twice > 0], `${shown} ends seen, ${tied} after one overtime, ${twice} after more`).toEqual([true, true, true]);
  }, 600_000);
  it("Play Now and two phones: as they were, a whole game in one", () => {
    const team = (t: number) => pack.players.filter((p) => p.t === t).slice(0, 10).map((p) => toPlayer(p as never));
    for (const online of [undefined, { alone: false }])
      for (const overtimes of [0, 2]) {
        const h = new HoopSim({ seed: 11, off: [], teams: [team(1), team(2)], mode: "game", quarter: 1, human: [false, false], arcade: { flow: true, plays: true } }), w = new Watch(online);
        for (let n = 0; n < 400_000 && h.phase !== "final"; n++) level(h, overtimes), h.step(), w.look(h);
        expect(h.score[0]).toBeGreaterThan(4);
        expect(w.shows).toEqual([h.q]);
        expect(h.q).toBeGreaterThanOrEqual(4 + overtimes);
        // (The third quarter has begun by the time it is asked: the card stands before it.)
        expect(w.halves).toEqual(online ? [] : [3]);
        expect(w.said).toEqual(words(h.q - 4));
      }
  }, 600_000);
});
