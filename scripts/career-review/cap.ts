/**
 * Career builder review: what it takes for the best build at every position to be a 95. The strongest builds found, with more points to spend,
 * and with the ties no longer free.   bun scripts/career-review/cap.ts [positions]
 */
import type { BuilderTable } from "../../src/lib/career/contract";
import { bestOverall, blankBuild } from "../../src/lib/career/math";
import { pieOf } from "../../src/lib/career/pie";
import { TABLES } from "../../src/lib/career/nba/engine/tables";
import { tables } from "../../src/lib/career/nfl/engine/tables";
import { makeRng } from "../../src/lib/games/rng";
import { climb } from "./builds";
const only = process.argv[2]?.split(",");
for (const t of [...Object.values(TABLES), ...Object.values(tables())] as BuilderTable[]) {
  if (only && !only.includes(t.pos)) continue;
  const rng = makeRng(5), pick = <T>(l: T[]) => l[Math.floor(rng.next() * l.length)]!;
  const rows = Array.from({ length: 700 }, () => {
    const ht = t.height[0] + Math.floor(rng.next() * (t.height[1] - t.height[0] + 1)), [wl, wh] = t.weight(ht), [al, ah] = t.arm(ht);
    const b = blankBuild(t, { ht, wt: Math.round(wl + (wh - wl) * rng.next()), arm: Math.round(al + (ah - al) * rng.next()), hand: "right" }, pieOf(t, pick(t.pies.sets.skill), pick(t.pies.sets.body)));
    return { b, o: bestOverall(t, b) };
  }).sort((a, b) => b.o - a.o);
  const top = rows.slice(0, 6), mid = rows.slice(347, 353), share = t.pies.share ?? 0.76;
  const say = (label: string, x: BuilderTable) => `${label} ${Math.max(...top.map((r) => x.overall(climb(x, r.b).ceil)))}/${Math.round(mid.reduce((n, r) => n + x.overall(climb(x, r.b).ceil), 0) / mid.length)}`;
  const more = (k: number): BuilderTable => ({ ...t, get starters() { return t.starters; }, pies: { ...t.pies, share: share * k } });
  const soft = (aim: number, most: number): BuilderTable => ({ ...t, pos: `${t.pos} ${aim} ${most}` as never, get starters() { return t.starters; }, pies: { ...t.pies, soft: t.pies.soft ? { ...t.pies.soft, aim, most } : { least: 0, aim, most } } as never });
  console.log(`${t.pos} (share ${share}, soft ${JSON.stringify(t.pies.soft)}): best/middle spent point by point: ${[say("today", t), say("points x0.8", more(0.8)), say("x0.9", more(0.9)), say("x1.1", more(1.1)), say("weak slices softer (aim 93)", soft(93, 0.6)), say("(aim 95)", soft(95, 0.75))].join(", ")}`);
}
