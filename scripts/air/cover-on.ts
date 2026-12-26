/** He covers, ball after ball in one world: does anybody jump, does the receiver wait for him, how many does he stop, by his thumb and by how good the receiver is.   bun scripts/air/cover-on.ts */
import { AirCam } from "../../src/components/rebuild/gameday/air-shot";
import { makeRng } from "../../src/lib/games/rng";
import { setParkField } from "../../src/lib/park/field";
import { AirPractice, orderOf, practiceLos } from "../../src/lib/rebuild/play/air-practice";
import type { Feel } from "../../src/lib/rebuild/play/feel";
import { L, play } from "./feel";
/** The best there is, a good one, a beginner: how exact the press is (seconds), how exact the place (yards), how late he sees where the ball goes (seconds). */
export const CORNERS = { perfect: { sd: 0, off: 0, sees: 0.2 }, good: { sd: 0.08, off: 0.3, sees: 0.35 }, first: { sd: 0.2, off: 0.8, sees: 0.6 } };
export function coverRun(balls: number, seed: number, who: keyof typeof CORNERS, level: number, each?: (s: AirPractice, k: number) => void, F: Feel = (process.argv[2] as Feel) ?? "A") {
  const O = orderOf("corner"), s = new AirPractice({ off: L[0]!, def: L[1]!, play, los: practiceLos(), rng: makeRng(seed) }, "corner", O[0]!, 1, level, undefined, true), r = makeRng(seed + 77), T = CORNERS[who], got: Record<string, number> = {}, gaps: number[] = [];
  let k = 0, press = 0, dx = 0, dy = 0, up = false, over = 0, first = true; const roll = () => ([press, dx, dy, up, first] = [0.33 + r.normal() * T.sd, r.normal() * T.off, r.normal() * T.off, false, true]);
  if (F !== "A") s.feel = F;
  roll(); s.snap();
  while (k < balls && s.t < balls * 14) {
    const m = s.me, b = s.free.ball, W = s.way, w = s.wr, to = (x: number, y: number, time: number) => { const [ax, ay] = [x - m.x, y - m.y], d = Math.hypot(ax, ay), q = d < 0.15 ? 0 : Math.min(1, d / Math.max(0.1, time) / m.top + 0.03) / d; s.run(ax * q, ay * q); };
    if (s.flying && b && !b.loose) {
      if (first) (first = false), over && gaps.push(s.t - over);
      const left = b.aim.t - s.free.t, seen = b.aim.t - left > 0 && s.free.t - (s as unknown as { gone: number }).gone > T.sees;
      if (!m.leap) seen ? to(b.aim.x + dx + 0.4 * Math.sign(m.x - w.x || 1), b.aim.y + dy - 1.1 * W, left) : to(w.x + w.vx * 0.3, w.y + w.vy * 0.3 + 2 * W, 0.1);
      if (!up && left <= press) (up = true), s.press(b.aim.z < 1.7 ? "dive" : "jump");
    } else if (!s.end) to(w.x + w.vx * 0.35, w.y + w.vy * 0.35 + 3.4 * W, 0.1);
    else s.run(0, W * 0.4);
    s.step(); each?.(s, k);
    if (s.ready) { got[s.end!.kind] = (got[s.end!.kind] ?? 0) + 1; over = s.t; k++; s.again(O[k % O.length]!, { level }); roll(); }
  }
  return { s, k, got, gaps };
}
if (import.meta.main) {
  for (const lot of [false, true]) { setParkField(lot ? "lot" : null); let jump = 0, high = 0, turn = 0, fast = 0, turns = 0, way = 1; const at = new Map<string, [number, number, number, number]>(), eye = new AirCam(); let o: number | null = null;
    const x = coverRun(60, 3, "good", 0.5, (s) => { const c = eye.shot(s, 1 / 60, o === null), was: number | null = o; o = o === null ? c.orbit! : o + (c.orbit! - o) * (1 - Math.exp(-(c.round ?? 2.2) / 60)); if (was !== null) fast = Math.max(fast, (Math.abs(o - was) * 60 * 180) / Math.PI); if (s.way !== way) (way = s.way), turns++;
      for (const e of s.ents) { const up = s.free.men.find((m) => m.id === e.id)?.up ?? 0, p = at.get(e.id); if (p) (jump = Math.max(jump, Math.hypot(e.x - p[0], e.y - p[1]))), (high = Math.max(high, Math.abs(up - p[2]))), (turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(e.dir - p[3]), Math.cos(e.dir - p[3]))) * 57.3)); at.set(e.id, [e.x, e.y, up, e.dir]); } });
    x.gaps.sort((a, b) => a - b); console.log(lot ? "the Lot" : "stadium", x.k, "balls | farthest step", jump.toFixed(2), "yd, height", high.toFixed(2), ", turn", turn.toFixed(0), "degrees in one picture | camera at most", fast.toFixed(0), "degrees a second,", turns, "turns | to the next throw", [0.1, 0.5, 0.9].map((p) => x.gaps[Math.floor(p * x.gaps.length)]!.toFixed(1)).join(" / "), "s"); }
  setParkField(null);
  for (const who of ["perfect", "good", "first"] as const) console.log(who.padEnd(8), [0.1, 0.3, 0.5, 0.9].map((l) => { const g: Record<string, number> = {}; let n = 0; for (const seed of [1, 2, 3]) { const x = coverRun(80, seed, who, l); n += x.k; for (const q in x.got) g[q] = (g[q] ?? 0) + x.got[q]!; } const p = (q: string) => Math.round((100 * (g[q] ?? 0)) / n); return `receiver ${l}: stops ${100 - p("caught") - p("saved")} (picks ${p("picked")}, knocks ${p("knocked")}, misses ${p("missed")}, drops ${p("dropped")})`; }).join(" | "));
}
