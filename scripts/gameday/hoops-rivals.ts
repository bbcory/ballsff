/**
 * Two people, one game: does the better one win, and is it a game? (The win rates to reach are in the design doc.)
 *   bun scripts/gameday/hoops-rivals.ts <good|average|masher|lazy> <the same> [games] [delay ms for the second] [team edge for the second] [first seed]
 * Same team on both sides, each at home half the time. With a delay the second one plays through the real link two phones
 * use (net.ts): he sees old pictures and his presses arrive late.
 */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { cueFor, READ } from "../../src/lib/rebuild/nba/play/arcade";
import { PERSON, WholeThumb, type Buttons, type DefStyle, type OffStyle } from "../../src/lib/rebuild/nba/play/bot";
import { GuestLink, HostLink, type NetInput, type Snap } from "../../src/lib/rebuild/nba/play/net";
import { HoopSim, toPlayer, type PPlayer } from "../../src/lib/rebuild/nba/play/sim";
import type { NbaPack } from "../../src/lib/rebuild/nba/pack";

const [A = "good", B = "masher", N = "60", MS = "0", EDGE = "0", FROM = "1"] = process.argv.slice(2);
const KIND: Record<string, [OffStyle, DefStyle]> = { chaser: ["slower", "chaser"], glasser: ["glass", "ordinary"], driver: ["rim", "ordinary"], lobber: ["lobs", "ordinary"], mover: ["moves", "ordinary"], good: ["sharp", "sharp"], average: ["slower", "ordinary"], poor: ["ordinary", "ordinary"], masher: ["wild", "wild"], lazy: ["ordinary", "lazy"], standing: ["slower", "lazy"], late: ["sharp", "ordinary"], honest: ["honest", "sharp"], silent: ["sharp", "sharp"], goodO: ["sharp", "ordinary"], goodD: ["ordinary", "sharp"], timer: ["ordinary", "timer"] };
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;
const ORDER = ["PG", "SG", "SF", "PF", "C"];
const roster = (t: number, edge = 0): PPlayer[] => {
  const ps = pack.players.filter((p) => p.t === t && p.r !== "tw" && !p.out).sort((a, b) => b.mpg - a.mpg);
  const five = ps.slice(0, 5).sort((a, b) => ORDER.indexOf(a.p) - ORDER.indexOf(b.p) || a.ht - b.ht);
  return [...five, ...ps.slice(5, 10)].map(toPlayer).map((p) => (edge ? { ...p, a: Object.fromEntries(Object.entries(p.a).map(([k, v]) => [k, Math.min(99, v + edge)])) as typeof p.a } : p));
};
/** One number of the average player changed: NOTICE, MISREAD or REACT (what the referee calls borrowing), or LATE for a good one 83 ms slower. */
const env = process.env;
// (Trying numbers of `read` without touching the rules: READX='{"take":0.1}')
if (env["READX"]) Object.assign(READ, JSON.parse(env["READX"]!));
if (env["NOTICE"]) Object.assign(PERSON.ordinary, { sees: PERSON.sharp.sees });
if (env["MISREAD"]) Object.assign(PERSON.ordinary, { wrong: PERSON.sharp.wrong, jumpy: PERSON.sharp.jumpy });
if (env["REACT"]) Object.assign(PERSON.ordinary, { react: PERSON.sharp.react, sd: PERSON.sharp.sd, least: PERSON.sharp.least });
if (env["LATE"]) Object.assign(PERSON.ordinary, PERSON.sharp, { react: PERSON.sharp.react + 5, least: PERSON.sharp.least + 5 });
const lag = Math.round((parseFloat(MS) / 1000) * 60);
/** "0L" = through the link, with no delay: what the link itself costs. */
const link = lag > 0 || MS === "0L";
const R = { wins: 0, margin: 0, leads: 0, close: 0, late: 0, ppt: [0, 0], trips: [0, 0], stl: [0, 0], blk: [0, 0], wall: [0, 0], tip: [0, 0], fire: [0, 0], fake: [0, 0], pass: [0, 0], move: [0, 0], open: [0, 0], shots: [0, 0], sec: 0, n: 0, chances: [0, 0], defT: [0, 0], how: {} as Record<string, number> };
const games = Number(N);
for (let g = 0; g < games; g++) {
  const seed = Number(FROM) + g;
  const flip = g % 2 === 1;
  // Whose thumbs are whose: `first` is the team A plays.
  const first: 0 | 1 = flip ? 1 : 0;
  const second: 0 | 1 = flip ? 0 : 1;
  const team = (seed * 7) % 30;
  const teams = [roster(team, first === 0 ? 0 : Number(EDGE)), roster(team, first === 1 ? 0 : Number(EDGE))] as [PPlayer[], PPlayer[]];
  const opts = { seed, off: [], teams, mode: "game" as const, quarter: Number(process.env["QUARTER"] ?? 4), human: [true, true] as [boolean, boolean], arcade: { ...(process.env["SOFT"] ? { soft: Number(process.env["SOFT"]) as 0 } : {}), ...(process.env["READ"] ? { read: true } : {}), ...(process.env["FLOW"] ? { flow: true } : {}), ...(process.env["PLAYS"] ? { plays: true } : {}), ...(process.env["STUNTS"] ? { stunts: true } : {}) } };
  const sim = new HoopSim(opts);
  const a = new WholeThumb(sim, first, makeRng(seed * 31 + 1), ...KIND[A]!);
  let b: WholeThumb;
  let far = () => {};
  if (link) {
    const host = new HostLink(sim, second, 7);
    const view = new HoopSim(opts);
    const guest = new GuestLink(view, second);
    const down: [number, Snap][] = [];
    const up: [number, NetInput[]][] = [];
    const hands: Buttons = { stick: (_, x, y) => guest.stick(x, y), steal: () => guest.steal(), contest: () => guest.contest(), swap: () => guest.swap(), pass: (_, to) => guest.pass(to), dribble: (_, k, lr) => guest.dribble(k, lr), shootDown: () => guest.shootDown(), shootUp: () => guest.shootUp(), call: () => undefined };
    b = new WholeThumb(view, second, makeRng(seed * 31 + 2), ...KIND[B]!, hands);
    let sent = 0;
    far = () => {
      const now = R.n;
      if (host.due()) down.push([now + lag, structuredClone(host.snap())]);
      while (down[0] && down[0][0] <= now) guest.apply(down.shift()![1]);
      guest.ease(1 / 60);
      b.press();
      if (guest.ready(((now - sent) / 60) * 1000)) (sent = now), up.push([now + lag, guest.flush()]);
      while (up[0] && up[0][0] <= now) for (const i of up.shift()![1]) host.take(i);
    };
  } else b = new WholeThumb(sim, second, makeRng(seed * 31 + 2), ...KIND[B]!);
  if (A === "silent") a.silent = true;
  // (MOVES=0 or 3: how often A makes a dribble move, against how often a good player does.)
  // (LOBS=1: A throws every lob the moment it is there.)
  if (process.env["LOBS"]) a.lobs = true;
  if (process.env["MOVES"]) a.moves = Number(process.env["MOVES"]);
  if (B === "silent") b.silent = true;
  if (process.env["STEER"]) a.steers = b.steers = true;
  let lead = 0;
  let at3 = 0;
  let seen = 0;
  const was = ["", ""];
  while (sim.phase !== "final" && sim.n < 60 * 60 * 40) {
    a.press();
    if (link) far();
    else b.press();
    sim.step();
    R.n++;
    if (sim.phase === "live") {
      R.sec++;
      const w = sim.offTeam === first ? 1 : 0;
      R.defT[w]++;
      const d = sim.ents[sim.ctrl[1]];
      const c = d ? cueFor(sim, d) : null;
      if (c?.act && c.id !== was[w]) (was[w] = c.id), R.chances[w]++;
    }
    for (; seen < sim.events.length; seen++) {
      const e = sim.events[seen]! as any;
      const w = (i: number) => (sim.ents[i]?.team === first ? 0 : 1);
      if (e.k === "make") {
        R.how[e.oop ? "oop" : e.pts === 3 ? "three" : e.kind] = (R.how[e.oop ? "oop" : e.pts === 3 ? "three" : e.kind] ?? 0) + 1;
      } else if (e.k === "trip") R.trips[sim.offTeam === first ? 0 : 1]++;
      else if (e.k === "steal") R.stl[w(e.by)]++;
      else if (e.k === "block") R.blk[w(e.by)]++;
      else if (e.k === "wall") R.wall[w(e.by)]++;
      else if (e.k === "tip") R.tip[w(e.by)]++;
      else if (e.k === "show") R.fake[w(e.e)]++;
      else if (e.k === "pass") R.pass[w(e.e)]++;
      else if (e.k === "move") R.move[w(e.e)]++;
      else if (e.k === "release" && e.kind !== "ft") (R.shots[w(e.e)]++, (R.open[w(e.e)] += e.chance));
      else if (e.k === "fire") R.fire[e.team === first ? 0 : 1]++;
      const m = Math.sign(sim.score[0] - sim.score[1]);
      if (m && lead && m !== lead) R.leads++;
      if (m) lead = m;
    }
    if (sim.q === 4 && sim.gclock === 60 * 60 && !at3) (at3 = 1), Math.abs(sim.score[0] - sim.score[1]) <= 5 && R.late++;
  }
  const m = sim.score[first] - sim.score[second];
  if (m > 0) R.wins++;
  R.margin += m;
  R.ppt[0] += sim.score[first];
  R.ppt[1] += sim.score[second];
}
const p = (v: number, d = 1) => v.toFixed(d);
const both = (x: number[], per: number[]) => `${p((100 * x[0]!) / per[0]!, 0)}/${p((100 * x[1]!) / per[1]!, 0)}`;
const T = R.trips;
const D = [T[1]!, T[0]!];
const se = Math.sqrt(((R.wins / games) * (1 - R.wins / games)) / games) * 196;
console.log(`${process.env["READ"] ? "read, " : ""}${process.env["SOFT"] ? `soft ${process.env["SOFT"]}: ` : ""}${process.env["STEER"] ? "steering, " : ""}${A} v ${B}${link ? ` (${MS} ms each way)` : ""}${EDGE !== "0" ? ` (his team +${EDGE})` : ""}: ${A} wins ${p((100 * R.wins) / games, 0)}% (±${p(se, 0)}) of ${games} · by ${p(R.margin / games)} · ${p(R.ppt[0]! / games, 0)}-${p(R.ppt[1]! / games, 0)} · a trip ${p(R.ppt[0]! / T[0]!, 2)}/${p(R.ppt[1]! / T[1]!, 2)}, ${p(R.sec / 60 / (T[0]! + T[1]!))}s
   for 100 trips defended: steals ${both(R.stl, D)} blocks ${both(R.blk, D)} walls ${both(R.wall, D)} tips ${both(R.tip, D)} · pump fakes a game ${p(R.fake[0]! / games)}/${p(R.fake[1]! / games)} · passes a trip ${p(R.pass[0]! / T[0]!)}/${p(R.pass[1]! / T[1]!)} moves ${p(R.move[0]! / T[0]!)}/${p(R.move[1]! / T[1]!)} a shot is worth ${p(R.open[0]! / R.shots[0]!, 2)}/${p(R.open[1]! / R.shots[1]!, 2)} · fires ${p(R.fire[0]! / games)}/${p(R.fire[1]! / games)}
   something to answer every ${p(R.defT[0]! / 60 / Math.max(1, R.chances[0]!))}/${p(R.defT[1]! / 60 / Math.max(1, R.chances[1]!))}s · lead changes ${p(R.leads / games)} · within 5 with a minute left ${p((100 * R.late) / games, 0)}% · baskets ${Object.entries(R.how).map(([k, v]) => `${k} ${p((100 * v) / Object.values(R.how).reduce((x, y) => x + y, 0), 0)}%`).join(" ")}`);
