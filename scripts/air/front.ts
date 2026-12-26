/** Where on him the ball is as he takes it, for a ball that comes from behind (shares of his height: ahead of him, up), and how long the picture knows it before.   bun scripts/air/front.ts */
import { run } from "./on";
import { THUMBS } from "./goals";
const q = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return [0, 0.1, 0.5, 0.9].map((p) => b[Math.min(b.length - 1, Math.floor(p * b.length))]!.toFixed(2)).join(" / "); };
const A: Record<string, { ahead: number[]; high: number[]; known: number[] }> = {};
for (const [t, alone, level] of [[THUMBS.good, 120, 0.5], [THUMBS.first, 0, 0.5]] as const) {
  let was: string | null = null; const at = new Map<number, number>();
  run(120, 5, alone, t, level, undefined, (s) => {
    const c = s.me.contact, w = s.free;
    if (c && !at.has(c.n)) at.set(c.n, w.t);
    if (w.held === s.me.id && was !== w.held && c?.ends === "caught" && c.way === "away") { const k = `${s.mode} ${c.stance}`; (A[k] ??= { ahead: [], high: [], known: [] }).ahead.push(c.at3.ahead); A[k]!.high.push(c.at3.high); A[k]!.known.push(c.t - at.get(c.n)!); }
    was = w.held;
  });
}
for (const [k, a] of Object.entries(A)) console.log(k.padEnd(16), String(a.ahead.length).padStart(3), "| ahead (least, 10%, half, 90%)", q(a.ahead), "| high", q(a.high), "| known before", q(a.known), "s");
