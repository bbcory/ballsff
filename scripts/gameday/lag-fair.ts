/**
 * The same games with a proposed rule for ranked, nothing of which the app does: HOLD=ms, the near (host) phone's own presses wait
 * as long as the far one's take to arrive (the line's delay, at most HOLD); LATE=steps, how far back a far press is believed.
 *
 * Arcade basketball over a pretend line, whole games between two equal people (needs a branch with the arcade rules and bot.ts):
 *   bun scripts/gameday/lag-hoops.ts <first seed> <seconds> <file to add results to>      then: ... show <file>
 * The far phone is always the away team, as in the app. Delay is each way, a fifth of it uneven, in order; lost = never arrives.
 * Every line plays the same seeds in turn, so they can be compared game for game and stopping early favors none.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { ARC } from "../../src/lib/rebuild/nba/play/arcade";
import { WholeThumb } from "../../src/lib/rebuild/nba/play/bot";
import { GuestLink, HostLink } from "../../src/lib/rebuild/nba/play/net";
import { HoopSim, toPlayer } from "../../src/lib/rebuild/nba/play/sim";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [from = "1", secs = "8", file = ""] = process.argv.slice(2);
const LINES: [number, number][] = [[0, 0], [75, 0], [150, 0], [250, 0]];
const HOLD = Number(process.env["HOLD"] ?? 0);
if (process.env["LATE"]) (ARC as any).late = Number(process.env["LATE"]);
const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "-");
if (from === "show") {
  const all = readFileSync(secs, "utf8").trim().split("\n").map((l) => JSON.parse(l));
  console.table(LINES.map(([ms, lost]) => {
    const g = all.filter((x) => x.ms === ms && x.lost === lost);
    const s = (k: string, t: number) => g.reduce((a, x) => a + x[k][t], 0);
    const w = g.filter((x) => x.score[1] > x.score[0]).length;
    const both = (k: string) => `${(s(k, 0) / g.length).toFixed(1)} / ${(s(k, 1) / g.length).toFixed(1)}`;
    return { "each way": ms, lost: pct(lost, 1), games: g.length, "far wins": `${pct(w, g.length)} ±${Math.round(196 * Math.sqrt(((w / g.length) * (1 - w / g.length)) / g.length))}`, "points near/far": both("score"), "release good": `${pct(s("good", 0), s("rel", 0))} / ${pct(s("good", 1), s("rel", 1))}`, late: `${pct(s("late", 0), s("rel", 0))} / ${pct(s("late", 1), s("rel", 1))}`, "steals near/far": both("stl"), "blocks near/far": both("blk"), "messages/s down, up": `${(g.reduce((a, x) => a + x.down, 0) / g.reduce((a, x) => a + x.sec, 0)).toFixed(1)}, ${(g.reduce((a, x) => a + x.up, 0) / g.reduce((a, x) => a + x.sec, 0)).toFixed(1)}` };
  }));
  process.exit(0);
}
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8"));
const ORDER = ["PG", "SG", "SF", "PF", "C"];
const roster = (t: number) => {
  const ps = pack.players.filter((p: any) => p.t === t && p.r !== "tw" && !p.out).sort((a: any, b: any) => b.mpg - a.mpg);
  return [...ps.slice(0, 5).sort((a: any, b: any) => ORDER.indexOf(a.p) - ORDER.indexOf(b.p) || a.ht - b.ht), ...ps.slice(5, 10)].map(toPlayer);
};
const end = Date.now() + Number(secs) * 1000;
let done = 0;
for (let seed = Number(from); Date.now() < end; seed++) {
  const round: string[] = [];
  for (const [ms, lost] of LINES) {
    const t = (seed * 7) % 30;
    const opt = (): any => ({ seed, off: [], teams: [roster(t), roster(t)], mode: "game", quarter: 4, human: [true, true], ...(process.env["PLAIN"] ? {} : { arcade: {} }) });
    const sim = new HoopSim(opt()) as any;
    const host = new HostLink(sim, 1, 7);
    const view = new HoopSim(opt());
    const far = new GuestLink(view, 1) as any;
    const r = makeRng(seed * 97 + ms);
    const line = () => { const q: [number, string][] = []; let last = 0; return { send: (n: number, m: unknown) => { if (r.next() < lost) return; last = Math.max(last, n + (ms * (0.8 + r.next() * 0.4) * 60) / 1000); q.push([last, JSON.stringify(m)]); }, take: (n: number) => { const o: any[] = []; while (q[0] && q[0][0] <= n) o.push(JSON.parse(q.shift()![1])); return o; } }; };
    const down = line(), up = line();
    const hands: any = { stick: (_: any, x: number, y: number) => far.stick(x, y), steal: () => far.steal(), contest: () => far.contest(), swap: () => far.swap(), pass: (_: any, to: number) => far.pass(to), dribble: (_: any, k: any, lr: number) => far.dribble(k, lr), shootDown: () => far.shootDown(), shootUp: () => far.shootUp(), call: (_: any, w: any) => far.call?.(w) };
    // (LESS=ms: the wait is the line less this much.)
    const wait = Math.round((Math.max(0, Math.min(ms - Number(process.env["LESS"] ?? 0), HOLD)) * 60) / 1000);
    const held: [number, () => void][] = [];
    let n = 0;
    const later = (f: () => void) => (wait ? held.push([n + wait, f]) : f());
    const near: any = { stick: (s: 0 | 1, x: number, y: number) => later(() => sim.stick(s, x, y)), steal: (s: 0 | 1) => later(() => sim.steal(s)), contest: (s: 0 | 1) => later(() => sim.contest(s)), swap: (s: 0 | 1) => later(() => sim.swap(s)), pass: (s: 0 | 1, to: number) => later(() => sim.pass(s, to)), dribble: (s: 0 | 1, k: any, lr: number) => later(() => sim.dribble(s, k, lr)), shootDown: (s: 0 | 1) => later(() => sim.shootDown(s)), shootUp: (s: 0 | 1) => { const me = sim.ents.find((e: any) => e.team === s && e.shot && e.shot.rel < 0); const t = me ? Math.max(1, Math.round(me.shot.t)) : 0; later(() => sim.shootUp(s, t)); }, call: (s: 0 | 1, w: any) => later(() => sim.call(s, w)) };
    const a = new WholeThumb(sim, 0, makeRng(seed * 31 + 1), "sharp", "sharp", wait || process.env["PROXY"] ? near : sim);
    const b = new WholeThumb(view, 1, makeRng(seed * 31 + 2), "sharp", "sharp", hands);
    const o = { seed, ms, lost, score: [0, 0], rel: [0, 0], good: [0, 0], late: [0, 0], stl: [0, 0], blk: [0, 0], down: 0, up: 0, sec: 0 };
    let sent = 0, seen = 0;
    for (; sim.phase !== "final" && n < 60 * 60 * 40; n++) {
      while (held[0] && held[0][0] <= n) held.shift()![1]();
      a.press();
      if (host.due()) o.down++, down.send(n, host.snap());
      for (const s of down.take(n)) far.apply(s);
      far.ease(1 / 60);
      b.press();
      if (far.ready(((n - sent) / 60) * 1000)) (sent = n), o.up++, up.send(n, far.flush());
      for (const m of up.take(n)) for (const i of m) host.take(i);
      sim.step();
      for (; seen < sim.events.length; seen++) {
        const e = sim.events[seen];
        if (e.k === "release" && !e.auto && e.kind !== "ft") { const s = sim.ents[e.e].team; o.rel[s]!++; if (e.grade === "perfect" || e.grade === "good") o.good[s]!++; if (e.grade === "late") o.late[s]!++; }
        else if (e.k === "steal") o.stl[sim.ents[e.by].team]!++;
        else if (e.k === "block") o.blk[sim.ents[e.by].team]!++;
      }
    }
    if (sim.phase !== "final") console.log("NEVER ENDED", seed, ms, lost);
    o.score = [sim.score[0], sim.score[1]];
    o.sec = n / 60;
    round.push(JSON.stringify(o));
  }
  // (Only whole rounds count.)
  if (file) appendFileSync(file, round.join("\n") + "\n");
  done++;
}
console.log(`${done} rounds of ${LINES.length} games from seed ${from}`);
