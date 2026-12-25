/** Is "Best" true now? Against the review's own point-by-point climb.   bun scripts/career-review/true.ts [builds a position] [positions] */
import type { BuilderTable } from "../../src/lib/career/contract";
import { bestOverall, blankBuild, left, spendBest } from "../../src/lib/career/math";
import { pieOf } from "../../src/lib/career/pie";
import { TABLES } from "../../src/lib/career/nba/engine/tables";
import { tables } from "../../src/lib/career/nfl/engine/tables";
import { makeRng } from "../../src/lib/games/rng";
import { climb } from "./builds";
const [n = "8", only] = process.argv.slice(2);
for (const t of [...Object.values(TABLES), ...Object.values(tables())] as BuilderTable[]) {
  if (only && !only.split(",").includes(t.pos)) continue;
  const rng = makeRng(9), pick = <T>(l: T[]) => l[Math.floor(rng.next() * l.length)]!;
  const gaps: number[] = []; let [top, ms, over] = [0, 0, 0];
  for (let i = 0; i < Number(n); i++) {
    const ht = t.height[0] + Math.floor(rng.next() * (t.height[1] - t.height[0] + 1)), [wl, wh] = t.weight(ht), [al, ah] = t.arm(ht);
    const b = blankBuild(t, { ht, wt: Math.round(wl + (wh - wl) * rng.next()), arm: Math.round(al + (ah - al) * rng.next()), hand: "right" }, pieOf(t, pick(t.pies.sets.skill), pick(t.pies.sets.body)));
    const t0 = performance.now(), best = bestOverall(t, b);
    ms += performance.now() - t0;
    if (left(t, spendBest(t, b)) < -0.01) over++;
    top = Math.max(top, best);
    gaps.push(t.overall(climb(t, b).ceil) - best);
  }
  console.log(`${t.pos}: top ${top}, somebody patient beats it by ${gaps.join(" ")}, overspent ${over}, ${(ms / Number(n)).toFixed(0)} ms each`);
}
