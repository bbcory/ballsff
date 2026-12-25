/** Football's weak areas: how soft they can be before somebody is great at too much.   bun scripts/career-review/soft.ts "aim,most,share;…" */
import type { BuilderTable } from "../../src/lib/career/contract";
import { attrsOf, blankBuild, fill, spendBest } from "../../src/lib/career/math";
import { evenPie, pieOf } from "../../src/lib/career/pie";
import { tables } from "../../src/lib/career/nfl/engine/tables";
for (const set of (process.argv[2] ?? "91,0.48,0.84").split(";")) {
  const [aim, most, share] = set.split(",").map(Number) as [number, number, number];
  const out: string[] = [];
  for (const [pos, t0] of Object.entries(tables()) as [string, BuilderTable][]) {
    const starters = t0.starters;
    const t = { ...t0, pos: `${pos}${set}`, starters, pies: { ...t0.pies, soft: { least: 0.3, most, aim }, share } } as unknown as BuilderTable;
    let [bad, top, auto, mid] = [0, 0, 0, 0];
    for (const c of t.pies.sets.skill) {
      const b0 = blankBuild(t, starters[5]!.build.body, pieOf(t, c, t.pies.sets.body.at(-1)!));
      const b = fill(t, b0), groups = t.pies.skill.map((s) => s.attrs.reduce((n, k) => n + b.ceil[k]!, 0) / s.attrs.length).sort((x, y) => y - x);
      if (groups.filter((g) => g >= 90).length > (groups.length === 5 ? 3 : 2) || (groups[0]! >= 95 && groups.at(-1)! >= 84)) bad++;
      auto = Math.max(auto, t.overall(b.ceil));
      const o = t.overall(spendBest(t, { ...b0, body: { ...b0.body, ht: b0.body.ht } }).ceil);
      top = Math.max(top, o); mid += o / t.pies.sets.skill.length;
    }
    void attrsOf; void evenPie;
    out.push(`${pos} ${bad ? `BAD ${bad} ` : ""}auto ${auto} top ${top} mid ${mid.toFixed(0)}`);
  }
  console.log(`${set}: ${out.join(" | ")}`);
}
