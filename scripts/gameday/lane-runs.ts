// Yards a run for a back who doesn't look at the light, one who follows the honest guess, and one who follows it as it was: the runs of career games, from his own 30, the same downs each time.
// bun scripts/gameday/lane-runs.ts <games> <tries> <thumb> [ways: none honest was]
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import { LANE } from "@/lib/rebuild/play/sight";
import { newSave } from "@/lib/rebuild/season";
import { backGame } from "./takeover-down";
import { thumbDown } from "./thumbs";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [G, K, skill] = [2, 3, 4].map((i, k) => Number(process.argv[i] ?? [3, 4, 0.95][k])) as [number, number, number], ways = process.argv.length > 5 ? process.argv.slice(5) : ["none", "honest", "was"];
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const sum: Record<string, number[]> = Object.fromEntries(ways.map((w) => [w, []]));
for (let g = 0; g < G; g++) {
  const s = backGame(save, "main.eyes", g, Number(process.env["RATED"] ?? 97)) as any, rng = makeRng(g + 9);
  for (let b = s.next(), k = 0; b && k < 7; b = s.next()) {
    const { play, look } = b.down.sim.o;
    if (play.kind === "run" && b.down.sim.runner?.id === s.me.id && ++k)
      for (let i = 0; i < K; i++)
        for (const w of ways) {
          LANE.honest = w !== "was";
          const d = s.make({ ...b.q, yl: 30, togo: 10 }, s.mine.inn, s.them, play, look, g * 1000 + k * 40 + i), sim = d.sim as any, step = sim.step, follows = makeRng(g * 31 + k * 7 + i).next() < 0.3 + skill * 0.6;
          if (w !== "none" && follows)
            sim.step = function (this: any) {
              if (this === sim && this.lane && this.phase === "run" && this.ball.held === s.me.id && this.tick % 8 === 0) this.steerDir(Math.sin(this.lane.a), Math.cos(this.lane.a));
              return step.call(this);
            };
          thumbDown(d, skill, makeRng(g * 7919 + k * 401 + i));
          if (sim.result.kind === "run") sum[w]!.push(Math.min(70, sim.result.yards));
        }
    s.done(thumbDown(b.down, skill, rng));
  }
}
for (const [w, y] of Object.entries(sum)) console.log(w.padEnd(7), y.length, "runs", (y.reduce((a, b) => a + b, 0) / y.length).toFixed(2), "a run (" + (y.reduce((a, b) => a + Math.min(b, 20), 0) / y.length).toFixed(2) + " with none counted over 20); 20 or more", ((100 * y.filter((v) => v >= 20).length) / y.length).toFixed(1) + "%; none or lost", ((100 * y.filter((v) => v <= 0).length) / y.length).toFixed(0) + "%");
