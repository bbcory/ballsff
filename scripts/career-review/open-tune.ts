/**
 * The open builder's numbers for each position, with the pies as prices.   bun scripts/career-review/open-tune.ts nba|nfl [POS]
 * Only builds count that are within 2 points of the best AND within 5 of what the league's own formula says (Jarvis, Dec 25: aim for 3).
 * "Clearly different" = at least a quarter of his ratings ten or more apart (six in basketball, three or four in football).
 */
import type { BuilderTable, Pie, Ratings } from "@/lib/career/contract";
import { makeRng } from "@/lib/games/rng";
import { blankBuild } from "@/lib/career/math";
import { TABLES } from "@/lib/career/nba/engine/tables";
import { tables } from "@/lib/career/nfl/engine/tables";
import { openLeft, openMax, openOverall, rolesOf, scratch, spendFor, type Role } from "@/lib/career/open";
import { pieOf } from "@/lib/career/pie";
const nba = process.argv[2] === "nba", only = process.argv[3], O = JSON.parse(process.env["O"] ?? "null");
const jitter = (r: Role, rng: { next(): number }): Role => ({ ...r, weight: Object.fromEntries(Object.entries(r.weight).map(([k, v]) => [k, v * (0.6 + 0.8 * rng.next())])) });
export function look(t: BuilderTable) {
  const body = blankBuild(t).body, rng = makeRng(7), attrs = t.groups.flatMap((g) => g.attrs), need = Math.max(4, Math.ceil(attrs.length / 4)), roles = rolesOf(t);
  const differ = (a: Ratings, b: Ratings) => attrs.filter((k) => Math.abs(a[k]! - b[k]!) >= 10).length >= need;
  const one = (pie: Pie, r: Role) => { const b = spendFor(t, scratch(t, body, pie), r); return { b, o: openOverall(t, b.ceil), l: t.overall(b.ceil) }; };
  const pack = (l: ReturnType<typeof one>[]) => { const kept: typeof l = []; for (const x of l) if (kept.every((y) => differ(x.b.ceil, y.b.ceil))) kept.push(x); return kept; };
  const lead = (cut: Record<string, number>) => Object.entries(cut).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k]) => k);
  const bodies = t.pies.sets.body.filter((_, i) => i < 4 || i === t.pies.sets.body.length - 1), all: ReturnType<typeof one>[] = [];
  for (const c of t.pies.sets.skill) for (const p of bodies) {
    const pie = pieOf(t, c, p), [a, b] = lead(pie.skill), side = lead(pie.body)[0]!;
    const fits = roles.filter((r) => (r.skill.includes(a!) && r.skill.includes(b!)) && (r.body === side || r.body === null));
    for (const r of fits.slice(0, 1)) all.push(one(pie, r), one(pie, jitter(r, rng)));
  }
  const best = Math.max(...all.map((x) => x.o)), near = all.filter((x) => x.o >= best - 2 && x.o - x.l <= 5), kept = pack(near);
  // Two people with the same pies: every role and a lean of its own, over four different pies. The fewest of them.
  const same = [0, 4, 9, t.pies.sets.skill.length - 1].map((i) => { const pie = pieOf(t, t.pies.sets.skill[i % t.pies.sets.skill.length]!, bodies[i % bodies.length]!), l = roles.flatMap((r) => [one(pie, r), one(pie, jitter(r, rng))]), top = Math.max(...l.map((x) => x.o)); return pack(l.filter((x) => x.o >= top - 2 && x.o - x.l <= 5)).length; });
  const low = attrs.map((k) => [near.filter((x) => x.b.ceil[k]! <= 58).length / Math.max(1, near.length), k] as const).filter(([s]) => s > 0.7).map(([s, k]) => `${k} ${(100 * s).toFixed(0)}%`).join(" ") || "none";
  const most = attrs.map((k) => [near.filter((x) => x.b.ceil[k]! >= Math.min(92, openMax(t, body, k) - 2)).length / Math.max(1, near.length), k] as const).sort((a, b) => b[0] - a[0])[0]!;
  return { best, n: kept.length, share: near.length / all.length, gap: near.reduce((n, x) => n + x.o - x.l, 0) / Math.max(1, near.length), low: Math.min(...near.map((x) => x.l)), same: Math.min(...same), most, skip: low, left: near.reduce((n, x) => n + openLeft(t, x.b), 0) / Math.max(1, near.length) };
}
const say = (r: ReturnType<typeof look>) => `${r.n} different builds, same pies ${r.same}, best ${r.best}, gap ${r.gap.toFixed(1)} (lowest ${r.low}), ${(100 * r.share).toFixed(0)}% of pies count, most maxed ${r.most[1]} ${(100 * r.most[0]).toFixed(0)}%, left ${r.left.toFixed(0)}, mostly skipped: ${r.skip}`;
for (const t0 of Object.values(nba ? TABLES : tables()) as BuilderTable[]) {
  if (only && t0.pos !== only) continue;
  if (O) { const t = Object.create(t0, { open: { value: { ...t0.open, ...O } } }) as BuilderTable; console.log(`${t0.pos}: ${say(look(t))}`); continue; }
  const rows: { s: string; r: ReturnType<typeof look> }[] = [];
  for (const [lead, rest] of nba ? [[1.3, 0.85], [1.6, 0.7]] : [[1.5, 0.7], [2, 0.55], [2.6, 0.45], [3.4, 0.35]])
    for (const pool of nba ? [2700, 2900, 3100] : [1700, 1850, 2000, 2150, 2300]) {
      const open = { ...t0.open, lead, rest, pool, ...(nba ? { side: 1.4, offside: 0.8, price: [1, 0.45], scale: [1.12, -1.6] } : { side: 1.4, offside: 0.7, every: 0.15, price: [1, 0.35] }) };
      rows.push({ s: `lead ${lead} rest ${rest} pool ${pool}`, r: look(Object.create(t0, { open: { value: open } }) as BuilderTable) });
    }
  const good = rows.filter((x) => x.r.best >= 93 && x.r.gap <= 4).sort((a, b) => Math.min(b.r.n, 14) + Math.min(b.r.same, 8) - Math.min(a.r.n, 14) - Math.min(a.r.same, 8) || a.r.gap - b.r.gap);
  console.log(`${t0.pos}:\n  ${(good.length ? good : rows).slice(0, 4).map((x) => `${x.s}: ${say(x.r)}`).join("\n  ")}`);
}
