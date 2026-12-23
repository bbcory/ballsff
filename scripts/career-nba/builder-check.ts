/**
 * Career · Basketball: prints what the builder tables give, to tune the pool and the body numbers by.
 * Run: bun scripts/career-nba/builder-check.ts
 */
import { CAREER_POSITIONS, HOOPS_ATTRS, type Build, type HoopsPos } from "../../src/lib/career/contract";
import { allocate, HEIGHT, spentOf, TABLES } from "../../src/lib/career/nba/engine/tables";

/** The highest overall a body can buy. */
const best = (pos: HoopsPos, ht: number, wt: number, arm: number): Build => allocate(pos, { note: "", ht, wt, arm, core: {} });

for (const pos of CAREER_POSITIONS.nba) {
  const t = TABLES[pos];
  const [lo, hi] = HEIGHT[pos];
  const mid = Math.round((lo + hi) / 2);
  console.log(`\n== ${pos}  heights ${lo}-${hi}`);
  for (const ht of [lo, mid, hi]) {
    const b = best(pos, ht, 0, 4);
    console.log(`  best at ${ht}": ceiling overall ${t.overall(b.ceil)}  (${t.archetype(b).name})`);
  }
  for (const s of t.starters) {
    const hs = t.start(s.build, 18);
    const row = HOOPS_ATTRS.map((k) => `${k}${s.build.ceil[k]}`).join(" ");
    console.log(`  ${s.name.padEnd(26)} ${s.build.body.ht}" ${s.build.body.wt}lb arm+${s.build.body.arm - s.build.body.ht}  ceil ${t.overall(s.build.ceil)}  hs18 ${t.overall(hs)}  age22 ${t.overall(t.start(s.build, 22))}  spent ${spentOf(s.build)}  like: ${t.like(s.build).join(", ")}`);
    console.log(`      ${row}`);
  }
}
