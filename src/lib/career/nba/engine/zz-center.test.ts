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
import { FEED, WALL } from "@/lib/rebuild/nba/play/career";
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
it("why the school center scores", () => {
  forceArcade(true);
  const k = testKit();
  for (const pos of ["C"]) for (const [name, hard, cap, hot, room, wall, shut, share] of [["trial", true, 10, 0.4, 0.1, false, false, 1], ["excl", true, 10, 0.4, 0.1, false, false, 1.01], ["wall", true, 10, 0.4, 0.1, true, true, 1], ["share35", true, 10, 0.4, 0.1, true, true, 0.35], ["share25", true, 10, 0.4, 0.1, true, true, 0.25]] as [string, boolean, number, number, number, boolean, boolean, number][]) for (const rate of [90]) for (const foe of ["weak", "middle", "strong"]) {
    HARDER.on = hard; Object.assign(FEED, { cap, hot, room, share: share > 1 ? 1 : share }); Object.assign(WALL, { on: wall, shut });
    const s0 = begin(k, { pos: pos as A, build: 1, up: 6 }); let all = 0;
    const s = structuredClone(s0) as A, w = s.world, p = at(s.player, rate), by: Record<string, number[]> = {}, t: Record<string, number> = { pts: 0, ft: 0, sec: 0, putback: 0, lob: 0, catch: 0, self: 0, near: 0, crowd: 0, shots: 0, open: 0, orb: 0, dist: 0 };
    for (let g = 0; g < 12; g++) {
      const i = g % w.hs.games.length; w.hs.games[i].str = foe === "weak" ? 36 : foe === "strong" ? 64 : 50;
      let ask = hsAsk(w, p, i, "full") as A; ask = { ...ask, seed: ask.seed + g * 101, role: { starter: true, share: 0.7 }, trust: 60, chem: 60 };
      const game = new CareerGame(ask, { ease: 0.3, cpu: 0, arcade: true, shifts: true, trips: true, flow: true, plays: true, stunts: true, guard: true, read: true } as A) as A, rng = makeRng(900 + g);
      let guard = 0;
      while (game.carry() && guard++ < 60) {
        const h = game.hoop, th = new Thumb(h, rng, 0.7, 2); let seen = 0, over = false, n = 0, was: A = null, orbs = 0, boardAt = -999, fedAt = -999, fed = "self";
        while (!over && n++ < 200000) {
          th.press(); over = game.tick();
          const m = h.me(); if (!m) continue;
          const o = (m.st?.orb ?? 0); if (o > orbs) { boardAt = n; t.orb! += o - orbs; } orbs = o;
          for (; seen < h.events.length; seen++) { const e = h.events[seen]; if (e.k === "pass" && e.to === m.i) { fedAt = n; fed = e.lob ? "lob" : "catch"; } if ((e.k === "make" || e.k === "miss") && e.e === m.i && e.kind !== "ft") { const x = (by[e.kind] ??= [0, 0]); x[1]!++; if (e.k === "make") x[0]!++; } if (e.k === "make" && e.e === m.i && e.kind === "ft") t.ft!++; }
          if (h.events.length > 4000) (h.events.length = 0), (seen = 0);
          if (m.shot && m.shot !== was) {
            was = m.shot; t.shots!++;
            const ds = h.ents.filter((x: A) => x.side !== m.side).map((x: A) => Math.hypot(x.x - m.x, x.y - m.y)).sort((a: number, b: number) => a - b);
            t.near! += ds[0] ?? 0; t.crowd! += ds.filter((v: number) => v < 6).length; if ((ds[0] ?? 99) > 4) t.open!++;
            if (n - boardAt < 240 && boardAt > fedAt) t.putback!++; else if (n - fedAt < 150) t[fed]!++; else t.self!++;
          }
        }
        const m = h.me(), line = (m?.st ?? {}) as Record<string, number>; t.pts! += line.pts ?? 0; t.sec! += line.sec ?? 0; game.settle();
      }
      all += (game.result() as A).stats?.pts ?? 0;
    }
    const f = (x: number) => (x / 12).toFixed(1), q = (x: number) => (x / Math.max(1, t.shots!)).toFixed(2);
    say(`WHY | ${pos} ${name} | game ${f(all)} pts | ${overall(p)} | ${foe} | ${f(t.pts!)} pts in ${(t.sec! / 720).toFixed(1)} min | shots ${f(t.shots!)} ft ${f(t.ft!)} orb ${f(t.orb!)} | from: putback ${f(t.putback!)} lob ${f(t.lob!)} catch ${f(t.catch!)} self ${f(t.self!)} | nearest ${q(t.near!)} ft, within 6 ft ${q(t.crowd!)}, open ${q(t.open!)} | ${Object.entries(by).map(([a, [m, n]]) => `${a} ${f(m!)}/${f(n!)}`).join(" ")}`);
  }
}, 2_400_000);
