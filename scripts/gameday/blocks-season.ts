/** Blocked kicks over whole franchise seasons, every game simmed, with and without: bash count.sh bun scripts/gameday/blocks-season.ts 10 */
import { readFileSync } from "node:fs";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { depthOf, blocksIn, newSave, rosterOf } from "@/lib/rebuild/season";
import { lineupFrom } from "@/lib/rebuild/depth";
import { makeRng, mixSeed } from "@/lib/games/rng";
import { simGame } from "@/lib/rebuild/sim";
const seasons = Number(process.argv[2] ?? 10), pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;
for (const on of [false, true]) {
  const n: Record<string, number> = {}, add = (k: string, x = 1) => (n[k] = (n[k] ?? 0) + x);
  for (let s = 1; s <= seasons; s++) {
    const save = newSave(pack, 0, 0, s * 7919);
    if (on) save.blk = 1;
    for (const g of save.schedule.filter((x) => !x.po)) {
      const line = (t: number) => lineupFrom(depthOf(save, t), rosterOf(save, t)), r = simGame(line(g.h), line(g.a), makeRng(mixSeed(save.seed, g.id)), { keepPlays: true, ...blocksIn(save, g) });
      add("games"), add("points", r.hs + r.as);
      for (const p of r.plays ?? []) if (["fg", "fgx", "xp", "xpx", "punt"].includes(p.k)) add(p.k), p.blk && add(`b ${p.k}`), p.k === "punt" && /returned/.test(p.txt) && add("back"), p.k === "punt" && p.td && add("all the way");
    }
  }
  const v = (k: string) => n[k] ?? 0, f = v("fg") + v("fgx"), x = v("xp") + v("xpx"), teams = 32 * seasons, all = v("b fgx") + v("b xpx") + v("b punt");
  console.log(`COUNT ${on ? "with" : "without"} blocks, ${seasons} seasons, ${v("games")} games: field goals ${((100 * v("fg")) / f).toFixed(1)}% of ${f} (${((100 * v("b fgx")) / f).toFixed(2)}% blocked), extra points ${((100 * v("xp")) / x).toFixed(1)}% of ${x} (${((100 * v("b xpx")) / x).toFixed(2)}% blocked), punts ${v("punt")} (${((100 * v("b punt")) / Math.max(1, v("punt"))).toFixed(2)}% blocked); a team and season ${(all / teams).toFixed(2)}; points a game ${(v("points") / v("games")).toFixed(1)}; punts brought back ${v("back")}, all the way ${v("all the way")} (${((100 * v("all the way")) / Math.max(1, v("back"))).toFixed(2)}%)`);
}
