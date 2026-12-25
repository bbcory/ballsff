/**
 * Career builder review: many legal builds per position and height, both sports. What the points can really buy, which
 * pies, bodies and ratings ever matter, and what feats could add on top. Changes nothing.
 *   bun scripts/career-review/builds.ts [builds a position] [positions]      (more than a few hundred: through heavy.sh)
 */
import type { Build, BuilderTable } from "../../src/lib/career/contract";
import { attrsOf, bestOverall, blankBuild, floorOf, left, maxOf, poolOf, raiseMax, settle } from "../../src/lib/career/math";
import { bodyName, choicesOf, pieOf, ranked } from "../../src/lib/career/pie";
import { TABLES } from "../../src/lib/career/nba/engine/tables";
import { tables } from "../../src/lib/career/nfl/engine/tables";
import { makeRng } from "../../src/lib/games/rng";

const N = Number(process.argv[2] ?? 200);
const ONLY = process.argv[3]?.split(",");
const all = [...Object.values(TABLES), ...Object.values(tables())] as BuilderTable[];
const q = (l: number[], p: number) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * p))]!;
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);

/** The points spent greedily for overall, then swaps until none helps: what somebody patient could reach. */
export function climb(t: BuilderTable, b: Build): Build {
  const attrs = attrsOf(t);
  const fine = (c: Record<string, number>) => {
    // (Rounded overall is flat for a point or two, so a small slope breaks ties.)
    let s = t.overall(c) * 1000;
    for (const k of attrs) s += slope[k]! * c[k]!;
    return s;
  };
  const at = (k: string, v: number) => t.overall(Object.fromEntries(attrs.map((x) => [x, 70 + (x === k ? v : 0)])));
  const slope = Object.fromEntries(attrs.map((k) => [k, Math.max(0, at(k, 25) - at(k, -25))]));
  let cur = b;
  const grow = (x: Build): Build => {
    for (let guard = 0; guard < 900; guard++) {
      let [pick, rate] = ["", 0];
      const have = left(t, x);
      for (const k of attrs) {
        const v = x.ceil[k]!;
        if (v >= maxOf(t, x.body, k, x.pie)) continue;
        const c = Math.max(0.01, t.cost(k, v, v + 1, x.body));
        if (c <= have && slope[k]! / c > rate) [rate, pick] = [slope[k]! / c, k];
      }
      if (!pick) return x;
      x = settle(t, { ...x, ceil: { ...x.ceil, [pick]: x.ceil[pick]! + 1 } });
    }
    return x;
  };
  cur = grow(cur);
  for (let pass = 0; pass < 6; pass++) {
    let better = false;
    for (const k of attrs) for (const d of [1, 3, 8]) {
      const lo = floorOf(t, cur.body, cur.ceil, k, cur.pie);
      if (cur.ceil[k]! - d < lo) continue;
      const next = grow(settle(t, { ...cur, ceil: { ...cur.ceil, [k]: cur.ceil[k]! - d } }));
      if (left(t, next) >= -0.001 && fine(next.ceil) > fine(cur.ceil) + 0.5) [cur, better] = [next, true];
    }
    if (!better) break;
  }
  return cur;
}

