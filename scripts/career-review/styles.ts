/** Every team's way when a person plays it by hand (rebuild/play/style.ts): what it calls, and what it brings on the field with it and without. bun scripts/career-review/styles.ts [downs 320] */
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import { lineupFrom } from "@/lib/rebuild/depth";
import { pickOffPlay } from "@/lib/rebuild/play/ai";
import { runsForms } from "@/lib/rebuild/play/men";
import { botStep, cpuCarry, PlaySim } from "@/lib/rebuild/play/sim";
import { defStyle, offStyle, schemeOf } from "@/lib/rebuild/play/style";
import { depthOf, newSave, rosterOf } from "@/lib/rebuild/season";
const N = Number(process.argv[2] ?? 320), save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3), L = save.teams.map((_, t) => lineupFrom(depthOf(save, t), rosterOf(save, t)));
const DOWNS: [number, number][] = [[1, 10], [2, 7], [1, 10], [3, 6], [2, 3], [1, 10], [2, 9], [3, 2]], mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length, sd = (a: number[]) => Math.sqrt(mean(a.map((x) => (x - mean(a)) ** 2)));
const rows = save.teams.map((T, t) => {
  const s = save.staff[t]!, st = offStyle(L[t]!, s.off, s.book.off), df = defStyle(L[t]!, s.def, s.book.def), forms = runsForms(s.off), c = { run: 0, deep: 0, quick: 0, qb: 0 };
  for (let i = 0; i < 6000; i++) { const [d, g] = DOWNS[i % 8]!, p = pickOffPlay(d, g, 40, makeRng(i), forms, st); if (p.kind === "run") c.run++; if (p.cat === "deep") c.deep++; if (p.cat === "short" || p.cat === "screen") c.quick++; if (p.run?.carrier === "QB") c.qb++; }
  const y = [0, 0], runs = [0, 0];
  for (let i = 0; i < N; i++) for (const on of [0, 1] as const) {
    const [d, g] = DOWNS[i % 8]!, play = pickOffPlay(d, g, 40, makeRng(i * 7 + t), forms, on ? st : undefined), m = new PlaySim({ off: L[t]!, def: L[(t + 1 + (i % 31)) % 32]!, play, look: (["man", "zone", "zone", "man", "deep", "blitz"] as const)[i % 6]!, los: 40, rng: makeRng(i * 3 + 1), arcade: { o: 0, d: 0 } });
    m.snap(); for (let k = 0; k < 900 && !m.result; k++) (m.phase === "run" && play.kind !== "run" ? cpuCarry(m) : botStep(m)), m.step();
    y[on]! += m.result?.yards ?? 0; if (play.kind === "run") runs[on]!++;
  }
  return { ab: T.ab, off: s.off, fits: schemeOf(L[t]!, "off"), run: c.run / 60, deep: c.deep / 60, quick: c.quick / 60, qb: c.qb / 60, was: y[0]! / N, now: y[1]! / N, def: s.def, df };
});
for (const r of rows) console.log(`${r.ab.padEnd(4)}${r.off.padEnd(9)}(fits ${r.fits.padEnd(8)}) run ${r.run.toFixed(0)}% deep ${r.deep.toFixed(0)}% quick ${r.quick.toFixed(0)}% qb runs ${r.qb.toFixed(1)}% | yards a down ${r.was.toFixed(2)} -> ${r.now.toFixed(2)} | ${r.def.padEnd(9)} man ${r.df.man.toFixed(2)} zone ${r.df.zone.toFixed(2)} deep ${r.df.deep.toFixed(2)} blitz ${r.df.blitz.toFixed(2)}`);
for (const k of ["run", "deep", "quick", "qb", "was", "now"] as const) { const a = rows.map((r) => r[k]); console.log(k, "average", mean(a).toFixed(2), "least", Math.min(...a).toFixed(1), "most", Math.max(...a).toFixed(1), "spread", sd(a).toFixed(2)); }
const df = rows.map((r) => r.now - r.was); console.log("a team's change in yards a down: average", mean(df).toFixed(2), "least", Math.min(...df).toFixed(2), "most", Math.max(...df).toFixed(2));
process.exit(0);
