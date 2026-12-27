/** ONE ON ONE at the Lot (B and C): a new line-up for every ball, he catches it, and then it is him and the corner to the end zone.   bun scripts/air/run-on.ts [balls] */
import { makeRng } from "../../src/lib/games/rng";
import { setParkField } from "../../src/lib/park/field";
import { AirPractice, ONE, oneOnOne, orderOf, THROWS, type AirEnd, type AirMode, type AirRun } from "../../src/lib/rebuild/play/air-practice";
import { FIELD_W } from "../../src/lib/rebuild/play/design";
import type { Feel } from "../../src/lib/rebuild/play/feel";
import { L, play } from "./feel";
import { THUMBS } from "./goals";
/** When he cuts: so long after the corner lunges (seconds, a person's eye and hand and a phone's delay in it), and how exact that is. `once`: right as he lands. `start`: that, and then the next lunge. `twice`: to every lunge of his, not only the first. `straight`: he doesn't. */
export const CUTS = { straight: null, good: { at: 0.3, sd: 0.05 }, first: { at: 0.4, sd: 0.12 }, once: { at: 9, sd: 0 }, quick: { at: 0.22, sd: 0.03 }, start: { at: 0.3, sd: 0.05 }, twice: { at: 0.3, sd: 0.05 } } as const;
export interface Duel { end: AirEnd; run: AirRun | null; gap: number; far: number; cuts: number; jump: number; moss: boolean; still: number }
export function duel(f: Feel, level: number, who: "good" | "first", cut: keyof typeof CUTS, balls: number, mode: AirMode = "covered", /** This moment instead. */ moment?: { at: number; sd: number }, each?: (s: AirPractice) => void): Duel[] {
  setParkField("lot");
  const out: Duel[] = [], O = orderOf(mode), K = moment ?? CUTS[cut], T = THUMBS[who];
  for (let n = 0; n < balls; n++) {
    const r = makeRng(n * 31 + 7), kind = O[n % O.length]!, turned = n % 2 ? 1 : -1, who1 = { off: L[0]!, def: L[1]!, play, rng: makeRng(n + 1) };
    const s = mode === "covered" ? oneOnOne(who1, kind, turned, level, f) : new AirPractice({ ...who1, los: ONE.los }, mode, kind, turned, level, { left: 0, right: FIELD_W, far: ONE.far });
    s.feel = f; s.snap();
    const dive = !!THROWS[s.kind].past || s.kind === "low", press = 0.27 + r.normal() * T.sd, short = T.short + r.normal() * T.off, side = r.normal() * T.off;
    let up = false, d: Duel | null = null, at = 9, jump = 0, turn = { until: -1, way: 1, next: 0 }; let seen = 0, saw = 99, landed = -1; const roll = () => (at = K ? Math.max(0.05, K.at + r.normal() * K.sd) : 99), was = new Map<string, [number, number]>(); roll();
    for (let i = 0; i < 60 * 20 && !(s.end && (!s.carry || s.ready)); i++) {
      const m = s.me, b = s.free.ball, c = s.cb, W = s.way, gap = c ? Math.hypot(c.x - m.x, c.y - m.y) : 99;
      if (s.flying && b && !b.loose) {
        const left = b.aim.t - s.free.t, dx = b.aim.x + side - m.x, dy = b.aim.y - short * W - m.y, q = Math.hypot(dx, dy), go = Math.min(1, q / Math.max(0.1, left) / m.top + 0.03);
        if (!m.leap) s.run(q < 0.12 ? 0 : (dx / q) * go, q < 0.12 ? 0 : (dy / q) * go);
        if (s.kind !== "chest" && left <= press && !up) (up = true), s.press(dive ? "dive" : "jump");
      } else if (s.carry && !s.carry.over) {
        // Straight for the line; as the corner lunges, one hard cut to the side with the field (away from him if there is room), then on.
        for (; seen < s.free.events.length; seen++) if (s.free.events[seen]!.startsWith("lunge:") && saw < 1e8) saw = s.t;
        if (!m.leap && landed < 0) landed = s.t;
        const now = (cut === "once" || cut === "start") && !turn.next && landed > 0 && s.t - landed > 0.1 && s.t - landed < 0.2;
        if (!m.leap && (now || s.t - saw >= at) && s.t > turn.next) (turn = { until: s.t + 0.22, way: m.x < 9 ? 1 : m.x > FIELD_W - 9 ? -1 : c!.x > m.x ? -1 : 1, next: s.t + (cut === "twice" || now ? 0.3 : 9) }), (saw = cut === "twice" || now ? 99 : 1e9), roll();
        s.run(s.t < turn.until ? turn.way : 0, s.t < turn.until ? 0.2 * W : W);
      } else s.run(0, W);
      const had = s.end; s.step(); each?.(s);
      for (const e of s.ents) { const p = was.get(e.id); if (p) jump = Math.max(jump, Math.hypot(e.x - p[0], e.y - p[1])); if (p && d && (s.carry?.over === "tackled" || s.carry?.over === "touchdown") && s.t - s.carry.overAt > 0.03 && (e.id === m.id || (s.carry.over === "tackled" && e.id === c?.id))) d.still = Math.max(d.still, Math.hypot(e.x - p[0], e.y - p[1])); was.set(e.id, [e.x, e.y]); }
      if (s.end && !had) out.push((d = { end: s.end, run: s.carry, gap: c ? Math.hypot(c.x - m.x, c.y - m.y) : 99, far: 48 - m.y, cuts: 0, jump: 0, moss: c?.mossed != null, still: 0 }));
    }
    if (d) (d.cuts = s.free.events.filter((e) => e.startsWith("cut:")).length), (d.jump = jump);
  }
  setParkField(null);
  return out;
}
export const share = (o: readonly Duel[], is: (d: Duel) => boolean) => o.filter(is).length / Math.max(1, o.length);
if (import.meta.main && process.argv[3] === "short") {
  // Touchdowns of those on their feet, all levels together: the table to tune by.
  const N = Number(process.argv[2]), feet = (o: Duel[]) => o.filter((d) => d.run && d.run.over !== "down"), td = (d: Duel) => d.run!.over === "touchdown";
  for (const f of ["B", "C"] as const) console.log(f, (["straight", "once", "good", "start", "twice"] as const).map((c) => `${c} ${Math.round(100 * share([0.2, 0.5, 0.9].flatMap((l) => feet(duel(f, l, "good", c, N))), td))}`).join(" | "), "| beginner", Math.round(100 * share([0.2, 0.5, 0.9].flatMap((l) => feet(duel(f, l, "first", "first", N))), td)));
} else if (import.meta.main) {
  const N = Number(process.argv[2]) || 160, pc = (x: number) => `${Math.round(100 * x)}`;
  for (const f of ["B", "C"] as const) for (const level of [0.2, 0.5, 0.9]) for (const [who, cut] of [["good", "good"], ["good", "straight"], ["good", "once"], ["good", "start"], ["good", "twice"], ["first", "first"]] as const) {
    const o = duel(f, level, who, cut, N), got = o.filter((d) => d.run), feet = got.filter((d) => d.run!.over !== "down"), clean = feet.filter((d) => !d.end.over && d.gap >= 1), hard = feet.filter((d) => d.end.over || d.gap < 1), td = (d: Duel) => d.run!.over === "touchdown", pts = (d: Duel) => (d.run ? (1 + (d.end.over ? 1 : 0) + (td(d) ? 3 : 0)) * (d.end.perfect ? 2 : 1) : 0);
    const sum = o.map(pts), four = Array.from({ length: Math.floor(sum.length / 4) }, (_, i) => sum.slice(i * 4, i * 4 + 4).reduce((a, b) => a + b, 0)).sort((a, b) => a - b), t = got.map((d) => d.run!.overAt - d.run!.at).sort((a, b) => a - b), how: Record<string, number> = {};
    for (const d of got) how[d.run!.over!] = (how[d.run!.over!] ?? 0) + 1;
    console.log(f, level, `${who} thumb, ${{ straight: "straight on", good: "one cut in time", first: "cuts", once: "cuts at once", quick: "one very quick cut", start: "at once, then one in time", twice: "every one in time" }[cut]}`.padEnd(32), `caught ${pc(got.length / o.length)} | perfect ${pc(share(got, (d) => d.end.perfect))} | over him ${pc(share(got, (d) => d.end.over))}, mossed ${pc(share(got, (d) => d.moss))} | touchdown: clean ${pc(share(clean, td))} of ${clean.length}, contested ${pc(share(hard, td))} of ${hard.length}, all ${pc(share(got, td))} |`, JSON.stringify(how), `| to the line ${[0.1, 0.5, 0.9].map((p) => [...got].map((d) => d.far).sort((a, b) => a - b)[Math.floor(p * (got.length - 1))]!.toFixed(0)).join("/")} | gap ${[0.1, 0.5, 0.9].map((p) => [...got].map((d) => d.gap).sort((a, b) => a - b)[Math.floor(p * (got.length - 1))]!.toFixed(1)).join("/")} | run ${t[t.length >> 1]?.toFixed(1)} s, most ${t[t.length - 1]?.toFixed(1)} | a go: half ${four[four.length >> 1]}, best tenth ${four[Math.floor(four.length * 0.9)]}, most ${four[four.length - 1]} | cuts ${(got.reduce((a, d) => a + d.cuts, 0) / got.length).toFixed(1)}, step ${Math.max(...o.map((d) => d.jump)).toFixed(2)}, still ${Math.max(...o.map((d) => d.still)).toFixed(3)}`);
  }
}
