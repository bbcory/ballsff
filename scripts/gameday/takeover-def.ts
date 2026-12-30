// A defender's takeovers over whole seasons, by a scripted thumb: picks, forced fumbles, sacks, tackles. 17 games of a finished one as the builder makes him (RATED=97: that in everything, which nobody can build), a new season each time.
// The best season must stay at or under the real records: 14 interceptions, 10 forced fumbles, 23 sacks.
// bun scripts/gameday/takeover-def.ts <EDGE|LB|CB|S> <id> <own|now|none> <thumb 0-1> <seasons> [first]     (now: as it was, without its own rule and without waiting for its moment; none: never tapped)
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import { RULES } from "@/lib/rebuild/play/takes";
import { newSave } from "@/lib/rebuild/season";
import { backGame } from "./takeover-down";
import { thumbDown } from "./thumbs";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [pos, id, mode] = [process.argv[2] ?? "CB", process.argv[3] ?? "main.ball", process.argv[4] ?? "own"], [skill, N, from] = [5, 6, 7].map((i, k) => Number(process.argv[i] ?? [0.95, 2, 0][k])) as [number, number, number];
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3), seasons: Record<string, number>[] = [];
if (mode === "now") for (const r of Object.values(RULES)) delete r.moment;
for (let y = from; y < from + N; y++) {
  const sum: Record<string, number> = { downs: 0, lit: 0, taps: 0, came: 0 };
  for (let i = 0; i < Number(process.env["GAMES"] ?? 17); i++) {
    const g = y * 17 + i, s = backGame(save, id, g, Number(process.env["RATED"] ?? 0), pos) as any, rng = makeRng(g + 9);
    for (let b = s.next() as any, n = 0; b && n < 300; b = s.next(), n++) {
      if (mode !== "none" && s.takeOver()) (b = s.beat), sum["taps"]!++;
      if (b.hot) sum["lit"]!++;
      if (mode === "now" && b.down.sim.o.take) b.down.sim.o.take = undefined;
      const had = s.came;
      s.done(thumbDown(b.down, skill, rng));
      sum["downs"]!++;
      if (s.came && !had) sum["came"]!++;
    }
    for (const [k, v] of Object.entries(s.result().stats)) sum[k] = (sum[k] ?? 0) + (v as number);
  }
  seasons.push(sum);
}
const of = (k: string) => { const v = seasons.map((s) => s[k] ?? 0); return `${k} ${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1)} / ${Math.max(...v)}`; };
console.log(pos, id, mode, "thumb", skill, `${N} seasons, average / best:`, [...new Set(seasons.flatMap((s) => Object.keys(s)))].map(of).join(", "));
