// A runner's takeover on single runs, from his own 30: the same downs with it as it was (now) and with its own rule (own), always lit. Small and paired, to find out why, not for a season.
// bun scripts/gameday/take-runs.ts <id> <games> <tries> <thumb> [ways: now own dumb]   (dumb: he uses it whether it makes sense or not)
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import { newSave } from "@/lib/rebuild/season";
import { backGame, knows } from "./takeover-down";
import { thumbDown } from "./thumbs";
/* eslint-disable @typescript-eslint/no-explicit-any */
const id = process.argv[2] ?? "hot.eyes", [G, K, skill] = [3, 4, 5].map((i, k) => Number(process.argv[i] ?? [24, 4, 0.95][k])) as [number, number, number], ways = process.argv.length > 6 ? process.argv.slice(6) : ["now", "own"];
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const sum: Record<string, number[]> = Object.fromEntries(ways.map((w) => [w, []])), used: Record<string, number[]> = { with: [], same: [] };
for (let g = 0; g < G; g++) {
  const s = backGame(save, id, g + 60, Number(process.env["RATED"] ?? 0)) as any, rng = makeRng(g + 9);
  for (let b = s.next(), k = 0; b && k < 7; b = s.next()) {
    const { play, look } = b.down.sim.o;
    if (play.kind === "run" && b.down.sim.runner?.id === s.me.id && ++k)
      for (let i = 0; i < K; i++) {
        let did = false;
        const got: Record<string, number> = {};
        for (const w of ways) {
          const was = s.hotLeft;
          s.hotLeft = 3;
          const d = s.make({ ...b.q, yl: 30, togo: 10 }, s.mine.inn, s.them, play, look, g * 1000 + k * 40 + i), sim = d.sim as any;
          s.hotLeft = was;
          if (w === "now") sim.o.take = undefined;
          const said = sim.takeSaid;
          sim.takeSaid = function (this: any, x: string) { if (this === sim && w === "own") did = true; return said.call(this, x); };
          knows(sim, s.me.id, skill, makeRng(g * 31 + k * 7 + i), id, w === "dumb");
          thumbDown(d, skill, makeRng(g * 7919 + k * 401 + i));
          if (sim.result.kind === "run") sum[w]!.push((got[w] = sim.result.yards));
        }
        if (did && got["now"] !== undefined && got["own"] !== undefined) used["with"]!.push(got["own"]), used["same"]!.push(got["now"]);
      }
    s.done(thumbDown(b.down, skill, rng));
  }
}
const avg = (y: number[], most = 20) => (y.reduce((a, b) => a + Math.min(b, most), 0) / Math.max(1, y.length)).toFixed(2);
console.log(id, "thumb", skill, Object.entries(sum).map(([w, y]) => `${w} ${avg(y)}, all of it ${avg(y, 99)}, to the end ${((100 * y.filter((v) => v >= 70).length) / y.length).toFixed(1)}% (${y.length})`).join(" | "), `| only the runs where he did it (${used["with"]!.length}): ${avg(used["same"]!)} -> ${avg(used["with"]!)}  (first number: none counted over 20 yards)`);
