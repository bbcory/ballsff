/** Who gets the man running a kick back: bun scripts/gameday/return-hand-who.ts */
import { runBack } from "@/lib/rebuild/play/return-hand";
for (const kind of ["ko", "punt"] as const) for (const right of [true, false]) {
  const r = Array.from({ length: 6000 }, (_, i) => runBack({ kind, seed: i + 1, toGoal: kind === "ko" ? 97 : 72, spd: 91, agi: 88 }, "good")).filter((x) => x.right === right), m = new Map<string, { n: number; y: number; off: number }>();
  for (const x of r) { const k = x.td ? "nobody" : (x.by ?? "out of bounds"), g = m.get(k) ?? { n: 0, y: 0, off: 0 }; g.n++; g.y += x.yards; g.off += Math.abs(x.off ?? 0); m.set(k, g); }
  console.log(`COUNT ${kind} ${right ? "right" : "wrong"} lane, ${r.length}: ${[...m].sort((a, b) => b[1].n - a[1].n).map(([k, g]) => `${k} ${((100 * g.n) / r.length).toFixed(0)}% at ${(g.y / g.n).toFixed(0)} yd, ${(g.off / g.n).toFixed(1)} off the lane`).join(" | ")}`);
}
