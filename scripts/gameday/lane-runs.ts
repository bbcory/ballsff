// Yards a run for a back who doesn't look at the light, one who follows the honest guess, and one who follows it as it was: the runs of career games, from his own 30, the same downs each time.
// YL=85: from there (yards from his own goal line).   bun scripts/gameday/lane-runs.ts <games> <tries> <thumb> [ways: none honest was]
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import { LANE, STEADY } from "@/lib/rebuild/play/sight";
import { newSave } from "@/lib/rebuild/season";
import { backGame } from "./takeover-down";
import { thumbDown } from "./thumbs";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [G, K, skill] = [2, 3, 4].map((i, k) => Number(process.argv[i] ?? [3, 4, 0.95][k])) as [number, number, number], ways = process.argv.length > 5 ? process.argv.slice(5) : ["none", "honest", "was"];
import { MINDED } from "@/lib/career/nfl/engine/me";
if (process.env["MINDED"] === "0") MINDED.honest = false;
if (process.env["HOLD"]) STEADY.secs = Number(process.env["HOLD"]);
let swings = 0, lit = 0;
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const sum: Record<string, number[]> = Object.fromEntries(ways.map((w) => [w, []]));
for (let g = 0; g < G; g++) {
  const s = backGame(save, "main.eyes", g, Number(process.env["RATED"] ?? 0)) as any, rng = makeRng(g + 9);
  if (!g) console.log(`card ${s.me.ovr}, minded as ${Math.round((s.me.worth ?? s.me.ovr) * 10) / 10}`);
  for (let b = s.next(), k = 0; b && k < 7; b = s.next()) {
    const { play, look } = b.down.sim.o;
    if (play.kind === "run" && b.down.sim.runner?.id === s.me.id && ++k)
      for (let i = 0; i < K; i++)
        for (const w of ways) {
          LANE.honest = w !== "was";
          const d = s.make({ ...b.q, yl: Number(process.env["YL"] ?? 30), togo: Math.min(10, 100 - Number(process.env["YL"] ?? 30)) }, s.mine.inn, s.them, play, look, g * 1000 + k * 40 + i), sim = d.sim as any, step = sim.step, follows = makeRng(g * 31 + k * 7 + i).next() < 0.3 + skill * 0.6;
          if (w !== "none" && follows)
            sim.step = function (this: any) {
              if (this === sim && this.lane && this.phase === "run" && this.ball.held === s.me.id && this.tick % 8 === 0) this.steerDir(Math.sin(this.lane.a), Math.cos(this.lane.a));
              return step.call(this);
            };
          const see = sim.seeLane;
          let had: number | null = null;
          if (w === "honest") sim.seeLane = function (this: any, c: any, dt: number) { see.call(this, c, dt); if (this === sim && sim.lane) (lit += dt), had !== null && sim.lane.a !== had && swings++, (had = sim.lane.a); };
          thumbDown(d, skill, makeRng(g * 7919 + k * 401 + i));
          if (sim.result.kind === "run") sum[w]!.push(sim.result.yards);
        }
    s.done(thumbDown(b.down, skill, rng));
  }
}
const yl = Number(process.env["YL"] ?? 30), pct = (y: number[], f: (v: number) => boolean) => ((100 * y.filter(f).length) / y.length).toFixed(1) + "%";
for (const [w, y] of Object.entries(sum)) console.log(`from the ${yl > 50 ? 100 - yl : "own " + yl}`.padEnd(14), w.padEnd(7), y.length, "runs", (y.reduce((a, b) => a + Math.min(b, 70), 0) / y.length).toFixed(2), `a run (${(y.reduce((a, b) => a + Math.min(b, 20), 0) / y.length).toFixed(2)} with none counted over 20); touchdowns ${pct(y, (v) => yl + v >= 100)}; 20 or more ${pct(y, (v) => v >= 20)}; none or lost ${pct(y, (v) => v <= 0)}`);
if (lit) console.log(`the light swung ${swings} times in ${lit.toFixed(0)} s: ${(swings / lit).toFixed(2)} a second`);
