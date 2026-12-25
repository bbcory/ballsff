/** Person against person: how long does each STEAL or BLOCK light really stay gold, and what ends it? bun scripts/gameday/gold-length.ts (under 10 seconds) */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { cueFor } from "../../src/lib/rebuild/nba/play/arcade";
import { WholeThumb } from "../../src/lib/rebuild/nba/play/bot";
import { HoopSim, toPlayer } from "../../src/lib/rebuild/nba/play/sim";
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")); const O = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number) => { const p = pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg); return [...p.slice(0, 5).sort((a: any, b: any) => O.indexOf(a.p) - O.indexOf(b.p) || a.ht - b.ht), ...p.slice(5, 10)].map(toPlayer); };
const L: Record<string, number[]> = {}; const E: Record<string, Record<string, number>> = {};
for (let g = 0; g < 10; g++) {
  const sim = new HoopSim({ seed: g + 1, off: [], teams: [ros(g), ros(g)] as any, mode: "game", quarter: 4, human: [true, true], arcade: {} });
  // (Defenders only steer: nobody presses, so nothing the defender does cuts a light short.)
  const P = [0, 1].map((t) => { const w = new WholeThumb(sim, t as 0 | 1, makeRng(g * 9 + t), "sharp", "sharp", new Proxy(sim, { get: (o: any, k) => (k === "steal" || k === "contest" ? () => undefined : typeof o[k] === "function" ? o[k].bind(o) : o[k]) }) as any); w.steers = true; return w; });
  let was: any = null; let n = 0; let seen = 0;
  while (sim.phase !== "final") {
    P.forEach((p) => p.press());
    sim.step();
    const d = sim.ents[sim.ctrl[1]]; const c = d ? cueFor(sim, d) : null;
    const gold = !!c && (c.steal === 2 || c.big === 2);
    if (was && (!gold || c!.id !== was.id)) {
      const ev = sim.events.slice(seen).map((e) => e.k);
      const why = was.d !== d?.i ? "he became another defender" : sim.phase !== "live" ? "play over" : ev.includes("move") && c?.go ? "turned into another move" : ev.includes("wall") ? "he walled him off" : ev.includes("gather") ? "a shot went up" : ev.includes("pass") ? "passed" : d!.stun > 0 ? "beaten" : was.what === "strip" && Math.hypot(sim.ents[was.who]!.x - d!.x, sim.ents[was.who]!.y - d!.y) >= 6 ? "too far away" : "ran its course";
      const k = was.what + (was.move ? " on a move" : was.what === "strip" ? " after a wall" : ""); (L[k] ??= []).push(n); const e = (E[k] ??= {}); e[why] = (e[why] ?? 0) + 1; was = null;
    }
    if (gold) { if (!was) { was = { id: c!.id, what: c!.what, d: d!.i, who: c!.who, move: !!c!.go || c!.id[0] === "m" }; n = 0; } n++; }
    seen = sim.events.length;
  }
}
for (const [k, v] of Object.entries(L)) { v.sort((a, b) => a - b); const at = (p: number) => Math.round((v[Math.floor((v.length - 1) * p)]! / 60) * 1000); const over = (ms: number) => Math.round((100 * v.filter((x) => (x / 60) * 1000 > ms).length) / v.length);
  console.log(`${k}: ${(v.length / 10).toFixed(0)} a game · lasts ${at(0.1)} / ${at(0.5)} / ${at(0.9)} ms (short, middle, long) · long enough for 260 ms ${over(260)}%, 340 ms ${over(340)}% · ends: ${Object.entries(E[k]!).sort((a, b) => b[1] - a[1]).map(([w, x]) => `${w} ${Math.round((100 * x) / v.length)}%`).join(", ")}`); }
