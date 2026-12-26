/** After a ball two men went up for: how long until they are apart (more than 1.5 yards) once both are down again, and what became of those the receiver didn't get.   bun scripts/air/apart.ts */
import { setParkField } from "../../src/lib/park/field";
import { run } from "./on";
import { THUMBS } from "./goals";
const q = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b.length ? [0.1, 0.5, 0.9, 1].map((p) => b[Math.min(b.length - 1, Math.floor(p * b.length))]!.toFixed(2)).join(" / ") : "-"; };
for (const lot of [false, true]) {
  setParkField(lot ? "lot" : null);
  const apart: number[] = [], slow: number[] = [], ends: Record<string, number> = {};
  for (const seed of [1, 2]) { let end: unknown = null, land = 0, cb: any = null, near = false, done = true, speed = 9;
    run(80, seed, 0, THUMBS.good, 0.5, undefined, (s) => {
      const m = s.me;
      if (s.end && s.end !== end) { end = s.end; cb = s.cb; near = Math.hypot(cb.x - m.x, cb.y - m.y) < 1.5; land = 0; done = !near; speed = 9; if (s.end.kind !== "caught" && s.end.kind !== "saved") { const k = `${s.end.kind}: ${m.contact?.ends ?? "no contact"}`; ends[k] = (ends[k] ?? 0) + 1; } }
      if (done || !cb) return;
      const t = s.free.t; if (!land && !m.leap && !cb.leap) land = t;
      if (!land) return;
      if (m.down <= 0 && t - land > 0.2) speed = Math.min(speed, Math.hypot(m.vx, m.vy));
      if (Math.hypot(cb.x - m.x, cb.y - m.y) > 1.5) (done = true), apart.push(t - land), slow.push(speed);
      else if (t - land > 3) (done = true), apart.push(3), slow.push(speed);
    }); }
  console.log(lot ? "the Lot" : "stadium", apart.length, "pairs | apart after landing", q(apart), "s | his slowest after it", q(slow.filter((x) => x < 9)), "yd/s | the balls he didn't get:", JSON.stringify(ends));
}
