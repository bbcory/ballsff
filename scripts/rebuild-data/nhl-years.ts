/**
 * Rebuild NHL — the multi-year balance run. Plays a league on autopilot for several seasons and prints,
 * for each one: league numbers against the real NHL, the top scorers, rating counts, payroll against the
 * cap, roster sizes, contracts and how hot the market is. Use it to see drift before changing anything in
 * progress.ts, market.ts, offseason.ts or draft.ts.
 *
 *   bun scripts/rebuild-data/nhl-years.ts [seasons=8] [seed=4242]
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { advanceDay, createFranchise } from "../../src/lib/rebuild/nhl/flow";
import { dailyBooks } from "../../src/lib/rebuild/nhl/office";
import { autoOffseason } from "../../src/lib/rebuild/nhl/offseason";
import { compare, measure } from "../../src/lib/rebuild/nhl/realism";
import { floorFor } from "../../src/lib/rebuild/nhl/rules";
import { standings } from "../../src/lib/rebuild/nhl/season";
import { pts } from "../../src/lib/rebuild/nhl/types";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public/rebuild-data/nhl.v1.json"), "utf8"));
const N = Number(process.argv[2] ?? 8);
const seed = Number(process.argv[3] ?? 4242);
const save = createFranchise(pack, { slot: 300, team: 5, seed });

const census = () => {
  const nhl = save.players.filter((p) => p.st === "nhl" || p.st === "ir" || p.st === "ltir");
  const c = (n: number) => nhl.filter((p) => p.ovr >= n).length;
  const young = nhl.filter((p) => p.age <= 22).length;
  const old = nhl.filter((p) => p.age >= 32).length;
  return `on NHL rosters ${nhl.length} | 90+ ${c(90)}  85+ ${c(85)}  80+ ${c(80)}  75+ ${c(75)} | average age ${(nhl.reduce((s, p) => s + p.age, 0) / nhl.length).toFixed(1)} (22 and under ${young}, 32 and over ${old}) | players in the save ${save.players.length}`;
};
const books = () => {
  const rows = save.teams.map((_, t) => {
    const b = dailyBooks(save, t);
    return { total: b.roster + b.buried + b.dead, nhl: b.nhl, k: b.contracts };
  });
  const used = rows.reduce((s, r) => s + r.total, 0) / 32 / save.cap;
  return `cap ${save.cap} | payroll ${Math.min(...rows.map((r) => r.total))} to ${Math.max(...rows.map((r) => r.total))} (league ${(used * 100).toFixed(1)}% of cap) | over the cap ${rows.filter((r) => r.total > save.cap).length}, under the floor ${rows.filter((r) => r.total < floorFor(save.season)).length} | roster ${Math.min(...rows.map((r) => r.nhl))}-${Math.max(...rows.map((r) => r.nhl))} | contracts ${Math.min(...rows.map((r) => r.k))}-${Math.max(...rows.map((r) => r.k))} | market heat ${save.market?.heat ?? 1}`;
};

console.log("start:", census());
console.log("      ", books());
const totals: Record<string, number> = {};
let full = 0;
for (let y = 0; y < N; y++) {
  const t0 = Date.now();
  let guard = 0;
  let trades = 0;
  let over = 0;
  let spread = "";
  while (save.phase !== "offseason" && guard++ < 400)
    trades += advanceDay(save, {
      upkeepMine: () => true,
      regularSeasonOver: (s) => {
        over = s.paid.filter((x, t) => x - (s.lt?.[t] ?? 0) > s.cap * 1.002).length;
        const p = standings(s).map((r) => r.pts).sort((a, b) => a - b);
        spread = `${p[0]} to ${p[31]}`;
      },
    }).trades.length;
  const ended = save.off?.ended ?? save.season;
  const m = measure(save);
  const rows = compare(m, pack.targets);
  const top = Object.entries(save.stats).map(([id, s]) => ({ p: save.players.find((q) => q.id === id), s })).filter((x) => x.p && x.p.p !== "G").sort((a, b) => pts(b.s) - pts(a.s)).slice(0, 3);
  const champ = save.history[save.history.length - 1]?.champ ?? -1;
  console.log(`\n${ended}${y === 0 ? " (first 39 games are the real results)" : ""}: champion ${save.teams[champ]?.ab}, ${trades} computer trades, standings ${spread}, teams over the cap for the season ${over}`);
  console.log("   scorers:", top.map((x) => `${x.p?.n} (${x.p?.age}, ${x.p?.ovr}) ${x.s.g}-${x.s.a}-${pts(x.s)}`).join("; "));
  if (y > 0) {
    full++;
    for (const r of rows) totals[r.key] = (totals[r.key] ?? 0) + r.sim;
    const miss = rows.filter((r) => !r.ok).map((r) => `${r.label} ${r.sim.toFixed(r.digits)} (real ${r.real.toFixed(r.digits)})`);
    console.log(miss.length ? `   outside the band: ${miss.join(" | ")}` : "   every league number inside its band");
  }
  autoOffseason(save);
  console.log("  ", census());
  console.log("  ", books(), `| ${Date.now() - t0} ms`);
}
if (full) {
  console.log(`\nAverage of the ${full} fully simulated seasons against the real league:`);
  const avg = Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, v / full])) as ReturnType<typeof measure>;
  for (const r of compare(avg, pack.targets)) console.log(`${r.ok ? "ok  " : "MISS"} ${r.label.padEnd(36)} real ${r.real.toFixed(r.digits)}  sim ${r.sim.toFixed(r.digits)}`);
}
