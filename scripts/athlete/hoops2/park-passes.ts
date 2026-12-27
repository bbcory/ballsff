// Which passes three (or more) whole park games would show, before and with the new rule. Nothing drawn. bun <file> <seeds> [wins]
import { ParkGame } from "@/lib/park/game/game"; import { PARK_TEAMS, testSquad } from "@/lib/park/game/teams"; import { ParkThumb } from "@/lib/park/game/thumbs"; import { makeRng } from "@/lib/games/rng";
import { fineOf } from "@/lib/rebuild/nba/play/career"; import { onFire } from "@/lib/rebuild/nba/play/arcade";
import { oneOf, passPool, parkPass, momentOf, FLASHY } from "@/components/rebuild/nba/gameday/acts2";
const seeds = (process.argv[2] ?? "1,2,3").split(",").map(Number), wins = Number(process.argv[3] ?? 0);
type T = { n: number; by: Record<string, number>; fast: [number, number]; hot: [number, number]; press: [number, number]; calm: [number, number]; same: number; two: number };
const mk = (): T => ({ n: 0, by: {}, fast: [0, 0], hot: [0, 0], press: [0, 0], calm: [0, 0], same: 0, two: 0 }), before = mk(), now = mk(); let steps = 0;
for (const seed of seeds) {
  const g = new ParkGame({ seed, squad: testSquad(), seats: [0], foe: PARK_TEAMS[(seed - 1) % PARK_TEAMS.length]!.id } as any), th = new ParkThumb(g, makeRng(seed * 31 + 1), "good" as never, false), sim = g.sim as any; let seen = 0, won = -999; const lastA: any = {}, lastB: any = {};
  while (!g.over && sim.n < 60 * 3600) { th.press(); g.step(); for (const ev of sim.events.slice(seen)) { if (ev.k === "steal" || ev.k === "reb") won = ev.n; if (ev.k !== "pass" || ev.lob) continue;
      const e = sim.ents[ev.e], to = sim.ents[ev.to]; if (!to) continue; const dir = Math.atan2(to.y - e.y, to.x - e.x); let side = dir - e.dir; side = Math.atan2(Math.sin(side), Math.cos(side)); const far = Math.hypot(to.x - e.x, to.y - e.y), f = fineOf(e.pl), hands = Math.round((f.pac + f.vsn) / 2), going = Math.hypot(e.vx, e.vy), id = e.pl.id;
      const m = momentOf(sim.ents, e, to, sim.n - won, onFire(sim, e.team), wins);
      for (const [t, last, pool] of [[before, lastA, passPool(side, far, hands, undefined, going)], [now, lastB, parkPass(side, far, hands, going, m, id, ev.n, lastB[id])]] as const) { const p = oneOf(pool as any, id, ev.n, last[id]); t.n++; t.by[p] = (t.by[p] ?? 0) + 1; const s = FLASHY.has(p); if (last[id] === p) t.same++; if (s && FLASHY.has(last[id])) t.two++; last[id] = p;
        const k = m.fast ? "fast" : m.high > 0 ? "hot" : m.press < 4 ? "press" : "calm"; t[k][0]++; if (s) t[k][1]++; } } seen = sim.events.length; }
  steps += sim.n;
}
const say = (w: string, t: T) => { const s = Object.entries(t.by).filter(([k]) => FLASHY.has(k)).reduce((a, [, v]) => a + v, 0), pc = ([a, b]: [number, number]) => `${b} of ${a}`; console.log(`${w}: ${t.n} passes, flashy ${s} (${Math.round((100 * s) / t.n)}%) | on the break ${pc(t.fast)} | hot ${pc(t.hot)} | man on him ${pc(t.press)} | ordinary ${pc(t.calm)} | same twice running ${t.same}, two flashy running ${t.two}\n   ${Object.entries(t.by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", ")}`); };
console.log(`${seeds.length} games, ${(steps / 3600).toFixed(1)} min, wins in a row ${wins}`); say("BEFORE", before); say("NOW   ", now);
