import { it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { forceArcade } from "@/lib/rebuild/arcade";
import { begin, run, stageOf, testKit } from "../world/testkit";
import { hsAsk } from "../world/hs";
import { CareerGame } from "./game";
import { Thumb } from "./thumb";
type A = any; // eslint-disable-line @typescript-eslint/no-explicit-any

it("what overtime is by hand in a career", { timeout: 1_500_000 }, () => {
  forceArcade(true);
  const k = testKit(), s = begin(k, { pos: "PG" as A, build: 1, up: 6 }) as A;
  let found = 0;
  for (let n = 0; n < 200 && found < 3; n++) {
    s.world.hs.games[n % 5].str = 58;
    const ask0 = hsAsk(s.world, s.player, n % 5, "full"), ask = { ...ask0, seed: ask0.seed + n * 131, role: { starter: true, share: 0.7 }, trust: 60 } as A;
    const g = new CareerGame(ask, { ease: 0.3, cpu: 0, arcade: true, shifts: true, flow: true, plays: true, stunts: true } as A) as A, rng = makeRng(n);
    while (g.carry()) {
      const h = g.hoop, per = g.eng.per, left = g.eng.left, clock = h.gclock, q = h.q;
      const th = new Thumb(h, rng, 0.7);
      for (let i = 0; i < 40000; i++) { th.press(); if (g.tick()) break; }
      if (per >= 4) { found++; console.log(`game ${n} overtime stretch: engine period ${per + 1} left ${left}s, court clock ${Math.round(clock / 60)}s q${q}, then q${h.q} score ${h.score}`); }
      g.settle();
    }
    if (g.eng.per > 4) console.log(`game ${n} ended after ${g.eng.per - 3} overtime(s), length ${g.eng.ot ?? 300}s`);
  }
});
