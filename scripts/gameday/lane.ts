// A drive from twenty-four feet with his man set three feet in front of him: how soon is he at the rim, past his man or not, and what is the shot worth there?   bun scripts/gameday/lane.ts <career|five> [tries]
// straight: only the stick. cross: a crossover first, then the stick. wrong / right: the same, with his man's feet already going with it / the other way.
import { TRIAL } from "./ahead";
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import { crowd } from "@/lib/rebuild/nba/play/plays";
import { fineOf } from "@/lib/rebuild/nba/play/career";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
const [mode = "career", N = "150"] = process.argv.slice(2), at = "ins mid tp ft hnd pas orb drb pdf idf stl blk ath iq".split(" ");
/** PDF=95: how good his man is at staying with him (80). */
const PDF = Number(process.env["PDF"] ?? 80), HND = Number(process.env["HND"] ?? 80);
const man = (t: string, k: number): any => ({ id: `${t}${k}`, n: `${t} ${k}`, j: String(k), p: ["PG", "SG", "SF", "PF", "C"][k % 5], ht: 75 + (k % 5) * 2, wt: 205, a: Object.fromEntries(at.map((x) => [x, 80])), td: { us: 60, t3: 50, rim: 50, fd: 50, to: 50, sh: 50 } });
const team = (t: string) => Array.from({ length: 10 }, (_, k) => man(t, k));
for (const help of ["his man alone", "help at the rim"] as const) for (const how of ["straight", "wide", "cross", "right", "wrong"] as const) {
  let [n, there, past, time, dunks, worth, val] = [0, 0, 0, 0, 0, 0, 0];
  for (let seed = 1; seed <= Number(N); seed++) {
    const us = team("h"), them = team("a").map((p) => ({ ...p, a: { ...p.a, pdf: PDF, ath: (80 + PDF) / 2 } })); if (mode === "career") us[1] = { ...us[1], id: "me", cx: { f: { ...fineOf(us[1]) }, feel: true } };
    const s: any = new HoopSim({ seed, off: [], teams: [us, them], mode: "game", quarter: 12, human: [true, false], arcade: { flow: true, plays: true, stunts: true }, ...(mode === "career" ? { career: { team: 0, id: "me", chem: 60, trust: 60, level: "pro" } } : {}) } as any);
    for (let i = 0; i < 90; i++) s.step(); const me = mode === "career" ? s.me() : s.ents[s.ctrl[0]], d = s.ents[me.man]; if (!me || me.side !== 0 || s.phase !== "live") continue;
    s.ents.forEach((e: any, i: number) => { if (e === me) [e.x, e.y] = [25, 29.25]; else if (e === d) [e.x, e.y] = [25 + (((seed * 7) % 11) - 5) * 0.16, 26.7 - ((seed * 5) % 9) * 0.2]; else if (e.side === 1 && help === "help at the rim" && e.pl.p === "C") [e.x, e.y] = [27, 9]; else [e.x, e.y] = [i % 2 ? 2 : 48, 12 + i * 3]; e.vx = e.vy = 0; e.stun = 0; e.jump = 0; e.act = "idle"; });
    Object.assign(s.ball, { state: "held", holder: me.i }); s.ctrl[0] = me.i; me.cd = me.mv = 0; me.since2 = 999; const sx = (seed >> 1) % 2 ? 1 : -1; me.combo = 0; me.pl = { ...me.pl, a: { ...me.pl.a, hnd: HND }, ...(me.pl.cx ? { cx: { ...me.pl.cx, f: { ...me.pl.cx.f, hnd: HND } } } : {}) };
    if (how === "right") d.vx = -sx * 6; if (how === "wrong") d.vx = sx * 6; if (how !== "straight" && how !== "wide") { s.stick(0, sx * 0.9, -0.3); s.dribble(0, "cross", sx); }
    n++; let done = false; const t0 = s.n;
    for (let i = 0; i < 240 && !done; i++) {
      if (s.ball.holder !== me.i || me.act !== "idle") break; const wide = how === "wide" && i < 45 ? sx * 0.8 : 0, dx = CT.rimX - me.x, dy = CT.rimY - me.y, l = Math.hypot(dx, dy) || 1; if (i > 8 || how === "straight" || how === "wide") s.stick(0, wide || dx / l, wide ? -0.6 : dy / l); s.step();
      if (rimDist(me.x, me.y) < 7) { done = true; there++; time += (s.n - t0) / 60; const r = s.peek(me); if (rimDist(d.x, d.y) > rimDist(me.x, me.y)) past++; if (r.kind === "dunk") dunks++; worth += r.base; val += crowd(s, me); }
    }
  }
  if (process.env["SHORT"]) { if (help === "his man alone") process.stdout.write(`${how} ${Math.round((100 * past) / n)}% past, there ${Math.round((100 * there) / n)}% (${(time / Math.max(1, there)).toFixed(1)} s, shot ${Math.round((100 * worth) / Math.max(1, there))})   ${how === "wrong" ? "\n" : ""}`); continue; }
  const p = (v: number, m = n) => `${Math.round((100 * v) / Math.max(1, m))}%`;
  console.log(`${TRIAL.trim()}, defender ${PDF}, ${mode}, ${help}, ${how.padEnd(8)}: gets there ${p(there)}, in ${(time / Math.max(1, there)).toFixed(1)} s, past his man ${p(past, there)}, a dunk ${p(dunks, there)}, worth ${p(worth, there)}, men home ${(val / Math.max(1, there)).toFixed(1)}`);
}
