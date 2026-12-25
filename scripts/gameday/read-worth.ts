/** read, two people: what the rest of the trip is worth after each kind of answer. bun scripts/gameday/read-worth.ts [games] (a second a game, so through the queue) */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { WholeThumb } from "../../src/lib/rebuild/nba/play/bot";
import { HoopSim, toPlayer } from "../../src/lib/rebuild/nba/play/sim";
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")); const O = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number) => { const p = pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg); return [...p.slice(0, 5).sort((a: any, b: any) => O.indexOf(a.p) - O.indexOf(b.p) || a.ht - b.ht), ...p.slice(5, 10)].map(toPlayer); };
const D = ["burst", "inout", "spin"], H = ["cross", "between", "behind"]; const W: Record<string, [number, number, number, number]> = {};
for (let g = 0; g < Number(process.argv[2] ?? 8); g++) {
  const sim = new HoopSim({ seed: g + 200, off: [], teams: [ros(g % 30), ros(g % 30)] as any, mode: "game", quarter: 4, human: [true, true], arcade: { read: true, soft: Number(process.env["SOFT"] ?? 2) as 2, flow: true, plays: true, stunts: true } });
  const P = [0, 1].map((t) => new WholeThumb(sim, t as 0 | 1, makeRng(g * 9 + t), "sharp", "ordinary"));
  let was: any = null, seen = 0; let open: { k: string; s: number; t: number; trip: string; stun: number }[] = [];
  while (sim.phase !== "final") {
    P.forEach((p) => p.press()); const off = sim.offTeam; const key = `${sim.trips}${off}`; const b4 = was; sim.step();
    const t = sim.arc!.tell?.k === "move" ? sim.arc!.tell : null; const ev = sim.events.slice(seen); seen = sim.events.length;
    if (b4 && b4.tell !== t && !(t?.turned && t.e === b4.tell.e)) { const kind = D.includes(b4.tell.move) ? "drive" : H.includes(b4.tell.move) ? "cross" : "stay"; const got = ev.some((e) => e.k === "steal" || e.k === "tip" || e.k === "wall"); const d = sim.ents[sim.ents[b4.tell.e]!.man]; const cut = b4.tell.t < b4.tell.T - 1 ? ev.some((e) => e.k === "pass") ? "cut by a pass" : ev.some((e) => e.k === "gather") ? "cut by a shot" : "cut, lost the ball or too far" : "no answer"; open.push({ k: `${kind}: ${got ? "right" : b4.tell.said ?? cut}`, s: sim.score[off], t: off, trip: key, stun: d?.stun ?? 0 }); }
    was = t ? { tell: t } : null;
    const now = `${sim.trips}${sim.offTeam}`; if (now !== key || sim.phase === "dead") { for (const o of open) { const w = (W[o.k] ??= [0, 0, 0, 0]); w[0]++; const p = sim.score[o.t as 0] - o.s; w[1] += p; w[2] += p * p; w[3] += o.stun; } open = []; }
  }
}
for (const [k, [n, s, q, st]] of Object.entries(W).filter((x) => x[1][0] > 25).sort()) { const m = s / n; console.log(`${k.padEnd(36)} ${String(n).padStart(4)} times · ${m.toFixed(2)} points on the rest of the trip (±${(1.96 * Math.sqrt((q / n - m * m) / n)).toFixed(2)}) · he is frozen ${(st / n).toFixed(0)} steps`); }
