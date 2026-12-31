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
import { STOPPER } from "@/lib/rebuild/nba/play/stopper";
import { DENY, PACE } from "@/lib/rebuild/nba/play/career";
type A = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const E = process.env, GAMES = Number(E["GAMES"] ?? 10), RATE = (E["RATE"] ?? "90").split(",").map(Number), WHO = (E["WHO"] ?? "PG").split(","), FOES = (E["FOES"] ?? "middle,strong").split(","), LEVELS = (E["LEVELS"] ?? "hs,college,pro").split(",") as Level[], SKILL = Number(E["SKILL"] ?? 0.7);
/** The same build, every rating up or down by the same until he is that good. */
function at(p: CareerPlayer, want: number): CareerPlayer {
  let best = p, off = 99;
  for (let d = -60; d <= 60; d++) { const now = Object.fromEntries(Object.entries(p.now).map(([k, v]) => [k, Math.max(20, Math.min(99, v + d))])) as A, q = { ...p, now, ceil: { ...p.ceil, ...Object.fromEntries(Object.entries(now).map(([k, v]) => [k, Math.max(v as number, (p.ceil as A)[k] ?? 0)])) } } as CareerPlayer, o = Math.abs(overall(q) - want); if (o < off) (off = o), (best = q); }
  return best;
}
const say = (...x: unknown[]) => { console.log(...x); if (E["OUT"]) appendFileSync(E["OUT"]!, x.join(" ") + "\n"); };
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), top5 = (r: A[]) => mean(r.map((p) => asLeague(p).ovr).sort((a, b) => b - a).slice(0, 5));
it("item 155, basketball", () => {
  forceArcade(true);
  const k = testKit(), worlds: Record<string, CareerSave> = {};
  for (const pos of WHO) { const s0 = begin(k, { pos: pos as A, build: 1, up: 6 }); worlds[`hs${pos}`] = s0; if (LEVELS.includes("college") || LEVELS.includes("pro")) worlds[`college${pos}`] = run(k, s0, (s) => stageOf(k, s) === "college" && !!(s.world as A).col?.games?.length); if (LEVELS.includes("pro")) worlds[`pro${pos}`] = run(k, worlds[`college${pos}`]!, (s) => { const w = s.world as A; return !!w.pro && !!w.lg?.games?.length && (stageOf(k, s) === "pro" && k.world.now(s.world, s.player).todos.some((t) => t.kind === "game" && t.id !== "sl")) ? true : false; }); }
  say("worlds", Object.entries(worlds).map(([a, s]) => `${a}: ${stageOf(k, s)}`).join(", "));
  for (const [name, g1, tk, nr] of [["a", 0.8, 0.05, 5], ["b", 0.7, 0.1, 8], ["c", 0.55, 0.16, 10]] as [string, number, number, number][]) for (const pos of WHO) for (const level of LEVELS) for (const foe of FOES) for (const rate of RATE) {
    
    HARDER.on = true; Object.assign(STOPPER, { gap: g1, take: tk, near: nr }); const by = { drive: 0, mid: 0, three: 0 }, gap: number[] = [], done = new WeakMap<object, number>(); let on = 0; const s = structuredClone(worlds[level + pos]!) as A, w = s.world, p = at(s.player, rate), t: Record<string, number> = { pts: 0, fga: 0, fgm: 0, tpa: 0, tpm: 0, tov: 0, stl: 0, ast: 0, reb: 0, blk: 0, sec: 0, mk: 0, ms: 0, us: 0, them: 0, won: 0 }, str: number[] = [], mates: number[] = [];
    for (let g = 0; g < GAMES; g++) {
      let ask: GameAsk;
      if (level === "hs") { const i = g % w.hs.games.length; w.hs.games[i].str = foe === "weak" ? 36 : foe === "strong" ? 64 : 50; ask = hsAsk(w, p, i, "full"); }
      else if (level === "college") { const c = w.col, by = c.pr.map((v: number, i: number) => [v, i]).filter((x: number[]) => x[1] !== c.s).sort((a: number[], b: number[]) => a[0]! - b[0]!), n = by.length, i = g % c.games.length; c.games[i].opp = by[Math.min(n - 1, Math.max(0, Math.round((foe === "weak" ? 0.1 : foe === "strong" ? 0.95 : 0.5) * (n - 1)) - (g % 3)))]![1]; ask = collegeAsk(w, p, i, "full"); }
      else { const lg = w.lg, me = lg.teams.findIndex((_: A, i: number) => rosterOf(lg, i).some((x: A) => x.id === (p as A).id || x.id === "me" || x.me)), mine = me >= 0 ? me : w.pro.t ?? 0, by = lg.teams.map((_: A, i: number) => [mean(rosterOf(lg, i).map((x: A) => x.ovr).sort((a: number, b: number) => b - a).slice(0, 7)), i]).filter((x: number[]) => x[1] !== mine).sort((a: number[], b: number[]) => a[0]! - b[0]!), games = lg.games.filter((x: A) => x.h === mine || x.a === mine), gm = games[g % games.length], q = (foe === "weak" ? g % 3 : foe === "strong" ? by.length - 1 - (g % 3) : (by.length >> 1) - 1 + (g % 3)); if (gm.h === mine) gm.a = by[q]![1]; else gm.h = by[q]![1]; ask = proAsk(w, p, String(gm.id), "full"); }
      ask = { ...ask, seed: ask.seed + g * 101, role: { starter: true, share: 0.7 }, trust: 60, chem: 60 } as GameAsk; str.push(top5(ask.them.roster as A)); if (!gap.includes(Math.round((ask as A).them.ovr - (ask as A).us.ovr))) gap.push(Math.round((ask as A).them.ovr - (ask as A).us.ovr)); mates.push(top5((ask.us.roster as A[]).filter((x) => !/^me/.test(x.id))));
      const game = new CareerGame(ask, { ease: 0.3, cpu: 0, arcade: true, shifts: true, trips: true, flow: true, plays: true, stunts: true, guard: true, read: true } as A) as A, rng = makeRng(900 + g);
      let guard = 0;
      while (game.carry() && guard++ < 60) {
        const h = game.hoop, th = new Thumb(h, rng, SKILL), from = h.score.slice(); let seen = done.get(h) ?? 0, over = false, n = 0;
        while (!over && n++ < 200000) { th.press(); over = game.tick(); for (; seen < h.events.length; seen++) { const e = h.events[seen]; if (e.k === "make" && e.e === h.me()?.i) by[e.kind === "jumper" ? (e.pts === 3 ? "three" : "mid") : "drive"] += e.pts; if ((e.k === "make" || e.k === "miss") && e.kind !== "ft") { const sh = h.ents[e.e], m = h.me(); if (sh && m && sh.team !== m.team && sh.man === m.i) (e.k === "make" ? t.mk!++ : t.ms!++); } } if (h.events.length > 4000) (h.events.length = 0), (seen = 0); }
        done.set(h, seen); if (h.career?.stopper) on++; const m = h.me(), line = (m?.st ?? {}) as Record<string, number>; if (!g && guard === 1 && rate === RATE[0] && foe === FOES[0]) say("BOX", level, Object.keys(line).join(","), "me", m?.pl?.id, "team", m?.team, "side", game.side);
        for (const x of ["pts", "fga", "fgm", "tpa", "tpm", "tov", "stl", "ast", "blk", "sec"]) t[x]! += line[x] ?? 0; t.reb! += (line.orb ?? 0) + (line.drb ?? 0); t.us! += h.score[game.side] - from[game.side]; t.them! += h.score[1 - game.side] - from[1 - game.side]; game.settle();
      }
      const r = game.result() as A; if (g === 0 && rate === RATE[0]) say("RES", JSON.stringify(r.stats ?? {}).slice(0, 300), JSON.stringify(r.score ?? r.final ?? null)); if (r.won) t.won!++; for (const [a, v] of Object.entries(r.stats ?? {})) t["r_" + a] = (t["r_" + a] ?? 0) + (v as number);
    }
    const f = (x: number) => (x / GAMES).toFixed(1); say(`LV | best defender on in ${on} stretches | by ${gap.join(",")} | from drives ${f(by.drive)} mid ${f(by.mid)} three ${f(by.three)} line ${f(t.pts! - by.drive - by.mid - by.three)} | ${name} | ${pos} ${overall(p)} | ${level} | ${foe} | game ${((t.r_pts ?? 0) / GAMES).toFixed(1)} pts | hand ${f(t.pts!)} pts in ${(t.sec! / GAMES / 3600).toFixed(1)} min | shots ${f(t.fga!)}`);
  }
}, 3_000_000);
