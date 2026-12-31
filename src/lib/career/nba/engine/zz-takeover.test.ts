// (Item 183: how often each kind of takeover fills and is used, by position. Played by the scripted thumb on full games. Not for the app.)
import { it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { forceArcade } from "@/lib/rebuild/arcade";
import { begin, testKit } from "../world/testkit";
import { hsAsk } from "../world/hs";
import { CareerGame } from "./game";
import { Thumb } from "./thumb";
type A = any; // eslint-disable-line @typescript-eslint/no-explicit-any

it("item 183, takeovers by position", { timeout: 2_400_000 }, () => {
  forceArcade(true);
  const k = testKit();
  for (const pos of ["PG", "SF", "C"]) {
    const s = begin(k, { pos: pos as A, build: 1, up: 6 }) as A;
    for (const id of ["sig.downhill", "sig.zone", "sig.maestro", "sig.lockin", "sig.glass"]) {
      const sum = { games: 0, lit: 0, any: 0, first: 0, full: 0, pts: 0, ast: 0, reb: 0, stl: 0, blk: 0, mins: 0 };
      for (let g = 0; g < 16; g++) {
        const i = g % 5;
        s.world.hs.games[i].str = 50;
        const ask0 = hsAsk(s.world, s.player, i, "full") as A;
        const player = { ...ask0.player, pie: { skill: {}, body: {}, open: true, main: id } };
        const ask = { ...ask0, player, seed: ask0.seed + g * 101, role: { starter: true, share: 0.7 }, trust: 60, chem: 60 } as A;
        const game = new CareerGame(ask, { ease: 0.3, cpu: 0, arcade: true, shifts: true, trips: true, flow: true, plays: true, stunts: true, guard: true, read: true } as A) as A, rng = makeRng(900 + g);
        let guard = 0, lit = 0, peak = 0;
        while (game.carry() && guard++ < 60) {
          const h = game.hoop, th = new Thumb(h, rng, 0.7);
          let seen = 0, over = false, n = 0;
          while (!over && n++ < 200000) {
            if (h.sigReady) h.takeOver();
            th.press();
            over = game.tick();
            peak = Math.max(peak, h.sigHeat);
            for (; seen < h.events.length; seen++) if (h.events[seen].k === "badge" && h.events[seen].id === id) lit++;
            if (h.events.length > 4000) (h.events.length = 0), (seen = 0);
          }
          game.settle();
        }
        const r = game.result() as A, st = (r.stats ?? {}) as Record<string, number>;
        sum.games++; sum.lit += lit; if (lit) sum.any++; if (lit > 1) sum.first++; sum.full = Math.max(sum.full, peak);
        for (const x of ["pts", "ast", "reb", "stl", "blk"] as const) sum[x] += st[x] ?? 0; sum.mins += st["min"] ?? 0;
      }
      const f = (x: number) => (x / sum.games).toFixed(1);
      console.log(`TAKE ${pos} ${id} lit/game ${f(sum.lit)} games-with ${sum.any}/${sum.games} twice ${sum.first} | ${f(sum.pts)} pts ${f(sum.ast)} ast ${f(sum.reb)} reb ${f(sum.stl)} stl ${f(sum.blk)} blk ${f(sum.mins)} min`);
    }
  }
});
