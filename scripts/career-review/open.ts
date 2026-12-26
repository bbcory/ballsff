/**
 * Does the open builder really give different players? For every position: the best build of every role, how close they are, how different,
 * and which rating everybody maxes or skips.   bun scripts/career-review/open.ts [nba|nfl|POS] ; SHOW=1 prints the builds.
 * O='{"pool":2900}' tries other numbers.
 */
import type { BuilderTable, Ratings } from "@/lib/career/contract";
import { TABLES } from "@/lib/career/nba/engine/tables";
import { tables } from "@/lib/career/nfl/engine/tables";
import { openName } from "@/lib/career/open-names";
import { openLeft, openMax, openOverall, rolesOf, scratch, spendFor } from "@/lib/career/open";
import { blankBuild } from "@/lib/career/math";
import { makeRng } from "@/lib/games/rng";
const [want = "all"] = process.argv.slice(2);
const list = [...(want === "nfl" ? [] : Object.values(TABLES)), ...(want === "nba" ? [] : Object.values(tables()))].filter((t) => ["all", "nba", "nfl"].includes(want) || t.pos === want) as BuilderTable[];
/** Clearly different: at least five ratings ten or more apart. */
export const apart = (a: Ratings, b: Ratings) => Object.keys(a).filter((k) => Math.abs(a[k]! - b[k]!) >= 10).length;
for (const t of list) {
  Object.assign(t.open, JSON.parse(process.env["O"] ?? "{}"));
  const body = blankBuild(t).body, attrs = t.groups.flatMap((g) => g.attrs);
  // Every role as it is best spent, and three times more by somebody who likes some ratings more than others (up to 40% either way).
  const N = Number(process.env["N"] ?? 3), rng = makeRng(7), leans = [...rolesOf(t), ...Array.from({ length: N }).flatMap(() => rolesOf(t).map((r) => ({ ...r, weight: Object.fromEntries(Object.entries(r.weight).map(([k, v]) => [k, v * (0.6 + 0.8 * rng.next())])) })))];
  const all = leans.map((role) => { const b = spendFor(t, scratch(t, body), role); return { role, b, o: openOverall(t, b.ceil), left: openLeft(t, b) }; });
  const best = Math.max(...all.map((x) => x.o)), near = all.filter((x) => x.o >= best - 2);
  const kept: typeof near = [];
  for (const x of near.sort((a, b) => b.o - a.o)) if (kept.every((y) => apart(x.b.ceil, y.b.ceil) >= 5)) kept.push(x);
  const share = (f: (r: number, k: string) => boolean) => attrs.map((k) => [k, near.filter((x) => f(x.b.ceil[k]!, k)).length / near.length] as const).filter(([, s]) => s > 0.7).map(([k, s]) => `${k} ${(100 * s).toFixed(0)}%`).join(" ");
  console.log(`${t.pos.padEnd(4)} best ${best} | ${near.length} of ${all.length} builds within 2, ${kept.length} clearly different | near top in most: ${share((r, k) => r >= Math.min(92, openMax(t, body, k) - 2)) || "none"} | bottom in most: ${share((r) => r <= 55) || "none"} | ${new Set(kept.map((x) => openName(t, x.b).name)).size} names for them | league formula ${Math.min(...near.map((x) => t.overall(x.b.ceil)))} to ${Math.max(...near.map((x) => t.overall(x.b.ceil)))}, usual gap ${(near.reduce((n, x) => n + x.o - t.overall(x.b.ceil), 0) / near.length).toFixed(1)} | left over: ${Math.round(near.reduce((n, x) => n + x.left, 0) / near.length)}`);
  if (process.env["SHOW"]) for (const x of kept) console.log(`     ${x.o} ${openName(t, x.b).name.padEnd(32)} ${(x.role.skill.join("+") || "even").padEnd(12)} ${(x.role.body ?? "-").padEnd(5)} ${attrs.map((k) => `${k} ${x.b.ceil[k]}`).join(" ")}`);
}
