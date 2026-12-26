/** Is the contact kept: does what was announced happen, when and where it was, and how early was it known.   bun scripts/air/contact.ts */
import type { Contact } from "../../src/lib/rebuild/play/contact";
import { run } from "./on";
import { THUMBS } from "./goals";
for (const [thumb, t] of Object.entries(THUMBS)) for (const level of [0.1, 0.9]) {
  const c = { settled: 0, balls: 0, wrong: 0, noContact: 0, late: [] as number[], early: [] as number[], changes: [] as number[], brought: [] as number[], hands: [] as number[], short: [] as number[] };
  const bad: string[] = [], kinds: Record<string, number> = {};
  let last: Contact | null = null, ns = new Set<number>(), n0 = 0, ball = -1, done = false, firstAt = 0;
  const o = run(120, 5, 60, t, level, undefined, (s, k) => {
    const w = s.free, m = s.me;
    if (k !== ball) (ball = k), (last = null), (ns = new Set()), (done = false), (n0 = w.events.length), c.balls++;
    for (const e of w.events.slice(n0)) {
      const [, who, what] = /^hands:(.+):(snap|pick|bobble|off|swat)/.exec(e) ?? [];
      if (!who || done) continue;
      done = true;
      const mine = who === m.id, k2: Contact | null = last;
      if (!k2) { if (mine) c.noContact++, bad.push(`${s.kind} ${e} nothing announced`); continue; }
      const said = k2.ends, is = mine ? (what === "snap" ? "caught" : "bobbled") : what === "bobble" ? "bobbled" : "robbed";
      if (mine && said !== is) c.wrong++, bad.push(`${s.kind} said ${said}, was ${is}`);
      if (mine) c.late.push(Math.abs(w.t - k2.t)), c.early.push(k2.t - firstAt), c.brought.push(m.brought), kinds[`${k2.stance} ${k2.height} ${k2.side} ${k2.hands} ${k2.way}`] = (kinds[`${k2.stance} ${k2.height} ${k2.side} ${k2.hands} ${k2.way}`] ?? 0) + 1;
      c.changes.push(ns.size);
    }
    n0 = w.events.length;
    if (m.contact && !done) { if (!ns.has(m.contact.n)) (firstAt = ns.size ? firstAt : w.t), ns.add(m.contact.n), c.settled++; last = m.contact; }
    if (s.end && !done && last) { done = true; c.short.push((last as Contact).gap); if (!["short", "robbed"].includes((last as Contact).ends)) c.wrong++, bad.push(`${s.kind} said ${(last as Contact).ends}, was ${s.end.kind}`); }
  });
  const q = (a: number[]) => [...a].sort((x, y) => x - y), p = (a: number[]) => { const b = q(a); return b.length ? [0, 0.1, 0.5, 1].map((x) => b[Math.min(b.length - 1, Math.floor(x * b.length))]!.toFixed(2)).join(" / ") : "-"; };
  console.log(`${thumb} ${level}: ${c.balls} balls, WRONG ${c.wrong}, unannounced ${c.noContact} | known before it (least, 10%, half, most) ${p(c.early)} s | off its moment at most ${Math.max(0, ...c.late).toFixed(3)} s | settled more than once ${c.changes.filter((x) => x > 1).length} of ${c.changes.length} | brought ${p(c.brought)} yd | short by ${p(c.short)} | ${Object.keys(kinds).length} kinds | ${JSON.stringify(o.got)}`);
  for (const b of [...new Set(bad)].slice(0, 6)) console.log("   ", b);
  if (thumb === "first" && level === 0.9) console.log(Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k}`).join("\n"));
}
