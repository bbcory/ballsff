// Men who go down in whole regular games: how many share a spot with somebody in the first third of a second, and does the game score as before? bun scripts/gameday/overlap.ts <first seed> <last>
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { PLAYS2 } from "@/lib/rebuild/nba/play/plays";
import { HoopSim, toPlayer } from "@/lib/rebuild/nba/play/sim";
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")), POS = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number) => pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg).slice(0, 10).sort((a: any, b: any) => POS.indexOf(a.p) - POS.indexOf(b.p)).map(toPlayer);
// (STILL=1: he stays where he fell, as it was.)
if (process.env["STILL"]) (PLAYS2 as any).under = 0;
const [a, b] = [Number(process.argv[2] ?? 1), Number(process.argv[3] ?? 12)];
const F: Record<string, { n: number; on: number; near: number }> = {}; let trips = 0; const pts = [0, 0];
for (let seed = a; seed <= b; seed++) {
  const s = new HoopSim({ seed, off: [], teams: [ros(seed % 30), ros((seed + 11) % 30)], mode: "game", quarter: 4, human: [true, false], ease: 0.3, arcade: { flow: true, plays: true, stunts: true } } as any);
  const t = new WholeThumb(s, 0, makeRng(seed + 1), "sharp", "ordinary");
  const open: { e: number; how: string; n: number; min: number }[] = []; let seen = 0;
  while (s.phase !== "final") {
    t.press(); s.step();
    for (; seen < s.events.length; seen++) { const e = s.events[seen] as any; if (e.k === "down" && e.how !== "stumble") open.push({ e: e.e, how: e.how === "ankles" ? "ankle breaker" : "dunked on", n: s.n, min: 99 }); }
    for (const o of open) if (s.n - o.n <= 20) { const m = s.ents[o.e]!; for (const x of s.ents) if (x !== m && !x.down && x.z < 1.5) o.min = Math.min(o.min, Math.hypot(x.x - m.x, x.y - m.y)); }
  }
  for (const o of open) { const f = (F[o.how] ??= { n: 0, on: 0, near: 0 }); f.n++; if (o.min < 1.2) f.on++; f.near += Math.min(9, o.min); }
  trips += s.trips; pts[0] += s.score[0]; pts[1] += s.score[1];
}
for (const [k, f] of Object.entries(F)) console.log(`${k}: ${f.n}, on the same spot ${f.on} (${Math.round((100 * f.on) / f.n)}%), nearest ${(f.near / f.n).toFixed(1)} ft`);
console.log(`${b - a + 1} games: ${(pts[0] / (b - a + 1)).toFixed(1)}-${(pts[1] / (b - a + 1)).toFixed(1)}, ${((2 * pts[0]) / trips).toFixed(3)} and ${((2 * pts[1]) / trips).toFixed(3)} a trip`);
