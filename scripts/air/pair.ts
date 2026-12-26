/** Two men up for one ball: who is higher at the contact, how near they are, does the distance hold, is the landing the one that was announced.   bun scripts/air/pair.ts */
import type { Contact } from "../../src/lib/rebuild/play/contact";
import { run } from "./on";
import { THUMBS } from "./goals";
const q = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b.length ? [0, 0.1, 0.5, 0.9, 1].map((p) => b[Math.min(b.length - 1, Math.floor(p * b.length))]!.toFixed(2)).join(" / ") : "-"; };
for (const level of [0.1, 0.5, 0.9]) {
  const high: number[] = [], near: number[] = [], drift: number[] = [], jerk: number[] = [], ends: Record<string, number> = {};
  let n = 0, lower = 0, wrong = 0, lands = 0, n0 = 0, said: Record<string, string> = {}, dist: [number, number][] = [], was: Record<string, number> = {};
  run(200, 11, 0, THUMBS.good, level, undefined, (s) => {
    const w = s.free, T = s.me.tall, [a, b] = [s.wr, s.cb!];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (a.leap && b.leap) dist.push([w.t, d]);
    else if (!a.leap && !b.leap) dist = [];
    for (const m of [a, b]) { const p = was[m.id]; if (p !== undefined && m.leap) jerk.push(Math.abs(m.up - p)); was[m.id] = m.up; }
    for (const e of w.events.slice(n0)) {
      const [, who, what] = /^hands:(.+):(snap|pick|bobble|swat)/.exec(e) ?? [];
      if (who && a.leap && b.leap && a.up > 0.05 && b.up > 0.05 && d < 2) {
        const m = who === a.id ? a : b, o = m === a ? b : a, edge = (m.up - o.up) / T;
        n++, high.push(edge), near.push(d / T);
        if (edge < 0.1 - 1e-3) lower++;
        const before = dist.filter((x) => x[0] > w.t - 0.1).map((x) => x[1]);
        drift.push(Math.max(...before) - Math.min(...before));
        const k = `${what}: ${a.contact?.ends}/${b.contact?.ends}`;
        ends[k] = (ends[k] ?? 0) + 1;
        for (const x of [a, b]) if (x.contact) said[x.id] = (x.contact as Contact).after;
      }
      const l = /^land:(.+):(clean|stumble|fall)/.exec(e);
      if (l && said[l[1]!]) { lands++; if (({ feet: "clean", stumble: "stumble", down: "fall", run: "clean" } as Record<string, string>)[said[l[1]!]!] !== l[2]) wrong++; delete said[l[1]!]; }
    }
    n0 = w.events.length;
  });
  console.log(`corner ${level}: both up at the contact ${n} of 200 | winner higher by (heights) ${q(high)}, less than 0.1: ${lower} | apart (heights) ${q(near)} | distance moves in the last 0.1 s ${q(drift)} yd | height per picture at most ${Math.max(...jerk).toFixed(2)} yd | landings not as said ${wrong} of ${lands} | ${JSON.stringify(ends)}`);
}
