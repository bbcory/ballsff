/**
 * Career builder review: does the screen promise what the game can give? How far each takeover can really grow against the rarity the
 * pie screen names, and takeovers that are made of the same things. Changes nothing.   bun scripts/career-review/promises.ts
 */
import { RARITIES, type BuilderTable } from "../../src/lib/career/contract";
import { blankBuild, maxOf, raiseMax } from "../../src/lib/career/math";
import { choicesOf, pieOf, ranked, tierNow, topTier } from "../../src/lib/career/pie";
import { TABLES } from "../../src/lib/career/nba/engine/tables";
import { tables } from "../../src/lib/career/nfl/engine/tables";

for (const t of [...Object.values(TABLES), ...Object.values(tables())] as BuilderTable[]) {
  const mid = t.starters.at(-1)!.build.body, evenBody = t.pies.sets.body.at(-1)!;
  let [n, all, spent, feats] = [0, 0, 0, 0];
  const worst: string[] = [];
  const levels: Record<string, number> = {};
  for (const c of t.pies.sets.skill) {
    const pie = pieOf(t, c, evenBody), b = t.fill(blankBuild(t, mid, pie));
    for (const h of choicesOf(t, pie).main) {
      const top = topTier(h);
      const at = (f: (k: string) => number) => tierNow(h, Object.fromEntries(h.slice.attrs.map((k) => [k, f(k)])));
      const [m, f, r] = [at((k) => maxOf(t, b.body, k, pie)), at((k) => b.ceil[k]!), at((k) => raiseMax(t, { body: b.body, pie }, k))];
      n++;
      if (m >= top) all++;
      if (f >= top) spent++;
      if (r >= top) feats++;
      levels[RARITIES[top - 1]!] = (levels[RARITIES[top - 1]!] ?? 0) + 1;
      if (r < top) worst.push(`${ranked(t, pie, "skill").slice(0, 2).map((x) => `${x.slice.k} ${x.pct}`).join("/")} ${h.ability.name}: says ${RARITIES[top - 1]}, gets ${RARITIES[f - 1]} spent for him, ${RARITIES[r - 1]} at the very most`);
    }
  }
  const pct = (x: number) => `${((100 * x) / n).toFixed(0)}%`;
  console.log(`\n${t.pos}: ${n} pie and takeover choices at a middle size. Promised rarity reached: points spent for him ${pct(spent)}, everything in that slice maxed ${pct(all)}, with every feat ${pct(feats)} | promised tops: ${Object.entries(levels).map(([k, v]) => `${k} ${v}`).join(", ")}`);
  if (worst.length) console.log(`  never: ${worst.slice(0, 4).join("; ")}${worst.length > 4 ? `; and ${worst.length - 4} more` : ""}`);
  // The same effects under two names.
  const same = new Map<string, string[]>();
  const grows: string[] = [];
  for (const s of [...t.pies.skill, ...t.pies.body]) for (const [kind, a] of [["takeover", s.main], ["always on", s.second], ["takeover", s.alt?.main], ["always on", s.alt?.second], ["takeover, specialists", s.alt?.pure]] as const) {
    if (!a) continue;
    const [e1, e5] = [t.effects(a.id, 1), t.effects(a.id, 5)];
    const key = e1.map((x) => x.label).sort().join(" + ");
    same.set(key, [...(same.get(key) ?? []), `${a.name} (${t.pies.body.includes(s) ? "body edge" : kind})`]);
    if (kind !== "always on" && !t.pies.body.includes(s) && e1.every((x, i) => x.v === e5[i]!.v)) grows.push(a.name);
  }
  for (const [k, l] of same) if (l.length > 1) console.log(`  same effects: ${l.join(" = ")}: ${k}`);
  if (grows.length) console.log(`  takeovers whose strength never grows (only how long they last): ${grows.join(", ")}`);
}