const NBA = new Set(["PG", "SG", "SF", "PF", "C"]);
if (import.meta.main) for (const t of all) {
  if (ONLY && !ONLY.includes(t.pos)) continue;
  const rng = makeRng(77);
  const pick = <T>(l: T[]) => l[Math.floor(rng.next() * l.length)]!;
  const attrs = attrsOf(t);
  const rows: { b: Build; best: number; filled: number; raised: number; lead: string; second: string; body: string; ht: number }[] = [];
  for (let i = 0; i < N; i++) {
    const ht = t.height[0] + (i % (t.height[1] - t.height[0] + 1));
    const [wl, wh] = t.weight(ht), [al, ah] = t.arm(ht), step = NBA.has(t.pos) ? 1 : 0.5;
    const body = { ht, wt: Math.round(wl + (wh - wl) * pick([0, 0.25, 0.5, 0.75, 1])), arm: al + Math.round(((ah - al) * pick([0, 0.33, 0.67, 1])) / step) * step, hand: "right" as const };
    const pie = pieOf(t, pick(t.pies.sets.skill), pick(t.pies.sets.body));
    const b = blankBuild(t, body, pie);
    const s = ranked(t, pie, "skill");
    const even = s[0]!.pct - s.at(-1)!.pct <= 10;
    rows.push({ b, ht, best: bestOverall(t, b), filled: t.overall(t.fill(b).ceil), raised: t.overall(Object.fromEntries(attrs.map((k) => [k, raiseMax(t, { body, pie }, k)]))), lead: even ? "even" : s[0]!.slice.k, second: even ? "even" : s[1]!.slice.k, body: bodyName(t, pie) });
  }
  const best = rows.map((r) => r.best);
  console.log(`\n== ${t.pos}: ${N} builds, ${t.pies.sets.skill.length} skill pies x ${t.pies.sets.body.length} body pies`);
  console.log(`best the points buy: lowest ${Math.min(...best)}, middle ${q(best, 0.5)}, top ${Math.max(...best)} | share at 95 or more ${((100 * best.filter((x) => x >= 95).length) / N).toFixed(1)}%, under 88 ${((100 * best.filter((x) => x < 88).length) / N).toFixed(0)}%`);
  console.log(`spent for him: lowest ${Math.min(...rows.map((r) => r.filled))}, middle ${q(rows.map((r) => r.filled), 0.5)}, top ${Math.max(...rows.map((r) => r.filled))}`);
  console.log(`with every ceiling raised by feats as far as it goes: lowest ${Math.min(...rows.map((r) => r.raised))}, middle ${q(rows.map((r) => r.raised), 0.5)}, top ${Math.max(...rows.map((r) => r.raised))}`);
  const by = (key: (r: (typeof rows)[number]) => string | number) => {
    const m = new Map<string | number, number[]>();
    for (const r of rows) m.set(key(r), [...(m.get(key(r)) ?? []), r.best]);
    return [...m].sort((a, b) => (typeof a[0] === "number" ? a[0] - (b[0] as number) : mean(b[1]) - mean(a[1]))).map(([k, l]) => `${k} ${mean(l).toFixed(1)} (top ${Math.max(...l)})`).join(", ");
  };
  console.log(`by height: ${by((r) => r.ht)}`);
  console.log(`by biggest slice: ${by((r) => r.lead)}`);
  console.log(`by body pie: ${by((r) => r.body)}`);
  const pairs = new Map<string, number[]>();
  for (const r of rows) pairs.set(`${r.lead}+${r.second}`, [...(pairs.get(`${r.lead}+${r.second}`) ?? []), r.best]);
  const order = [...pairs].map(([k, l]) => [k, mean(l)] as const).sort((a, b) => b[1] - a[1]);
  console.log(`skill pies, best three: ${order.slice(0, 3).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(", ")} | worst three: ${order.slice(-3).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(", ")}`);
  // The strongest few, pushed further by hand.
  const top = [...rows].sort((a, b) => b.best - a.best).slice(0, 40);
  const pushed = top.map((r) => { const c = climb(t, r.b); return { r, o: t.overall(c.ceil), c }; });
  const hi = pushed.reduce((a, b) => (b.o > a.o ? b : a));
  console.log(`the 40 strongest, swapped point by point: top ${hi.o} (the screen said ${hi.r.best}) at ${hi.r.ht} in, ${hi.r.b.body.wt} lb, ${hi.r.lead}+${hi.r.second}, ${hi.r.body}; beat the screen's "Best" ${pushed.filter((x) => x.o > x.r.best).length} of 40 times`);
  // Which ratings such a build buys.
  const some = rows.filter((_, i) => i % Math.ceil(N / 40) === 0).map((r) => climb(t, r.b));
  const use = attrs.map((k) => {
    const at = (v: number) => t.overall(Object.fromEntries(attrs.map((x) => [x, 70 + (x === k ? v : 0)])));
    const cost = mean(some.map((b) => t.cost(k, 70, 80, b.body)));
    return { k, got: mean(some.map((b) => { const lo = floorOf(t, b.body, blankBuild(t, b.body, b.pie).ceil, k, b.pie); return (b.ceil[k]! - lo) / Math.max(1, maxOf(t, b.body, k, b.pie) - lo); })), worth: (at(20) - at(-20)) / 4, cost };
  }).sort((a, b) => b.got - a.got);
  console.log(`share of its room an overall-hunter buys, and (overall for ten points of it, price of 70 to 80):\n  ${use.map((u) => `${t.attrName[u.k] ?? u.k} ${(u.got * 100).toFixed(0)}% (${u.worth.toFixed(1)}, ${u.cost.toFixed(0)})`).join(", ")}`);
  console.log(`points: ${Math.min(...rows.map((r) => poolOf(t, r.b)))} to ${Math.max(...rows.map((r) => poolOf(t, r.b)))} | takeovers a pie can choose from: ${q(rows.map((r) => choicesOf(t, r.b.pie!).main.length), 0.5)}`);
}
