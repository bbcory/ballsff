/** The quarterback leaves the pocket: how open do his receivers get, how long has he got, and how far does he run? bun scripts/gameday/rollout.ts */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { autoDepth, lineupFrom } from "../../src/lib/rebuild/depth";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
import { DEF_LOOKS, PASS_PLAYS } from "../../src/lib/rebuild/play/design";
import { PlaySim } from "../../src/lib/rebuild/play/sim";
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
for (const how of ["stays in the pocket", "rolls out", "rolls out and runs"]) {
  const open: Record<string, [number, number, number]> = {}; let [n, sack, run, big, wide] = [0, 0, 0, 0, 0]; const ts: number[] = [];
  let seed = 1;
  for (let o = 0; o < 32; o += 3) for (const play of PASS_PLAYS.filter((p) => !p.form)) for (const look of DEF_LOOKS) {
    const s = new PlaySim({ off: L(o), def: L((o + 7) % 32), play, look, los: 30, rng: makeRng(seed++) }) as any; s.snap(); n++; const side = seed % 2 ? 1 : -1;
    for (let i = 0; i < 60 * 9 && !s.result; i++) {
      if (s.phase === "live" && how !== "stays in the pocket") s.moveQb(side, how === "rolls out" ? (s.t < 1 ? -0.1 : 0) : s.t < 1.1 ? -0.1 : 0.8);
      if (s.phase === "run") { const c = s.qb; const near = Math.min(9, ...s.ents.filter((e: any) => e.side === "d" && e.stun <= 0 && e.y > c.y - 1).map((e: any) => Math.hypot(e.x - c.x, e.y - c.y))); s.steerDir(near < 5 ? (c.x > 26 ? 0.5 : -0.5) * -1 : side * 0.25, 1); }
      s.step();
      for (const at of [1.6, 2.2, 2.8]) if (Math.abs(s.t - at) < 0.009 && s.phase === "live") { const o2 = (open[at] ??= [0, 0, 0]); const r = s.targets.map((x: any) => s.rings[x.id]); o2[0] += r.filter((x: number) => x === 2).length; o2[1] += r.some((x: number) => x === 2) ? 1 : 0; o2[2]++; }
      if (how !== "rolls out and runs" && s.t > 5) break;
    }
    if (s.result?.kind === "sack") { sack++; ts.push(s.t); }
    if (s.result?.kind === "run") { run += s.result.yards; wide++; big += +(s.result.yards >= 15); }
  }
  console.log(how.padEnd(20), Object.entries(open).map(([t, [a, b, c]]) => `${t}s: ${(a / c).toFixed(2)} open, somebody ${Math.round((b / c) * 100)}% (${c})`).join(" | "), `sacked ${Math.round((sack / n) * 100)}%`, wide ? `ran ${wide} for ${(run / wide).toFixed(1)} each, 15+ ${Math.round((big / wide) * 100)}%` : "");
}
