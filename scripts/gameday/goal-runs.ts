// (A finished player as the builder makes him; RATED=97: that in everything, CARD=80: on his way.)
// How often one run from the 1, 2, 3 or 4 scores, his own and the other side's: the run downs of a career game, set up again there.   bun scripts/gameday/goal-runs.ts <games> <tries> <thumb>
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import { newSave } from "@/lib/rebuild/season";
import { backGame } from "./takeover-down";
import { thumbDown } from "./thumbs";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [G, K, skill] = [2, 3, 4].map((i, k) => Number(process.argv[i] ?? [2, 4, 0.95][k])) as [number, number, number];
const rated = Number(process.env["RATED"] ?? 0);
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
for (const pos of ["RB", "LB"] as const) {
  const n: Record<number, [runs: number, tds: number, lost: number]> = { 99: [0, 0, 0], 98: [0, 0, 0], 97: [0, 0, 0], 96: [0, 0, 0] };
  for (let g = 0; g < G; g++) {
    const s = backGame(save, pos === "RB" ? "main.shift" : "main.thump", g, rated, pos) as any;
    const rng = makeRng(g + 9);
    for (let b = s.next(), k = 0; b && k < 7; b = s.next()) {
      const { play, look } = b.down.sim.o, def = s.job === "def";
      if (play.kind === "run" && (def || b.down.sim.runner?.id === s.me.id || play.run) && ++k)
        for (let i = 0; i < K; i++)
          for (const yl of [99, 98, 97, 96]) {
            const d = s.make({ ...b.q, yl, togo: 100 - yl }, def ? s.them : s.mine.inn, def ? s.mine.inn : s.them, play, look, g * 1000 + k * 40 + i);
            thumbDown(d, skill, makeRng(g * 7919 + k * 401 + i * 13 + yl));
            const r = d.sim.result;
            if (r?.kind !== "run") continue;
            // (Falling over it counts too: the game goes by the yards.)
            n[yl]![0]++, (r.td || yl + r.yards >= 100) && n[yl]![1]++, r.yards < 0 && n[yl]![2]++;
          }
      s.done(thumbDown(b.down, skill, rng));
    }
  }
  console.log(pos === "RB" ? "his own" : "the other side", Object.entries(n).reverse().map(([y, [a, b, c]]) => `from the ${100 - +y}: ${Math.round((100 * b) / Math.max(1, a))}% of ${a} (lost ground ${Math.round((100 * c) / Math.max(1, a))}%)`).join(" | "));
}
