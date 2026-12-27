/** The moves after the catch: the right answer, the wrong one, and just pressing.   bun scripts/air/moves.ts [balls] */
import { makeRng } from "../../src/lib/games/rng";
import type { AirPractice } from "../../src/lib/rebuild/play/air-practice";
import { duel } from "./run-on";
import type { Feel } from "../../src/lib/rebuild/play/feel";
/** What he does in the run (the catch is the good thumb's). `at`: seconds after the lunge begins; exact to `sd`. */
export const ANSWERS = ["straight", "cut", "hurdle", "stiff", "read", "beginner", "wrong", "mash jump", "mash cuts", "mash all", "lean", "wiggle"] as const;
export type Answer = (typeof ANSWERS)[number];
export interface Ran { td: boolean; over: string; moves: { kind: string; won: boolean | null }[]; lows: number }
export function runs(f: Feel, how: Answer, n: number, levels: readonly number[] = [0.2, 0.5, 0.9]): Ran[] {
  const out: Ran[] = [];
  for (const level of levels) {
    let of: AirPractice | null = null, saw = 0, act: { at: number; what: "cut" | "hurdle" | "stiff" } | null = null, to = 1, lean = 1, last: unknown = null, r = makeRng(1), k = 0, till = 0, side = 1, moves: Ran["moves"] = [], lows = 0, told = false;
    duel(f, level, "good", "straight", n, "covered", undefined, (s) => {
      if (of !== s) (of = s), (saw = s.free.events.length), (act = null), (last = null), (r = makeRng(++k * 17 + 3)), (till = 0), (moves = []), (lows = 0), (told = false);
      const c = s.carry, m = s.me, d = s.cb!;
      if (!c || m.leap && s.move?.kind !== "hurdle") return void (saw = s.free.events.length);
      if (s.move && s.move !== last) { const before = last as { at: number } | null; last = s.move; if (before && before.at === s.move.at) moves[moves.length - 1] = s.move; else moves.push(s.move); }
      if (c.over) { if (!told) out.push({ td: c.over === "touchdown", over: c.over, moves, lows }); return void (told = true); }
      for (; saw < s.free.events.length; saw++) {
        const e = s.free.events[saw]!;
        if (!e.startsWith("lunge:")) continue;
        const low = e.endsWith(":low");
        if (low) lows++;
        // (A beginner sees it later, and takes one for the other now and then.)
        const good = how !== "beginner", right = low ? "hurdle" : "cut", x = r.next(), what = how === "cut" || how === "hurdle" || how === "stiff" ? how : how === "wrong" ? (low ? "stiff" : "hurdle") : how === "read" ? right : how === "beginner" ? (x < 0.65 ? right : x < 0.85 ? (low ? "cut" : "hurdle") : null) : null;
        if (what) act = { at: s.t + (what === "stiff" ? 0.16 : good ? 0.28 : 0.38) + r.normal() * (good ? 0.04 : 0.1), what: what as "cut" };
        lean = d.x > m.x ? 1 : -1;
        to = m.x < 9 ? 1 : m.x > 44 ? -1 : d.x > m.x ? -1 : 1;
      }
      let [x, y] = [0, 1];
      if (act && s.t >= act.at) {
        if (act.what === "hurdle") s.press("jump"), (act = null);
        else if (act.what === "cut") ([x, y] = [to, 0.2]), s.t > act.at + 0.24 && (act = null);
        else ([x, y] = [lean * 0.62, 0.78]), s.t > act.at + 0.4 && (act = null);
      }
      if (how === "mash jump" || how === "mash all") if (s.tick % 6 === 0) s.press("jump");
      if (how === "mash cuts" || how === "mash all") { if (s.t > till) (till = s.t + 0.16), (side = -side); [x, y] = [side, 0.15]; }
      if (how === "wiggle") { if (s.t > till) (till = s.t + 0.3), (side = -side); [x, y] = [side * 0.6, 0.8]; }
      if (how === "lean") [x, y] = [d.x > m.x ? 0.62 : -0.62, 0.78];
      if (m.x < 2.5) x = Math.max(x, 0.2); if (m.x > 50.8) x = Math.min(x, -0.2);
      // (`duel` steers him straight on by itself: from the catch on it is this one that does.)
      (s as { run: unknown }).run = () => undefined;
      m.asks = 0;
      m.stick = [x, y];
    });
  }
  return out;
}
if (import.meta.main) {
  const N = Number(process.argv[2]) || 120, pc = (a: readonly Ran[], is: (x: Ran) => boolean) => Math.round((100 * a.filter(is).length) / Math.max(1, a.length));
  for (const f of ["B", "C"] as const) for (const how of ANSWERS) {
    const o = runs(f, how, N).filter((x) => x.over !== "down"), won = (k: string) => (o.reduce((n, x) => n + x.moves.filter((m) => m.kind === k && m.won).length, 0) / o.length).toFixed(2), all = (k: string) => (o.reduce((n, x) => n + x.moves.filter((m) => m.kind === k).length, 0) / o.length).toFixed(2);
    console.log(f, how.padEnd(10), `touchdown ${pc(o, (x) => x.td)} of ${o.length} | a run: low lunges ${(o.reduce((n, x) => n + x.lows, 0) / o.length).toFixed(2)}, juke ${won("juke")}/${all("juke")} spin ${won("spin")}/${all("spin")} hurdle ${won("hurdle")}/${all("hurdle")} stiff ${won("stiff")}/${all("stiff")} stumble ${all("stumble")}`);
  }
}
