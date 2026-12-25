/**
 * An ankle breaker: what is it worth? How far away the broken man (and the nearest of them) is half a second, a second and a second and a half
 * later, and how good the shot is then.   bun scripts/gameday/breaks.ts [games] [solo|cpu|two] ; env OLD=1 = without `plays`
 */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { WholeThumb } from "../../src/lib/rebuild/nba/play/bot";
import { rimDist } from "../../src/lib/rebuild/nba/play/court";
import { HoopSim, toPlayer } from "../../src/lib/rebuild/nba/play/sim";
const [N = "8", who = "solo"] = process.argv.slice(2);
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8"));
const O = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number) => {
  const p = pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg);
  return [...p.slice(0, 5).sort((a: any, b: any) => O.indexOf(a.p) - O.indexOf(b.p) || a.ht - b.ht), ...p.slice(5, 10)].map(toPlayer);
};
type Row = { at: Record<number, number[]>; near: Record<number, number[]>; look: Record<number, number[]>; stun: number[]; pts: number[]; shots: number[]; n: number };
const R: Record<string, Row> = {};
let beats: number[] = [];
const G = Number(N);
for (let g = 0; g < G; g++) {
  const human: [boolean, boolean] = who === "solo" ? [true, false] : who === "two" ? [true, true] : [false, false];
  const sim = new HoopSim({ seed: 900 + g, off: [], teams: [ros((g * 5) % 30), ros((g * 5 + 7) % 30)] as any, mode: "game", quarter: 4, human, ease: who === "solo" ? 0.3 : 0, arcade: { flow: true, soft: 2, ...(process.env["OLD"] ? {} : { plays: true }) } as any });
  const P = ([0, 1] as const).filter((t) => human[t]).map((t) => new WholeThumb(sim, t, makeRng(g * 7 + t + 1), "sharp", "sharp"));
  let seen = 0;
  const open: { r: Row; n: number; d: number; h: number; team: number; s: number; shot: boolean }[] = [];
  while (sim.phase !== "final") {
    for (const p of P) p.press();
    const was = sim.ents.map((e) => e.stun);
    sim.step();
    for (; seen < sim.events.length; seen++) {
      const e = sim.events[seen]! as any;
      if (e.k === "move") beats.push(e.beat);
      if (e.k === "release") for (const o of open) if (o.h === e.e && !o.shot) (o.shot = true), o.r.shots.push(e.chance);
    }
    for (const d of sim.ents) {
      const h = sim.handler();
      if (d.side !== 1 || !h || h.man !== d.i || was[d.i]! > 6 || d.stun < 12 || Math.hypot(d.x - h.x, d.y - h.y) > 7 || h.y > 34 || open.some((o) => o.d === d.i && sim.n - o.n < 60)) continue;
      const how = ([...sim.events].reverse().find((e: any) => e.k === "down" && e.e === d.i && e.n >= sim.n - 1) as any)?.how;
      const k = how === "ankles" ? "A REAL ANKLE BREAKER" : how === "stumble" ? "a stumble" : how ? "a poster" : d.stun >= 24 ? "a big freeze (24+ steps)" : "a small one (12-23)";
      const r = (R[k] ??= { at: {}, near: {}, look: {}, stun: [], pts: [], shots: [], n: 0 });
      r.n++;
      r.stun.push(d.stun);
      open.push({ r, n: sim.n, d: d.i, h: h.i, team: h.team, s: sim.score[h.team], shot: false });
    }
    for (let i = open.length - 1; i >= 0; i--) {
      const o = open[i]!;
      const t = sim.n - o.n;
      const h = sim.ents[o.h]!;
      if ([15, 30, 45, 60, 90].includes(t) && h.side === 0 && sim.ball.state === "held" && sim.ball.holder === o.h && h.act === "idle") {
        (o.r.at[t] ??= []).push(Math.hypot(sim.ents[o.d]!.x - h.x, sim.ents[o.d]!.y - h.y));
        (o.r.near[t] ??= []).push(Math.min(...sim.side(1).map((d) => Math.hypot(d.x - h.x, d.y - h.y))));
        const rd = sim.peek(h);
        (o.r.look[t] ??= []).push(rd.base * (rd.three ? 3 : 2));
      }
      if (t > 300 || h.side !== 0) o.r.pts.push(sim.score[o.team as 0] - o.s), open.splice(i, 1);
    }
  }
}
const m = (a: number[] = []) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
for (const [k, r] of Object.entries(R)) {
  console.log(`${k}: ${(r.n / G).toFixed(1)} a game · frozen ${m(r.stun).toFixed(0)} steps · the man who did it shoots ${r.shots.length} times at ${(100 * m(r.shots)).toFixed(0)}% · ${m(r.pts).toFixed(2)} points on the trip`);
  for (const t of [15, 30, 45, 60, 90]) if (r.at[t]) console.log(`   ${(t / 60).toFixed(2)}s: his man ${m(r.at[t]).toFixed(1)} ft away, nearest of them ${m(r.near[t]).toFixed(1)} ft, a shot now is worth ${m(r.look[t]).toFixed(2)} (${r.at[t]!.length})`);
}
console.log(`moves ${(beats.length / G).toFixed(0)} a game, freezes: ${[0, 6, 12, 18, 24, 30, 36].map((b) => `${b}+ ${beats.filter((x) => x >= b).length}`).join(" · ")}`);
