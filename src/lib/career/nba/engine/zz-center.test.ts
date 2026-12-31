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
import { CT } from "@/lib/rebuild/nba/play/court";
import { PACE } from "@/lib/rebuild/nba/play/career";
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
it("where each shot comes from", () => {
  forceArcade(true);
  const k = testKit();
  const GAMES_N = 12;
  for (const pos of ["C", "PG"]) for (const [name, hard, room] of [["p24", true, 2.4], ["p28", true, 2.8], ["p34", true, 3.4]] as [string, boolean, number][]) for (const foe of ["weak", "middle", "strong"]) {
    HARDER.on = hard; PACE.base = room;
    const s0 = begin(k, { pos: pos as A, build: 1, up: 6 }); let all = 0, hand = 0, sec = 0;
    const s = structuredClone(s0) as A, w = s.world, p = at(s.player, 90);
    const src: Record<string, number[]> = {};
    for (let g = 0; g < GAMES_N; g++) {
      const i = g % w.hs.games.length; w.hs.games[i].str = foe === "weak" ? 36 : foe === "strong" ? 64 : 50;
      let ask = hsAsk(w, p, i, "full") as A; ask = { ...ask, seed: ask.seed + g * 101, role: { starter: true, share: 0.7 }, trust: 60, chem: 60 };
      const game = new CareerGame(ask, { ease: 0.3, cpu: 0, arcade: true, shifts: true, trips: true, flow: true, plays: true, stunts: true, guard: true, read: true } as A) as A, rng = makeRng(900 + g);
      let guard = 0;
      while (game.carry() && guard++ < 60) {
        const h = game.hoop, th = new Thumb(h, rng, 0.7, 2); let seen = 0, over = false, n = 0, was: A = null, orbs = 0, boardAt = -999, fedAt = -999, called = false, lob = false, lastCall = -999, held = false, caught = [0, 0];
        let asked = h.asked.ball;
        const near = (m: A) => Math.min(...h.ents.filter((x: A) => x.side !== m.side).map((x: A) => Math.hypot(x.x - m.x, x.y - m.y)));
        const rim = (m: A) => Math.hypot(m.x - CT.rimX, m.y - CT.rimY);
        while (!over && n++ < 200000) {
          th.press(); over = game.tick();
          const m = h.me(); if (!m) continue;
          if (h.asked.ball > asked) lastCall = n; asked = h.asked.ball;
          const o = m.st?.orb ?? 0; if (o > orbs) boardAt = n; orbs = o;
          for (; seen < h.events.length; seen++) { const e = h.events[seen]; if (e.k === "pass" && e.to === m.i) { fedAt = n; lob = !!e.lob; called = n - lastCall < 240; } }
          if (h.events.length > 4000) (h.events.length = 0), (seen = 0);
          const has = h.ball.state === "held" && h.ball.holder === m.i;
          if (has && !held) caught = [near(m), rim(m)];
          held = has;
          if (m.shot && m.shot !== was) {
            was = m.shot;
            const from = boardAt > fedAt && n - boardAt < 300 ? "own board" : n - fedAt > 420 ? "other" : lob ? "lob" : caught[1]! - rim(m) > 5 ? "drive" : called ? "called pass" : "unasked pass";
            const x = (src[from] ??= [0, 0, 0, 0, 0]); x[0]!++; x[1]! += caught[0]!; x[2]! += near(m); x[3]! += rim(m); x[4]! += m.shot.kind === "dunk" ? 1 : 0;
          }
        }
        const m = h.me(), line = (m?.st ?? {}) as Record<string, number>; hand += line.pts ?? 0; sec += line.sec ?? 0; game.settle();
      }
      all += (game.result() as A).stats?.pts ?? 0;
    }
    const f = (x: number) => (x / GAMES_N).toFixed(1);
    say(`SRC | ${pos} ${name} ${foe} | game ${f(all)} | hand ${f(hand)} in ${(sec / GAMES_N / 60).toFixed(1)} | ` + Object.entries(src).sort((a, b) => b[1][0]! - a[1][0]!).map(([from, x]) => `${from} ${f(x[0]!)} (def at catch ${(x[1]! / x[0]!).toFixed(1)}, at shot ${(x[2]! / x[0]!).toFixed(1)}, rim ${(x[3]! / x[0]!).toFixed(0)}, dunks ${f(x[4]!)})`).join("; "));
  }
}, 2_400_000);
