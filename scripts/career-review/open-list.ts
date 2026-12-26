/** Eight different builds for every position, in plain words (docs/career/builder-open.md).   bun scripts/career-review/open-list.ts nba|nfl */
import type { BuilderTable, Ratings } from "@/lib/career/contract";
import { blankBuild } from "@/lib/career/math";
import { TABLES } from "@/lib/career/nba/engine/tables";
import { tables } from "@/lib/career/nfl/engine/tables";
import { openOverall, rolesOf, scratch, spendFor } from "@/lib/career/open";
import { openName } from "@/lib/career/open-names";
const list = Object.values(process.argv[2] === "nfl" ? tables() : TABLES) as BuilderTable[];
const gap = (a: Ratings, b: Ratings) => Object.keys(a).reduce((n, k) => n + Math.abs(a[k]! - b[k]!), 0);
for (const t of list) {
  const body = blankBuild(t).body, attrs = t.groups.flatMap((g) => g.attrs), legs = new Set(t.pies.body.flatMap((s) => s.attrs));
  const all = rolesOf(t).map((r) => spendFor(t, scratch(t, body), r)).map((b) => ({ b, o: openOverall(t, b.ceil), l: t.overall(b.ceil), n: openName(t, b).name })), best = Math.max(...all.map((x) => x.o));
  const near = all.filter((x) => x.o >= best - 2), kept = [near.sort((a, b) => b.o - a.o)[0]!];
  // The eight that are furthest from each other.
  while (kept.length < 8) kept.push([...near].filter((x) => !kept.some((y) => y.n === x.n)).sort((a, b) => Math.min(...kept.map((y) => gap(b.b.ceil, y.b.ceil))) - Math.min(...kept.map((y) => gap(a.b.ceil, y.b.ceil))))[0]!);
  console.log(`\n**${t.name}**\n\n| Build | Overall | Great at | Gives up | Under the league's formula |\n|---|---|---|---|---|`);
  for (const x of kept) {
    const say = (l: string[]) => l.map((k) => `${t.attrName[k]!.toLowerCase()} ${x.b.ceil[k]}`).join(", ");
    const s = attrs.filter((k) => !legs.has(k)).sort((a, b) => x.b.ceil[b]! - x.b.ceil[a]!);
    console.log(`| ${x.n} | ${x.o} | ${say(s.slice(0, 3))} | ${say(s.slice(-3).reverse())} | ${x.l} |`);
  }
}
