/** How long a landing holds him: from his landing until he runs again (over 5 yards a second) with the thumb pushed, by how he came down.   bun scripts/air/landed.ts */
import { run } from "./on";
import { THUMBS } from "./goals";
const T: Record<string, number[]> = {};
for (const seed of [1, 2, 3]) { let n0 = 0, at = 0, how = "";
  run(80, seed, 20, THUMBS.good, 0.5, undefined, (s) => {
    const m = s.me, w = s.free;
    for (const e of w.events.slice(n0)) { const x = e.startsWith(`land:${m.id}:`) ? e.split(":").pop()! : ""; if (x) (at = w.t), (how = `${x}${m.ground ? " (" + m.ground.why + ")" : ""}`); if (e.startsWith(`up:${m.id}:`)) at = 0; }
    n0 = w.events.length;
    if (at && m.down <= 0 && Math.hypot(m.vx, m.vy) > 5) (T[how] ??= []).push(w.t - at), (at = 0);
    if (at && (s.flying || w.t - at > 3 || (s.t - (s as unknown as { turnAt: number }).turnAt < 3 && s.t > 0 && !m.ground))) at = 0;
  }); }
for (const [k, a] of Object.entries(T)) { a.sort((x, y) => x - y); console.log(k.padEnd(16), String(a.length).padStart(3), "times | running again after", [0, 0.5, 0.9, 1].map((p) => a[Math.min(a.length - 1, Math.floor(p * a.length))]!.toFixed(2)).join(" / "), "s (least, middle, 90%, most)"); }
