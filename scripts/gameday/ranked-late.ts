/**
 * Ranked basketball (plain rules) over a pretend line: the host's wait for a far person's late release (sim.ts `farHold`).
 *   bun scripts/gameday/ranked-late.ts <mode> <first seed> <seconds> <results file>      then: ... show <results file>
 * Modes: new (both phones new) · oldguest (the far phone sends nothing about its line: today's far phone) · oldhost
 * (BASE=<folder with yesterday's play/ files>: the host is yesterday's) · cheat (a tampered far phone: says it is slow, holds the ball
 * HOLD steps past the top and claims the top) · cheatnow (the same trick yesterday's rules already allow: holds 14, claims the top).
 * The far phone is always the away team. Delay is each way, a fifth of it uneven, in order. Every line plays the same seeds.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { makeRng } from "../../src/lib/games/rng";
import { WholeThumb } from "../../src/lib/rebuild/nba/play/bot";
import { GuestLink, HostLink } from "../../src/lib/rebuild/nba/play/net";
import { HoopSim, IN, toPlayer } from "../../src/lib/rebuild/nba/play/sim";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [mode = "new", from = "1", secs = "8", file = ""] = process.argv.slice(2);
const LINES = (process.env["LINES"] ?? "30,80,150,250").split(",").map(Number);
const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "-");
if (mode === "show") {
  const all = readFileSync(from, "utf8").trim().split("\n").map((l) => JSON.parse(l));
  const keys = [...new Set(all.map((x) => `${x.mode} ${x.ms}`))];
  console.table(keys.map((key) => {
    const g = all.filter((x) => `${x.mode} ${x.ms}` === key);
    const s = (k: string, t: number) => g.reduce((a, x) => a + x[k][t], 0);
    const w = g.filter((x) => x.score[1] > x.score[0]).length;
    const both = (k: string) => `${(s(k, 0) / g.length).toFixed(1)} / ${(s(k, 1) / g.length).toFixed(1)}`;
    return { "mode ms": key, games: g.length, "far wins": `${pct(w, g.length)} ±${Math.round(196 * Math.sqrt(((w / g.length) * (1 - w / g.length)) / g.length))}`, "points host/far": both("score"), "good host/far": `${pct(s("good", 0), s("rel", 0))} / ${pct(s("good", 1), s("rel", 1))}`, "late host/far": `${pct(s("late", 0), s("rel", 0))} / ${pct(s("late", 1), s("rel", 1))}`, "blocks host/far": both("blk") };
  }));
  process.exit(0);
}
const old = process.env["BASE"] ? await import(resolve(process.env["BASE"], "sim.ts")) : null;
const oldNet = process.env["BASE"] ? await import(resolve(process.env["BASE"], "net.ts")) : null;
const Sim: any = mode === "oldhost" ? old!.HoopSim : HoopSim;
const Host: any = mode === "oldhost" ? oldNet!.HostLink : HostLink;
const HOLD = Number(process.env["HOLD"] ?? (mode === "cheat" ? 24 : 14));
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8"));
const ORDER = ["PG", "SG", "SF", "PF", "C"];
const roster = (t: number) => {
  const ps = pack.players.filter((p: any) => p.t === t && p.r !== "tw" && !p.out).sort((a: any, b: any) => b.mpg - a.mpg);
  return [...ps.slice(0, 5).sort((a: any, b: any) => ORDER.indexOf(a.p) - ORDER.indexOf(b.p) || a.ht - b.ht), ...ps.slice(5, 10)].map(toPlayer);
};
const end = Date.now() + Number(secs) * 1000;
for (let seed = Number(from); Date.now() < end; seed++) {
  for (const ms of LINES) {
    const t = (seed * 7) % 30;
    const opt = (): any => ({ seed, off: [], teams: [roster(t), roster(t)], mode: "game", quarter: 4, human: [true, true] });
    const sim = new Sim(opt()) as any;
    const host = new Host(sim, 1, 7);
    const view = new HoopSim(opt());
    const far = new GuestLink(view, 1) as any;
    const r = makeRng(seed * 97 + ms);
    const line = () => { const q: [number, string][] = []; let last = 0; return { send: (n: number, m: unknown) => { last = Math.max(last, n + (ms * (0.8 + r.next() * 0.4) * 60) / 1000); q.push([last, JSON.stringify(m)]); }, take: (n: number) => { const o: any[] = []; while (q[0] && q[0][0] <= n) o.push(JSON.parse(q.shift()![1])); return o; } }; };
    const down = line(), up = line();
    const cheats = mode === "cheat" || mode === "cheatnow";
    const hands: any = { stick: (_: any, x: number, y: number) => far.stick(x, y), steal: () => far.steal(), contest: () => far.contest(), swap: () => far.swap(), pass: (_: any, to: number) => far.pass(to), dribble: (_: any, k: any, lr: number) => far.dribble(k, lr), shootDown: () => { far.shootDown(); if (mode === "cheat") for (const m of far.out) if (m[0] === IN.seen) m[1] = Math.max(1, m[1] - 30); }, shootUp: () => { if (!cheats) far.shootUp(); }, call: (_: any, w: any) => far.call?.(w) };
    const a = new WholeThumb(sim, 0, makeRng(seed * 31 + 1), "sharp", "sharp");
    const b = new WholeThumb(view, 1, makeRng(seed * 31 + 2), "sharp", "sharp", hands);
    const o = { seed, ms, mode, score: [0, 0], rel: [0, 0], good: [0, 0], late: [0, 0], blk: [0, 0] };
    let n = 0, sent = 0, seen = 0, asked: unknown = null;
    for (; sim.phase !== "final" && n < 60 * 60 * 40; n++) {
      a.press();
      if (host.due()) down.send(n, host.snap());
      for (const s of down.take(n)) far.apply(s);
      far.ease(1 / 60);
      b.press();
      const me = far.mine();
      // (A tampered phone knows the true top. Only a jump shot is worth holding longer; the rest he lands sooner.)
      if (cheats && me?.shot && me.shot.rel < 0 && me.team === 1 && asked !== me.shot && me.shot.t >= me.shot.ideal + (me.shot.kind === "jumper" ? HOLD : Math.min(HOLD, 10))) {
        asked = me.shot;
        far.out.push([IN.shootUp, sim.ents[me.i]?.shot?.ideal ?? me.shot.ideal, 0]);
        far.urgent = true;
      }
      if (far.ready(((n - sent) / 60) * 1000)) {
        sent = n;
        // (A far phone from before this change says nothing about its line.)
        up.send(n, far.flush().filter((m: number[]) => !(mode === "oldguest" && m[0] === IN.seen)));
      }
      for (const m of up.take(n)) for (const i of m) host.take(i);
      sim.step();
      for (; seen < sim.events.length; seen++) {
        const e = sim.events[seen];
        if (e.k === "release" && !e.auto && e.kind !== "ft") { const s = sim.ents[e.e].team; o.rel[s]!++; if (s === 1) { const k = ((o as any).kinds ??= {})[e.kind] ??= [0, 0]; k[0]++; if (e.grade === "late") k[1]++; } if (e.grade === "perfect" || e.grade === "good") o.good[s]!++; if (e.grade === "late") o.late[s]!++; }
        else if (e.k === "block") o.blk[sim.ents[e.by].team]!++;
      }
    }
    if (sim.phase !== "final") console.log("NEVER ENDED", seed, ms, mode);
    o.score = [sim.score[0], sim.score[1]];
    if (file) appendFileSync(file, JSON.stringify(o) + "\n");
  }
}
