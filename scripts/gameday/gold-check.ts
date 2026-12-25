/** Does a press made on gold on the far phone still count as gold in the game? bun scripts/gameday/gold-check.ts (about 8 seconds, five games a delay, players who steer) */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { cueFor } from "../../src/lib/rebuild/nba/play/arcade";
import { WholeThumb } from "../../src/lib/rebuild/nba/play/bot";
import { GuestLink, HostLink } from "../../src/lib/rebuild/nba/play/net";
import { HoopSim, toPlayer } from "../../src/lib/rebuild/nba/play/sim";
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")); const O = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number) => { const p = pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg); return [...p.slice(0, 5).sort((a: any, b: any) => O.indexOf(a.p) - O.indexOf(b.p) || a.ht - b.ht), ...p.slice(5, 10)].map(toPlayer); };
for (const lag of [0, 4, 9]) {
  const c: Record<string, number> = {}; const add = (k: string) => (c[k] = (c[k] ?? 0) + 1);
  for (let g = 0; g < 5; g++) {
    const opts = { seed: g + 1, off: [], teams: [ros(g), ros(g)] as any, mode: "game" as const, quarter: 4, human: [true, true] as any, arcade: {} };
    const sim = new HoopSim(opts), view = new HoopSim(opts), F: any = g & 1, Ne: any = 1 - F, host = new HostLink(sim, F, 7), guest = new GuestLink(view, F);
    const pend: { k: string; gold: boolean; what: string }[] = [];
    const see = (k: string) => { const m = view.ents[view.ctrl[1]]; const q = m ? cueFor(view, m) : null; pend.push({ k, gold: !!q && (k === "steal" ? q.steal === 2 : q.big === 2), what: q?.what || "nothing" }); };
    const a = new WholeThumb(sim, Ne, makeRng(g + 1), "sharp", "sharp"), b = new WholeThumb(view, F, makeRng(g + 9), "sharp", "sharp", { stick: (_: any, x: number, y: number) => guest.stick(x, y), steal: () => (see("steal"), guest.steal()), contest: () => (see("block"), guest.contest()), swap: () => guest.swap(), pass: (_: any, t: any) => guest.pass(t), dribble: (_: any, x: any, y: any) => guest.dribble(x, y), shootDown: () => guest.shootDown(), shootUp: () => guest.shootUp(), call: () => undefined } as any);
    a.steers = b.steers = true;
    const st = sim.steal.bind(sim), ct = sim.contest.bind(sim);
    (sim as any).steal = (s: any) => { const p = s === F ? pend.shift() : null; const n = sim.events.length; const d = sim.ents[sim.ctrl[1]]!; const why = sim.phase !== "live" ? "play over" : sim.offTeam === s ? "has the ball now" : d.stun > 0 ? "off balance" : d.rcd > 0 ? "too soon after the last" : ""; st(s); if (p?.gold) { const e = sim.events.slice(n).find((x) => x.k === "reach") as any; add(`steal ${p.what}: ${e ? (e.timed ? "gold" : "NOT gold") : `dropped (${why || "?"})`}`); } };
    (sim as any).contest = (s: any) => { const p = s === F ? pend.shift() : null; const d = sim.ents[sim.ctrl[1]]!; const why = sim.phase !== "live" ? "play over" : sim.offTeam === s ? "has the ball now" : d.stun > 0 ? "off balance" : d.jump > 0 ? "already up" : ""; const was = d.jump; d.jump === 0 && (d.big = 0); ct(s); if (p?.gold) add(`block ${p.what}: ${why ? `dropped (${why})` : d.big === 2 ? "gold" : "NOT gold"}`); void was; };
    let sent = 0, n = 0; const dn: any[] = [], up: any[] = [];
    while (sim.phase !== "final") { n++; a.press(); if (host.due()) dn.push([n + lag, structuredClone(host.snap())]); while (dn[0] && dn[0][0] <= n) guest.apply(dn.shift()[1]); guest.ease(1 / 60); b.press(); if (guest.ready(((n - sent) / 60) * 1000)) { sent = n; up.push([n + lag, guest.flush()]); } while (up[0] && up[0][0] <= n) for (const i of up.shift()[1]) host.take(i); sim.step(); }
  }
  console.log(`${Math.round((lag / 60) * 1000)} ms each way:`, Object.entries(c).sort().map(([k, v]) => `${k} ${v}`).join(" · "));
}
