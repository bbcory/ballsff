/** The best build at each position over many bodies.   bun scripts/career-review/tops.ts [builds a position] */
import type { BuilderTable } from "../../src/lib/career/contract";
import { bestOverall } from "../../src/lib/career/math";
import { pieOf } from "../../src/lib/career/pie";
import { TABLES } from "../../src/lib/career/nba/engine/tables";
import { tables } from "../../src/lib/career/nfl/engine/tables";
import { makeRng } from "../../src/lib/games/rng";
for (const t of [...Object.values(TABLES), ...Object.values(tables())] as BuilderTable[]) {
  const rng = makeRng(31), pick = <T>(l: T[]) => l[Math.floor(rng.next() * l.length)]!, all: number[] = [];
  for (let i = 0; i < Number(process.argv[2] ?? 100); i++) {
    const ht = t.height[0] + Math.floor(rng.next() * (t.height[1] - t.height[0] + 1)), [wl, wh] = t.weight(ht), [al, ah] = t.arm(ht);
    all.push(bestOverall(t, { body: { ht, wt: Math.round(wl + (wh - wl) * rng.next()), arm: Math.round(al + (ah - al) * rng.next()), hand: "right" }, pie: pieOf(t, pick(t.pies.sets.skill), pick(t.pies.sets.body)) }));
  }
  all.sort((a, b) => a - b);
  console.log(`${t.pos}: lowest ${all[0]}, middle ${all[all.length >> 1]}, top ${all.at(-1)}`);
}
