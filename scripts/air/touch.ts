/** At every touch in a run of fought balls: what the hands did, how far they were from the ball by the rules, and whether his contact still says so in the pictures after it.   bun scripts/air/touch.ts */
import { reach } from "../../src/lib/rebuild/play/air";
import { run } from "./on";
import { THUMBS } from "./goals";
const T: Record<string, { n: number; gap: number[]; after: Record<string, number> }> = {};
for (const seed of [1, 2, 3]) for (const who of ["good", "first"] as const) { let n0 = 0; const wait: { key: string; who: string; at: number }[] = [], gaps = new Map<string, number>();
  run(80, seed, 0, THUMBS[who], 0.5, undefined, (s) => {
    const w = s.free, men = [s.wr, s.cb!];
    for (let i = wait.length - 1; i >= 0; i--) if (w.t - wait[i]!.at > 0.03) { const x = wait.splice(i, 1)[0]!, m = men.find((q) => q.id === x.who); const k = m ? (m.contact?.ends ?? "none") : "gone"; T[x.key]!.after[k] = (T[x.key]!.after[k] ?? 0) + 1; }
    for (const e of w.events.slice(n0)) { const [, id, what] = /^hands:(.+):(snap|pick|bobble|off|swat)/.exec(e) ?? []; if (!id) continue; const m = men.find((q) => q.id === id); if (!m) continue; const key = `${m === s.wr ? "he" : "corner"} ${what}`; T[key] ??= { n: 0, gap: [], after: {} }; T[key]!.n++; T[key]!.gap.push(gaps.get(id) ?? 9); wait.push({ key, who: id, at: w.t }); }
    n0 = w.events.length;
    for (const m of men) gaps.set(m.id, w.ball ? (reach({ ...m, spent: 0 }, { x: w.ball.x + w.ball.vx / 60, y: w.ball.y + w.ball.vy / 60, z: w.ball.z + w.ball.vz / 60 }, w.t + 1 / 60) ?? 9) : 9);
  }); }
for (const [k, x] of Object.entries(T)) { x.gap.sort((a, b) => a - b); console.log(k.padEnd(14), String(x.n).padStart(3), "| hands from the ball (yards, 0 = on it)", [0.1, 0.5, 0.9].map((p) => Math.max(0, x.gap[Math.floor(p * x.n)]!).toFixed(2)).join(" / "), "| his contact two pictures later:", JSON.stringify(x.after)); }
