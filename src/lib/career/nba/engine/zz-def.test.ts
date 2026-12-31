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
it("what his man does against him", () => {
  forceArcade(true);
  const k = testKit();
  const GAMES_N = 10;
  for (const pos of ["PG", "C"]) for (const rate of [60, 90]) for (const foe of ["weak", "middle", "strong"]) for (const feel of [true]) {
    HARDER.on = false;
    const s0 = begin(k, { pos: pos as A, build: 1, up: 6 });
    const s = structuredClone(s0) as A, w = s.world, p = at(s.player, rate);
    let pts = 0, make = 0, att = 0, three = 0, threeIn = 0, rimA = 0, rimIn = 0, gap = 0, blk = 0, stl = 0, sec = 0, his = 0, fouls = 0;
    for (let g = 0; g < GAMES_N; g++) {
      const i = g % w.hs.games.length; w.hs.games[i].str = foe === "weak" ? 36 : foe === "strong" ? 64 : 50;
      let ask = hsAsk(w, p, i, "full") as A; ask = { ...ask, seed: ask.seed + g * 101, role: { starter: true, share: 0.7 }, trust: 60, chem: 60 };
      const game = new CareerGame(ask, { ease: 0.3, cpu: 0, arcade: true, shifts: true, trips: true, flow: true, plays: true, stunts: true, guard: true, read: true } as A) as A, rng = makeRng(900 + g);
      let guard = 0;
      while (game.carry() && guard++ < 60) {
        const h = game.hoop, th = new Thumb(h, rng, 0.7, 2); let seen = 0, over = false, n = 0;
        const live = new Map<number, number>();
        // (A man from the new builder, where every rating counts.)
        for (const e of h.ents) if (e === h.me() && e.pl.cx) e.pl.cx.feel = feel;
        while (!over && n++ < 200000) {
          th.press(); over = game.tick();
          const m = h.me(); if (!m) continue;
          for (const e of h.ents) {
            if (e.side === m.side) continue;
            // (Whose man he is as the shot goes up.)
            if (e.shot && e.shot.rel < 0 && !live.has(e.i) && m.man === e.i) live.set(e.i, Math.hypot(e.x - m.x, e.y - m.y));
          }
          for (; seen < h.events.length; seen++) {
            const e = h.events[seen];
            if ((e.k === "make" || e.k === "miss") && live.has(e.e) && e.kind !== "ft") {
              att++; gap += live.get(e.e)!; const is3 = e.k === "make" ? e.pts === 3 : false;
              if (e.kind === "dunk" || e.kind === "layup") { rimA++; if (e.k === "make") rimIn++; }
              if (e.k === "make") { make++; pts += e.pts; if (is3) threeIn++; }
              live.delete(e.e);
            }
            if (e.k === "block" && e.by === m.i) blk++;
            if (e.k === "foul" && e.by === m.i) fouls++;
          }
          if (h.events.length > 4000) (h.events.length = 0), (seen = 0);
        }
        const m = h.me(), line = (m?.st ?? {}) as Record<string, number>; stl += line.stl ?? 0; sec += line.sec ?? 0; his += line.pts ?? 0; game.settle();
      }
    }
    const min = sec / 3600, per = (x: number) => (x / GAMES_N).toFixed(1), pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
    say(`DEF | ${pos} ${overall(p)} | ${foe} | his man ${per(pts)} pts a game (${(pts / min).toFixed(2)} a minute) | ${make}/${att} = ${pct(make, att)}% | at rim ${rimIn}/${rimA} = ${pct(rimIn, rimA)}% | threes made ${threeIn} | gap ${(gap / Math.max(1, att)).toFixed(1)} ft | blocks ${per(blk)} steals ${per(stl)} fouls ${per(fouls)} | hand ${per(min)} min`);
  }
}, 2_400_000);
