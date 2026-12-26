/** The goals of version 3 (caught of 200, juggled ones too): the two thumbs and the balls of the shared count, rules only.   bun scripts/air/goals.ts [balls] */
import { makeRng } from "../../src/lib/games/rng";
import { AirPractice, type AirMode, type Throw } from "../../src/lib/rebuild/play/air-practice";
import { L, play } from "./feel";
const N = Number(process.argv[2]) || 200;
export const THUMBS = { perfect: { sd: 0, short: 0.3, off: 0 }, good: { sd: 0.09, short: 0.3, off: 0.25 }, first: { sd: 0.2, short: 0.5, off: 0.6 } };
const ALONE: Throw[] = ["chest", "deep", "fade", "short", "low", "shoulder", "deep", "fade"], FOUGHT: Throw[] = ["short", "deep", "fade", "short", "shoulder", "deep", "fade"], DIVES: Throw[] = ["over", "wide", "low"];
export function ball(n: number, m: AirMode, thumb: { sd: number; short: number; off: number }, level: number, list = m === "alone" ? ALONE : FOUGHT, each?: (s: AirPractice) => void) {
  const k = list[n % list.length]!, r = makeRng(n * 31 + 5), lay = DIVES.includes(k);
  const s = new AirPractice({ off: L[0]!, def: L[1]!, play, los: 25, rng: makeRng(n + 1) }, m, k, n % 4 < 2 ? 1 : -1, level), me = s.me;
  const press = (k === "low" ? 0.22 : lay ? 0.27 : 0.26) + r.normal() * thumb.sd, short = thumb.short + r.normal() * thumb.off, side = r.normal() * thumb.off;
  let up = false;
  s.snap();
  for (let i = 0; i < 620 && !s.end; i++) {
    const b = s.free.ball;
    if (!b) s.run(0, 1);
    else {
      const left = b.aim.t - s.free.t, dx = b.aim.x + side - me.x, dy = b.aim.y - short - me.y, d = Math.hypot(dx, dy), q = Math.min(1, d / Math.max(0.1, left) / me.top + 0.03);
      if (!me.leap) s.run(d < 0.12 ? 0 : (dx / d) * q, d < 0.12 ? 0 : (dy / d) * q);
      if (k !== "chest" && left <= press && !up) (up = true), s.press(lay ? "dive" : "jump");
    }
    s.step();
    each?.(s);
  }
  return s;
}
if (import.meta.main) {
  const line = (name: string, m: AirMode, t: keyof typeof THUMBS, level: number, list?: Throw[]) => {
    const c: Record<string, number> = {}; let off = 0;
    for (let n = 0; n < N; n++) { const s = ball(n, m, THUMBS[t], level, list); c[s.end?.kind ?? "none"] = (c[s.end?.kind ?? "none"] ?? 0) + 1; if (m === "alone" && s.free.events.some((e) => /:(bobble|off)$/.test(e))) off++; }
    const k = (x: string) => Math.round(((c[x] ?? 0) * 200) / N);
    console.log(`${name.padEnd(12)} ${t.padEnd(8)} caught ${String(k("caught") + k("saved")).padStart(3)} (juggled ${k("saved")}) | picked ${k("picked")} knocked ${k("knocked")} dropped ${k("dropped")} missed ${k("missed")}${off ? ` BOUNCES ${off}` : ""}`);
  };
  for (const t of ["good", "first"] as const) line("alone", "alone", t, 0.5), line("dives", "alone", t, 0.5, DIVES);
  for (const l of [0.1, 0.5, 0.9]) for (const t of ["perfect", "good", "first"] as const) line(`corner ${l}`, "covered", t, l);
}
