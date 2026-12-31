/** Looks for numbers of the return rule (play/return-hand.ts) that hit what was asked for: bun scripts/gameday/return-hand-search.ts <seed> <seconds>. Prints the best few and how each one does. */
import { makeRng } from "@/lib/games/rng";
import { runBack, RUN, type ThumbKind } from "@/lib/rebuild/play/return-hand";
const rng = makeRng(Number(process.argv[2] ?? 1)), until = performance.now() + Number(process.argv[3] ?? 60) * 1000;
type R = typeof RUN;
const P: [string, number, number][] = [["second", 5, 18], ["early", 0, 9], ["wk", 12, 26], ["wp", 6, 12], ["behind", 14, 32], ["ck", 7.4, 9], ["cp", 7.4, 9], ["last", 7.2, 9], ["fk", 0.3, 1.2], ["fp", 0.1, 0.7], ["stays", 1.6, 3.6], ["wide", 3.4, 7], ["hl", 1.8, 4], ["hh", 0.6, 4.2], ["ho", 0.2, 1.6], ["reach", 0.8, 1.1], ["slips", 0.03, 0.25], ["keeps", 0.78, 0.98], ["fools", 0.45, 0.85], ["out", 0.9, 1.9]];
const rule = (v: Record<string, number>): R => ({ ...RUN, wall: { ko: v["wk"], punt: v["wp"] }, behind: v["behind"], second: v["second"], early: v["early"], cover: { ko: v["ck"], punt: v["cp"] }, last: v["last"], lane: { ...RUN.lane, from: { ko: v["fk"], punt: v["fp"] }, stays: v["stays"], wide: v["wide"] }, holds: { lane: [v["hl"], 0.9], half: [v["hh"], 0.9], other: [v["ho"], 0.9] }, reach: v["reach"], slips: v["slips"], juke: { ...RUN.juke, keeps: v["keeps"], fools: v["fools"], out: v["out"] } }) as unknown as R;
// Yards on average and how often all the way (in 100): the league's for an ordinary thumb, five to seven yards more and more often for a very good one.
const WANT = { ko: { ordinary: [22.5, 0.5], good: [25, 0.9], best: [28, 1.7] }, punt: { ordinary: [10, 1.1], good: [12, 1.9], best: [14.5, 2.9] } } as const;
interface Got { y: number; td: number; right: number; wrong: number; secs: number; low: number; high: number }
function tries(r: R, kind: "ko" | "punt", thumb: ThumbKind, n: number, from: number): Got {
  const a = Array.from({ length: n }, (_, i) => runBack({ kind, seed: from + i, toGoal: kind === "ko" ? 97 : 72, spd: 91, agi: 88 }, thumb, r)), av = (l: typeof a) => (l.length ? l.reduce((s, x) => s + x.yards, 0) / l.length : 0), y = a.map((x) => x.yards).sort((p, q) => p - q);
  return { y: av(a), td: (100 * a.filter((x) => x.td).length) / n, right: av(a.filter((x) => x.right)), wrong: av(a.filter((x) => !x.right)), secs: a.reduce((s, x) => s + x.secs, 0) / n, low: y[Math.floor(n / 10)]!, high: y[Math.floor(n * 0.9)]! };
}
function judge(r: R, n: number, from = 1) {
  let bad = 0; const all: Record<string, Got> = {};
  for (const kind of ["ko", "punt"] as const) {
    for (const thumb of ["ordinary", "good", "best"] as const) {
      const g = (all[`${kind} ${thumb}`] = tries(r, kind, thumb, n, from)), [y, td] = WANT[kind][thumb];
      bad += ((g.y - y) / 1.5) ** 2 + (Math.log((g.td + 0.15) / (td + 0.15)) / 0.35) ** 2;
    }
    // (The lane is the heart of it: the right one is worth at least seven yards.)
    const o = all[`${kind} ordinary`]!;
    bad += (Math.max(0, (kind === "ko" ? 9 : 4) - (o.right - o.wrong)) / 1.5) ** 2 + (kind === "ko" ? (Math.max(0, 3.4 - o.secs) / 0.4) ** 2 : 0);
  }
  return { bad, all };
}
let best: { v: Record<string, number>; bad: number }[] = [], n = 0;
// (Where the search before this one ended.)
const WAS: Record<string, number> = { second: 11, early: 5, wk: 18, wp: 7.25, behind: 26, ck: 8, cp: 8.04, last: 8, fk: 0.31, fp: 0.1, stays: 2, wide: 5.3, hl: 3.2, hh: 2.6, ho: 0.3, reach: 1.05, slips: 0.03, keeps: 0.8, fools: 0.55, out: 1.5 };
for (let i = 0; i < 6; i++) best.push({ v: WAS, bad: 1e6 });
while (performance.now() < until) {
  const base = best.length > 5 && rng.next() < 0.85 ? best[Math.floor(rng.next() ** 2 * best.length)]!.v : null, v: Record<string, number> = {};
  const wide = 0.04 + rng.next() * 0.2;
  for (const [k, a, b] of P) v[k] = base ? (rng.next() < 0.4 ? Math.max(a, Math.min(b, base[k]! + rng.normal() * (b - a) * wide)) : base[k]!) : a + rng.next() * (b - a);
  const { bad } = judge(rule(v), 500, 1 + (n % 5) * 1000);
  best.push({ v, bad }); best.sort((p, q) => p.bad - q.bad); best = best.slice(0, 12); n++;
}
const last = best.map(({ v }) => ({ v, ...judge(rule(v), 4000, 50_000) })).sort((p, q) => p.bad - q.bad).slice(0, 2);
for (const { v, bad, all } of last) {
  console.log(`COUNT search ${process.argv[2]}, ${n} tried: off by ${bad.toFixed(1)} | ${Object.entries(v).map(([k, x]) => `${k} ${x.toFixed(2)}`).join(", ")}`);
  for (const [k, g] of Object.entries(all)) console.log(`COUNT    ${k}: ${g.y.toFixed(1)} yards (${g.low} to ${g.high}), all the way ${g.td.toFixed(2)}%, right lane ${g.right.toFixed(1)}, wrong ${g.wrong.toFixed(1)}, ${g.secs.toFixed(1)} s`);
}
