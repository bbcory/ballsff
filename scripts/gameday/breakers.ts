// How many men go down in whole regular games, from the game as it is: bun scripts/gameday/breakers.ts <sharp|ordinary>:<ball handle of the home five>:<seeds from-to>
import { readFileSync } from "node:fs";
const { HoopSim, toPlayer } = await import("@/lib/rebuild/nba/play/sim");
const { WholeThumb } = await import("@/lib/rebuild/nba/play/bot");
const { makeRng } = await import("@/lib/games/rng");
const data = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")), POS = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number) => data.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg).slice(0, 10).sort((a: any, b: any) => POS.indexOf(a.p) - POS.indexOf(b.p)).map(toPlayer);
const [thumb, hnd, a, b] = process.argv[2]!.split(/[:-]/), N = Number(hnd);
const downs: Record<string, number> = {}, where: string[] = [];
const all: any[] = ((globalThis as any).__beats = []); let steps = 0, tries = 0; const pts = [0, 0], trips = [0, 0];
for (let seed = Number(a); seed <= Number(b); seed++) {
  const us = ros(12); if (N) for (const p of us as any[]) { p.a = { ...p.a, hnd: N }; if (p.fine) p.fine = { ...p.fine, hnd: N }; }
  const sim = new HoopSim({ seed, off: [], teams: [us, ros(7)], mode: "game", quarter: 4, human: [true, false], ease: 0.3, arcade: { flow: true, plays: true, stunts: true } } as any) as any, t = new WholeThumb(sim, 0, makeRng(seed + 1), thumb as any, thumb as any);
  for (let i = 0; i < 100000 && sim.phase !== "final"; i++) { t.press(); sim.step(); steps++; }
  
  for (const e of sim.events) if (e.k === "down") { downs[e.how] = (downs[e.how] ?? 0) + 1; if (e.how === "ankles") where.push(`${seed}:${e.n} by ${e.by} man ${e.e}`); }
  tries += sim.events.filter((e: any) => e.k === "move" && sim.ents[e.e]?.side === 0).length; pts[0] += sim.score[0]; pts[1] += sim.score[1]; trips[0] += sim.trips;
}
console.log(JSON.stringify({ thumb, hnd: N, downs, per70: +(((downs.ankles ?? 0) / (trips[0] / 2)) * 70).toFixed(1), points: +(pts[0] / (trips[0] / 2)).toFixed(2), theirs: +(pts[1] / (trips[0] / 2)).toFixed(2), by: where.reduce((o: any, w) => { const e = Number(w.split(" by ")[1]!.split(" ")[0]) < 5 ? "person" : "computer"; o[e] = (o[e] ?? 0) + 1; return o; }, {}) }));
