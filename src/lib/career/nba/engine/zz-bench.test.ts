// (Item 155, basketball: does the same player find it harder by level and by opponent? Played by the scripted thumb. Not for the app.)
import { appendFileSync } from "node:fs";
import { it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { forceArcade } from "@/lib/rebuild/arcade";
import type { CareerPlayer, CareerSave, GameAsk, Level } from "../../contract";
import { begin, run, stageOf, testKit } from "../world/testkit";
import { hsAsk } from "../world/hs";
import { collegeAsk } from "../world/college";
import { proAsk } from "../world/pro";
import { asLeague, overall } from "../world/ratings";
import { rosterOf } from "@/lib/rebuild/nba/save";
import { CareerGame, HARDER } from "./game";
import { Thumb } from "./thumb";

type A = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const E = process.env, GAMES = Number(E["GAMES"] ?? 12), RATE = (E["RATE"] ?? "60,75,90").split(",").map(Number), WHO = (E["WHO"] ?? "C").split(","), FOES = (E["FOES"] ?? "weak,middle,strong").split(","), LEVELS = (E["LEVELS"] ?? "hs,college,pro").split(",") as Level[], SKILL = Number(E["SKILL"] ?? 0.7);
/** The same build, every rating up or down by the same until he is that good. */
function at(p: CareerPlayer, want: number): CareerPlayer {
  let best = p, off = 99;
  for (let d = -60; d <= 60; d++) { const now = Object.fromEntries(Object.entries(p.now).map(([k, v]) => [k, Math.max(20, Math.min(99, v + d))])) as A, q = { ...p, now, ceil: { ...p.ceil, ...Object.fromEntries(Object.entries(now).map(([k, v]) => [k, Math.max(v as number, (p.ceil as A)[k] ?? 0)])) } } as CareerPlayer, o = Math.abs(overall(q) - want); if (o < off) (off = o), (best = q); }
  return best;
}
const say = (...x: unknown[]) => { console.log(...x); if (E["OUT"]) appendFileSync(E["OUT"]!, x.join(" ") + "\n"); };
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), top5 = (r: A[]) => mean(r.map((p) => asLeague(p).ovr).sort((a, b) => b - a).slice(0, 5));
it("how often he sits, and for how long", () => {
  forceArcade(true);
  const k = testKit();
  for (const share of [0.7, 0.45, 0.25]) {
    const s0 = begin(k, { pos: "PG" as A, build: 1, up: 6 });
    const s = structuredClone(s0) as A, w = s.world, p = s.player;
    let cards = 0, secs = 0, sat = 0, none = 0;
    const N = 8;
    for (let g = 0; g < N; g++) {
      const i = g % w.hs.games.length;
      let ask = hsAsk(w, p, i, "full") as A; ask = { ...ask, seed: ask.seed + g * 101, role: { starter: share > 0.5, share }, trust: 60, chem: 60 };
      const game = new CareerGame(ask, { ease: 0.3, cpu: 0, arcade: true, shifts: true, trips: true, flow: true, plays: true, stunts: true, guard: true, read: true } as A) as A, rng = makeRng(900 + g);
      let guard = 0, more = true;
      while (more && guard++ < 60) {
        more = game.carry();
        const b = game.bench;
        if (b) {
          const at = (x: A) => (x.per >= 4 ? 4 * game.plen + (x.per - 4) * 300 + 300 - x.left : x.per * game.plen + game.plen - x.left);
          const end = b.to ?? { per: Math.max(3, b.lines.at(-1)?.per ?? 3), left: 0 };
          const dt = at(end) - at(b.from);
          cards++; sat += dt; secs += Math.max(6, Math.min(12, 5 + dt / 60)); if (!b.to) none++;
        }
        if (!more) break;
        const th = new Thumb(game.hoop, rng, 0.7, 2); let over = false, n = 0;
        while (!over && n++ < 200000) { th.press(); over = game.tick(); }
        game.settle();
      }
    }
    say(`BENCH | share ${share} | ${(cards / N).toFixed(1)} bench scenes a game | each ${(secs / Math.max(1, cards)).toFixed(0)} s on screen, ${(sat / Math.max(1, cards) / 60).toFixed(1)} game min sat | ${(secs / N).toFixed(0)} s a game in all | nights ending on the bench ${none}/${N}`);
  }
}, 2_400_000);
