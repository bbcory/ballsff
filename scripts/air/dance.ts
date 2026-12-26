/** After a touchdown: is the corner between the camera and the man who dances?   bun scripts/air/dance.ts
 *  The camera starts behind him and comes round by the inside of the field, up to 150 degrees, about 6 yards from him. */
import type { AirPractice } from "../../src/lib/rebuild/play/air-practice";
import { duel } from "./run-on";
/** In the way: on the side the camera goes round by, nearer than it is. */
export function inTheWay(s: AirPractice): boolean {
  const c = s.cb!, m = s.wr, dx = c.x - m.x, dy = (c.y - m.y) * s.way, inside = m.x < (s.free.left + s.free.right) / 2 ? 1 : -1, far = Math.hypot(dx, dy);
  // (0: right behind him; more: round by the inside. A man is about 20 degrees wide there.)
  const a = (Math.atan2(dx * inside, -dy) * 180) / Math.PI;
  return far < 7 && a > -20 && a < 165;
}
export function dances(f: "B" | "C", n = 120) {
  let seen = 0, way = 0, late = 0, step = 0, fast = 0;
  const end: number[] = [], was = { x: 0, y: 0, of: null as unknown };
  for (const l of [0.2, 0.5, 0.9]) duel(f, l, "good", "twice", n, "covered", undefined, (s) => {
    if (s.carry?.over !== "touchdown" || !s.cb) return;
    const c = s.cb, since = s.t - s.carry.overAt;
    seen++; if (inTheWay(s)) way++, since > 0.6 && late++;
    if (was.of === s) step = Math.max(step, Math.hypot(c.x - was.x, c.y - was.y));
    if (since > 0.1) fast = Math.max(fast, Math.hypot(c.vx, c.vy) / c.top);
    Object.assign(was, { x: c.x, y: c.y, of: s });
    if (since > 1.35 && since < 1.37) end.push(Math.hypot(c.x - s.wr.x, c.y - s.wr.y));
  });
  end.sort((a, b) => a - b);
  return { way: way / Math.max(1, seen), late: late / Math.max(1, seen), step, end: end[end.length >> 1] ?? 0, seen, fast };
}
if (import.meta.main) for (const f of ["B", "C"] as const) { const o = dances(f); console.log(f, `in the way ${Math.round(100 * o.way)} of 100 pictures of the dance (${Math.round(100 * o.late)} after its first 0.6 s) | at its end ${o.end.toFixed(1)} yards away | farthest step ${o.step.toFixed(2)} | ${o.seen} pictures`); }
