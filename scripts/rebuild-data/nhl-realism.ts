/**
 * Rebuild NHL — the realism check from the command line (the same one the tests run, over more seasons).
 * Simulates whole seasons from opening night with the real starting rosters and compares league numbers
 * with the real ones measured into the pack.
 *
 *   bun scripts/rebuild-data/nhl-realism.ts [seasons=4] ['{"shot":0.135}']
 *
 * The optional JSON overrides engine TUNE values for a trial run (nothing is saved).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TUNE } from "../../src/lib/rebuild/nhl/engine";
import { compare, measure, resetSeason, simRegularSeason } from "../../src/lib/rebuild/nhl/realism";
import { newSave } from "../../src/lib/rebuild/nhl/season";
import { pts } from "../../src/lib/rebuild/nhl/types";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public/rebuild-data/nhl.v1.json"), "utf8"));
const N = Number(process.argv[2] ?? 4);
if (process.argv[3]) Object.assign(TUNE, JSON.parse(process.argv[3]));
const sums: Record<string, number> = {};
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  const save = newSave(pack, { slot: 300, team: 0, seed: 1000 + i * 77 });
  resetSeason(save);
  simRegularSeason(save);
  const m = measure(save) as Record<string, number>;
  for (const k of Object.keys(m)) sums[k] = (sums[k] ?? 0) + (m[k] as number) / N;
  if (i === 0) {
    const lines = Object.entries(save.stats).map(([id, s]) => ({ p: save.players.find((q) => q.id === id), s }));
    const top = lines.filter((x) => x.p && x.p.p !== "G").sort((a, b) => pts(b.s) - pts(a.s)).slice(0, 10);
    console.log(top.map((x) => `${x.p?.n} ${x.s.gp}gp ${x.s.g}-${x.s.a}-${pts(x.s)} toi ${((x.s.toi ?? 0) / (x.s.gp ?? 1) / 60).toFixed(1)}`).join("\n"));
    const gs = lines.filter((x) => x.p && x.p.p === "G" && (x.s.gs ?? 0) > 25).sort((a, b) => (b.s.w ?? 0) - (a.s.w ?? 0)).slice(0, 6);
    console.log(gs.map((x) => `${x.p?.n} ${x.s.gs}gs ${x.s.w ?? 0}-${x.s.l ?? 0}-${x.s.otl ?? 0} sv ${(1 - (x.s.ga ?? 0) / (x.s.sa ?? 1)).toFixed(3)} so ${x.s.so ?? 0}`).join("\n"));
  }
}
console.log(`${N} seasons in ${Date.now() - t0} ms`);
for (const r of compare(sums as ReturnType<typeof measure>, pack.targets)) console.log(`${r.ok ? "ok  " : "MISS"} ${r.label.padEnd(36)} real ${r.real.toFixed(r.digits)}  sim ${r.sim.toFixed(r.digits)}`);
