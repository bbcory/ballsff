/**
 * Does the game ever stop? Seconds of play stopped in a minute, how long from a basket until the ball is over half court, how many real
 * breaks there are, and what they are worth.   bun scripts/gameday/flow.ts <now|flow> [games] [defense bot] [offense bot] [solo|two|cpu]
 */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { WholeThumb, type DefStyle, type OffStyle } from "../../src/lib/rebuild/nba/play/bot";
import { CT } from "../../src/lib/rebuild/nba/play/court";
import { HoopSim, toPlayer } from "../../src/lib/rebuild/nba/play/sim";

const [how = "now", N = "6", def = "ordinary", off = "ordinary", who = "solo"] = process.argv.slice(2) as [string, string, DefStyle, OffStyle, string];
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8"));
const O = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number) => {
  const p = pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg);
  return [...p.slice(0, 5).sort((a: any, b: any) => O.indexOf(a.p) - O.indexOf(b.p) || a.ht - b.ht), ...p.slice(5, 10)].map(toPlayer);
};
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const Z = { steps: 0, stop: 0, stops: 0, jumps: 0, over: [] as number[], inb: [] as number[], live: 0, adv: {} as Record<string, number>, brkPts: 0, brkN: 0, pts: 0, trips: 0, games: 0, poss: [] as number[], margin: [] as number[], fouls: 0, ft: 0, subs: 0, inbStl: 0, bench: 0, lows: [] as number[], away: 0, long: 0 };
for (let g = 0; g < Number(N); g++) {
  const human: [boolean, boolean] = who === "solo" ? [true, false] : who === "two" ? [true, true] : [false, false];
  const sim = new HoopSim({ seed: 500 + g, off: [], teams: [ros((g * 5) % 30), ros((g * 5 + 7) % 30)] as any, mode: "game", quarter: 4, human, ease: who === "solo" ? 0.3 : 0, arcade: { ...(how === "flow" ? { flow: true } : {}), ...(process.env["SOFT"] ? { soft: Number(process.env["SOFT"]) as 2 } : {}) } });
  const P = ([0, 1] as const).filter((t) => human[t]).map((t) => new WholeThumb(sim, t, makeRng(g * 7 + t + 1), off, def));
  let seen = 0, made = -1, chg = -1, crossed = true, start = 0, stopped = false, brk = 0;
  let was = sim.ents.map((e) => [e.x, e.y]), offWas = sim.offTeam;
  for (let k = 0; k < 400000 && sim.phase !== "final"; k++) {
    for (const p of P) p.press();
    sim.step();
    Z.steps++;
    const dead = sim.phase !== "live";
    if (dead) Z.stop++;
    if (dead && !stopped) Z.stops++;
    stopped = dead;
    // Anybody somewhere else than a step ago (the floor turning round is not moving).
    const turned = sim.offTeam !== offWas;
    offWas = sim.offTeam;
    if (sim.ents.some((e, i) => Math.hypot((turned ? CT.w - e.x : e.x) - was[i]![0]!, (turned ? CT.len - e.y : e.y) - was[i]![1]!) > 2.5)) Z.jumps++;
    was = sim.ents.map((e) => [e.x, e.y]);
    for (; seen < sim.events.length; seen++) {
      const e = sim.events[seen]! as any;
      if (e.k === "make" || (e.k === "ft" && e.made && e.left === 0)) made = k;
      if (e.k === "make") {
        Z.pts += e.pts;
        if (brk && k - brk < 420) Z.brkPts += e.pts;
      }
      if (e.k === "ft") Z.ft++, (Z.pts += e.made ? (e.pts ?? 1) : 0);
      if (e.k === "foul") Z.fouls++;
      if (e.k === "sub") Z.subs++;
      if (e.k === "pass" && Math.hypot(sim.ents[e.e]!.x - sim.ents[e.to]!.x, sim.ents[e.e]!.y - sim.ents[e.to]!.y) > 32) Z.long++;
      if (e.k === "steal" && made >= 0) Z.inbStl++;
      if (e.k === "catch" && made >= 0 && Z.inb.length < Z.over.length + 1) Z.inb.push((k - made) / 60);
      if (e.k === "flip") {
        brk = 0;
        if (e.live && made < 0) (chg = k), (crossed = false), Z.live++;
        else crossed = true;
      }
      if (e.k === "trip") {
        Z.trips++;
        if (start) Z.poss.push((k - start) / 60);
        start = k;
      }
    }
    const b = sim.ball;
    if (made >= 0 && sim.phase === "live" && k > made + 5 && b.y < CT.half && b.state !== "net") {
      Z.over.push((k - made) / 60);
      made = -1;
    }
    if (!crossed && b.y < 30 && b.state === "held" && sim.phase === "live") {
      crossed = true;
      if (k - chg < 330) {
        const us = sim.side(0).filter((e) => e.y < b.y + 4).length;
        const them = sim.side(1).filter((e) => e.y < b.y + 1 && e.stun <= 0).length;
        if (process.env["SHOW"] && us > them && them <= 1 && Z.brkN < 14) console.log(((k - chg) / 60).toFixed(1), "ball", b.y.toFixed(0), "us", sim.side(0).map((e) => `${e.x.toFixed(0)},${e.y.toFixed(0)}`).join(" "), "| them", sim.side(1).map((e) => `${e.x.toFixed(0)},${e.y.toFixed(0)}${e.stun > 0 ? "!" : ""}${e.late > 0 ? "z" : ""}${e.i === sim.ents[b.holder]!.man ? "*" : ""}`).join(" "));
        if (us > them && them <= 3) {
          Z.adv[`${us}-on-${them}`] = (Z.adv[`${us}-on-${them}`] ?? 0) + 1;
          Z.brkN++;
          brk = k;
        }
      }
    }
  }
  Z.games++;
  Z.margin.push(sim.score[0] - sim.score[1]);
  Z.away += sim.score[0] + sim.score[1];
  for (const t of [0, 1] as const) Z.lows.push(Math.min(...sim.energy[t].slice(0, 5))), (Z.bench += sim.box[t].slice(5).reduce((a, s) => a + s.sec, 0) / sim.box[t].reduce((a, s) => a + s.sec, 0) / 2);
}
const f = (v: number, d = 1) => v.toFixed(d);
const G = Z.games;
console.log(`${how} · ${who} · defense ${def} offense ${off} · ${G} games`);
console.log(`  stopped ${f((60 * Z.stop) / Z.steps)}s of every minute, ${f(Z.stops / G)} stops a game, somebody jumps to a new place ${f(Z.jumps / G)} times a game · a game lasts ${f(Z.steps / 3600 / G)} min`);
console.log(`  basket to a teammate having it ${f(mean(Z.inb))}s, to over half court ${f(mean(Z.over))}s (slowest tenth ${f([...Z.over].sort((a, b) => a - b)[Math.floor(Z.over.length * 0.9)] ?? 0)}s) · a trip ${f(mean(Z.poss))}s · taken away before half court ${f(Z.inbStl / G)} a game · long passes ${f(Z.long / G)}`);
console.log(`  breaks with more men than they have: ${f(Z.brkN / G)} a game (${Object.entries(Z.adv).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${f(v / G)}`).join(", ")}) of ${f(Z.live / G)} chances · points on them ${f((100 * Z.brkPts) / Z.pts, 0)}% of all, ${f(Z.brkPts / Math.max(1, Z.brkN), 2)} each`);
console.log(`  points a team ${f(Z.away / G / 2)} · trips ${f(Z.trips / G)} · fouls ${f(Z.fouls / G)} free throws ${f(Z.ft / G)} · subs ${f(Z.subs / G)}, bench plays ${f((100 * Z.bench) / G, 0)}%, most tired starter ${f(mean(Z.lows), 2)} · margin ${f(mean(Z.margin))}`);
