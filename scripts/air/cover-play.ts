/** ONE ON ONE, he covers: a good, an average and a random thumb.   bun scripts/air/cover-play.ts [balls] */
import { makeRng } from "../../src/lib/games/rng";
import { factsOf } from "../../src/lib/park/football/one/facts";
import { pointsOf } from "../../src/lib/park/football/one/go";
import { setParkField } from "../../src/lib/park/field";
import { BREAKS, type CoverOne, coverOne } from "../../src/lib/rebuild/play/cover-one";
import type { Feel } from "../../src/lib/rebuild/play/feel";
import { L, play } from "./feel";
/** How late he sees what the receiver does (seconds); how often he goes for a jab; how exact his press is (seconds) and his place (yards). The random one runs anywhere and presses anywhen. */
export const DEFENDERS = {
  good: { sees: 0.26, bites: 0.2, sd: 0.055, off: 0.3 },
  average: { sees: 0.36, bites: 0.6, sd: 0.1, off: 0.7 },
  random: { sees: 0, bites: 0, sd: 0.3, off: 3 },
  /** Only the stick toward his man, as he saw him a moment ago: no reading, no button. */
  follows: { sees: 0.25, bites: 1, sd: 0.3, off: 0 },
} as const;
export type Who = keyof typeof DEFENDERS;
export function cover(f: Feel, level: number, who: Who, balls: number, each?: (s: CoverOne) => void, seed0 = 0, /** Who makes a ball (cover-qb.ts has another quarterback). */ make: typeof coverOne = coverOne): CoverOne[] {
  setParkField("lot");
  const out: CoverOne[] = [], T = DEFENDERS[who];
  for (let n = 0; n < balls; n++) {
    const r = makeRng((n + seed0) * 37 + 11), s = make({ off: L[0]!, def: L[1]!, play, rng: makeRng(n + seed0 + 1) }, BREAKS[(n * 3 + (n >> 2)) % 4]!, n % 2 ? 1 : -1, level, f);
    const press = ((T as { press?: number }).press ?? 0.25) + r.normal() * T.sd, ox = r.normal() * T.off, oy = r.normal() * T.off, bites = r.next() < T.bites, seen: { t: number; x: number; y: number; vx: number; vy: number }[] = [];
    let up = false, wild: [number, number] = [0, 0], till = 0, lunged = -9, cutTo = 0;
    s.snap();
    for (let i = 0; i < 60 * 16 && !(s.end && s.ready); i++) {
      const m = s.me, w = s.wr, b = s.free.ball, W = s.way;
      seen.push({ t: s.t, x: w.x, y: w.y, vx: w.vx, vy: w.vy });
      const to = (x: number, y: number) => { const dx = x - m.x, dy = y - m.y, d = Math.hypot(dx, dy); d < 0.25 ? s.run(0, 0) : s.run(dx / d, dy / d); };
      if (who === "follows") {
        const o = [...seen].reverse().find((q) => q.t <= s.t - T.sees) ?? seen[0]!;
        if (s.end && !s.carry) s.run(0, 0); else if (s.free.held === m.id) s.run(0, -W); else to(o.x, o.y);
      } else if (who === "random") {
        if (s.t > till) (till = s.t + 0.25 + r.next() * 0.5), (wild = [r.next() * 2 - 1, r.next() * 2 - 1]);
        s.run(...wild);
        if (!up && s.flying && b && b.aim.t - s.free.t < 0.1 + r.next() * 0.9) (up = true), s.press(r.next() < 0.75 ? "jump" : "dive");
        if (s.carry && !s.carry.over && r.next() < 0.01) s.press("dive");
      } else if (s.carry && !s.carry.over) {
        if (s.free.held === m.id) {
          // His own way back: straight on, a cut into the lunge.
          for (const e of s.free.events.slice(-3)) if (e.startsWith("lunge:") && s.t - lunged > 0.6) lunged = s.t;
          const since = s.t - lunged, at = who === "good" ? 0.28 : 0.4;
          if (since > at && since < at + 0.02) cutTo = m.x < 10 ? 1 : m.x > 43 ? -1 : w.x > m.x ? -1 : 1;
          s.run(since > at && since < at + 0.24 ? cutTo : 0, since > at && since < at + 0.24 ? -0.2 * W : -W);
        } else {
          // After him: to where he will be, as he saw him a moment ago; a dive when he is just out of reach.
          const o = [...seen].reverse().find((q) => q.t <= s.t - T.sees) ?? seen[0]!, d = Math.hypot(w.x - m.x, w.y - m.y), lead = T.sees + Math.min(0.5, d / 16);
          to(o.x + o.vx * lead, o.y + o.vy * lead);
          if (d < 1.7 && s.t - s.carry.at > 0.3 && !m.leap) s.press("dive");
        }
      } else if (s.flying && b && !b.loose && s.t - (s as unknown as { gone: number }).gone > T.sees * 0.7) {
        const left = b.aim.t - s.free.t;
        if (!m.leap) to(b.aim.x + ox, b.aim.y + oy - 0.7 * W);
        if (!up && left <= press) (up = true), s.press(Math.hypot(b.aim.x - m.x, b.aim.y - m.y) > 3 ? "dive" : "jump");
      } else if (!s.end) {
        // With him: a cushion while he comes, then where he goes, as he saw it a moment ago. (Whoever bites takes a jab for the real one; whoever doesn't waits it out.)
        const o = [...seen].reverse().find((q) => q.t <= s.t - T.sees) ?? seen[0]!, came = s.t < T.sees + 0.75 || ((o.vy * W) > 4 && Math.abs(o.vx) < 3), jab = s.jabs && !bites && Math.abs(o.vx) > 3 && (o.vy * W) > 2;
        const lead = T.sees + 0.05;
        const yb = o.y + o.vy * lead + 2.4 * W;
        // (Never toward him while he comes: there he waits.)
        came || jab ? to(o.x + (jab ? 0 : o.vx * lead) + ox * 0.5, (m.y - yb) * W > 0 ? m.y : yb) : to(o.x + o.vx * lead + ox * 0.5, o.y + o.vy * lead + 0.9 * W);
      } else s.run(0, 0);
      s.step(); each?.(s);
    }
    out.push(s);
  }
  setParkField(null);
  return out;
}
const points = (s: CoverOne) => pointsOf(factsOf(s)!);
if (import.meta.main) {
  const N = Number(process.argv[2]) || 200, pc = (a: CoverOne[], is: (s: CoverOne) => boolean) => Math.round((100 * a.filter(is).length) / Math.max(1, a.length));
  for (const f of ["B", "C"] as const) for (const level of [0.2, 0.5, 0.9]) for (const who of ["good", "average", "random"] as const) {
    const o = cover(f, level, who, N), k = (e: string) => (s: CoverOne) => s.end?.kind === e, got = o.filter((s) => s.end?.kind === "caught" || s.end?.kind === "saved"), pick = o.filter(k("picked"));
    console.log(f, level, who.padEnd(8), `on him ${pc(o, (s) => !!s.on)} | knocked ${pc(o, k("knocked"))} picked ${pc(o, k("picked"))} nobody ${pc(o, (s) => s.end?.kind === "missed" || s.end?.kind === "dropped")} caught ${pc(o, (s) => got.includes(s))}`, `| of the caught: down ${pc(got, (s) => s.carry?.over !== "touchdown")}, within 5 yd ${pc(got, (s) => s.carry?.over !== "touchdown" && s.carry!.yards <= 5)}, touchdown ${pc(got, (s) => s.carry?.over === "touchdown")} | taken back ${pc(pick, (s) => s.carry?.over === "touchdown")} of ${pick.length} | perfect ${pc(o, (s) => !!s.end?.perfect)}`, "|", BREAKS.map((b) => `${b} ${pc(o.filter((s) => s.breaks === b), (s) => !got.includes(s))}`).join(" "), ``, "| a go:", (() => { const p = o.map(points), g = Array.from({ length: Math.floor(p.length / 4) }, (_, i) => p.slice(i * 4, i * 4 + 4).reduce((a, b) => a + b, 0)).sort((a, b) => a - b); return `half ${g[g.length >> 1]}, best tenth ${g[Math.floor(g.length * 0.9)]}, most ${g[g.length - 1]}`; })());
  }
}
