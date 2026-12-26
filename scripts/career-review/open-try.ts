// Trying prices and roles for the open builder before any rule is written. bun … open-try.ts <nba|nfl> bend tip from boost less pool
import { TABLES } from "@/lib/career/nba/engine/tables";
import { tables } from "@/lib/career/nfl/engine/tables";
import type { BuilderTable } from "@/lib/career/contract";
const [sport = "nba", ...n] = process.argv.slice(2), [bend = 1.6, tip = 4, from = 88, boost = 1.5, less = 0.8, pool = 1000] = n.map(Number);
const T = (sport === "nba" ? TABLES : tables()) as unknown as Record<string, BuilderTable>;
const G = (v: number) => 1 + (bend - 1) * Math.max(0, (v - 50) / 40) + (v > from ? tip * ((v - from) / (99 - from)) ** 1.5 : 0), FL = 45;
const scale = sport === "nba" ? (x: number) => x * 1.12 - 1.6 + 0.6 : (x: number) => x;
for (const [pos, t] of Object.entries(T)) {
  const attrs = t.groups.flatMap((g) => g.attrs), ht = Math.round((t.height[0] + t.height[1]) / 2), w = t.weight(ht), a = t.arm(ht), body = { ht, wt: Math.round((w[0] + w[1]) / 2), arm: Math.round((a[0] + a[1]) / 2), hand: "right" as const };
  const flat = (k: string, by: number) => t.overall(Object.fromEntries(attrs.map((x) => [x, 65 + (x === k ? by : 0)])));
  const raw = Object.fromEntries(attrs.map((k) => [k, Math.max(0, (flat(k, 34) - flat(k, -34)) / 68)])), sum = attrs.reduce((n, k) => n + raw[k]!, 0);
  // Every rating counts a little, whatever the league's formula says.
  const wt = Object.fromEntries(attrs.map((k) => [k, (raw[k]! / sum) * 0.8 + 0.2 / attrs.length]));
  const base = Object.fromEntries(attrs.map((k) => [k, wt[k]! * attrs.length * 0.7 + 0.3])), max = Object.fromEntries(attrs.map((k) => [k, Math.round(t.max(k, body))]));
  const roles: [string, Record<string, number>][] = [["even", wt]];
  for (const [i, s] of t.pies.skill.entries()) for (const c of [undefined, ...t.pies.skill.slice(i + 1)]) {
    const lead = new Set([...s.attrs, ...(c?.attrs ?? [])]), phys = new Set(t.pies.body.flatMap((x) => x.attrs));
    const m = Object.fromEntries(attrs.map((k) => [k, wt[k]! * (lead.has(k) ? boost * (c ? 1 : 1.6) : phys.has(k) ? 1 : less)])), z = attrs.reduce((n, k) => n + m[k]!, 0);
    roles.push([c ? `${s.k}+${c.k}` : s.k, Object.fromEntries(attrs.map((k) => [k, m[k]! / z]))]);
  }
  const over = (r: Record<string, number>) => Math.max(...roles.map(([, m]) => scale(attrs.reduce((n, k) => n + m[k]! * r[k]!, 0))));
  const out = roles.map(([name, m]) => {
    const r = Object.fromEntries(attrs.map((k) => [k, FL])); let have = pool;
    for (;;) { let p = "", b = 0; for (const k of attrs) { const c = base[k]! * G(r[k]! + 1); if (r[k]! >= max[k]! || c > have) continue; const q = m[k]! / c; if (q > b) [b, p] = [q, k]; } if (!p || over(r) >= 95) break; have -= base[p]! * G(++r[p]!); }
    return { name, r, o: over(r), have };
  });
  const best = Math.max(...out.map((x) => x.o)), near = out.filter((x) => x.o >= best - 2);
  const top = attrs.filter((k) => near.every((x) => x.r[k]! >= Math.min(90, max[k]! - 2))), skip = attrs.filter((k) => near.every((x) => x.r[k]! <= 55));
  console.log(`${pos}: best ${best.toFixed(1)}, ${near.length} of ${out.length} within 2 | all max: ${top} | all skip: ${skip} | ${out.map((x) => `${x.name} ${x.o.toFixed(0)}${x.have > 5 ? `(${x.have.toFixed(0)} left)` : ""}`).join(", ")}`);
  if (process.env["SHOW"] === pos) for (const x of out) console.log("   ", x.name.padEnd(12), attrs.map((k) => `${k} ${x.r[k]}`).join(" "));
}
