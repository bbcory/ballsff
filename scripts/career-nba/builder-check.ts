/**
 * Career, both sports: what the pies give, to tune by. For every position: the ready-made builds, then the best, even,
 * middle and worst overall over the position's set of skill pies (points spent by `fill`).
 * Run: bun scripts/career-nba/builder-check.ts
 */
import type { Build, BuilderTable } from "../../src/lib/career/contract";
import { left, poolOf } from "../../src/lib/career/math";
import { TABLES } from "../../src/lib/career/nba/engine/tables";
import { tables } from "../../src/lib/career/nfl/engine/tables";

for (const t of [...Object.values(TABLES), ...Object.values(tables())] as BuilderTable[]) {
  console.log(`\n== ${t.pos}`);
  for (const s of t.starters) {
    const c = s.build.ceil;
    const shape = [...t.pies.skill, ...t.pies.body].map((g) => `${g.k} ${Math.round(g.attrs.reduce((n, k) => n + c[k]!, 0) / g.attrs.length)}`).join("  ");
    console.log(`  ${s.name.padEnd(30)} ceilings ${t.overall(c)}  at 17 ${t.overall(t.start(s.build, 17))}  points ${poolOf(t, s.build)} (${Math.round(left(t, s.build))} left)  ${shape}`);
  }
  const base = t.starters[5]!.build;
  const rows = t.pies.sets.skill
    .map((c) => ({ c, o: t.overall(t.fill({ ...base, pie: { ...base.pie!, skill: Object.fromEntries(t.pies.skill.map((s, i) => [s.k, c[i]!])) } } as Build).ceil) }))
    .sort((a, b) => b.o - a.o);
  const even = rows.find((r) => Math.max(...r.c) === Math.min(...r.c))!;
  console.log(`  sets: ${rows.map((r) => `${r.o} ${t.archetype({ ...base, pie: { ...base.pie!, body: { ...base.pie!.body, spd: 25 }, skill: Object.fromEntries(t.pies.skill.map((s, i) => [s.k, r.c[i]!])) } }).name}`).join(", ")}  even ${even.o}  middle ${rows[rows.length >> 1]!.o}  worst ${rows.at(-1)!.o}`);
}
