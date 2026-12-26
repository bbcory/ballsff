// Basketball career's first high school games, the same ones every way they can be played: simmed, just the moments, and by hand with modeled thumbs.
//   bun scripts/gameday/first-week.ts <POS> <careers> [way,way]     ways: sim, moments, poor, average, good (career's own thumb), slow, ordinary, sharp (the arcade game's)
// A tiredness line for each: how many minutes of his shift had gone when his legs did.
import { overall } from "@/lib/career/nba/world/ratings";
import { CareerGame } from "@/lib/career/nba/engine/game";
import { Thumb } from "@/lib/career/nba/engine/thumb";
import { hsAsk } from "@/lib/career/nba/world/hs";
import { simGame } from "@/lib/career/nba/world/sim";
import { begin, testKit } from "@/lib/career/nba/world/testkit";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
/** Somebody's very first game: looks for half a second before he does anything, runs at his man, mashes moves, throws it to nobody in particular, and lets go of the ball when he lets go. */
class Beginner {
  private next = 0; private rel = -1;
  /** `slow` = he takes this many steps longer over everything (somebody who stands there with the ball and thinks). */
  constructor(readonly s: any, readonly rng: any, readonly slow = 0) {}
  press() {
    const s = this.s, me = s.me(), t = s.career.team; if (!me || s.phase === "final") return;
    if (me.shot && me.shot.rel < 0 && !me.shot.auto) { if (this.rel < 0) this.rel = Math.max(3, me.shot.ideal + Math.round(this.rng.normal() * 9)); if (me.shot.t >= this.rel) (s.shootUp(t), (this.rel = -1)); return; }
    this.rel = -1; const has = s.ball.state === "held" && s.ball.holder === me.i;
    if (s.phase === "ft") { if (has && s.ft && s.ft.wait === 0 && me.act === "idle") s.shootDown(t); return; }
    if (s.phase !== "live" || s.n < this.next) return;
    this.next = s.n + 22 + this.slow + this.rng.int(24 + this.slow); const u = this.rng.next(), a = this.rng.next() * 6.283;
    if (me.side === 1) { s.stick(t, 0, 0); if (u < 0.25) s.steal(t); else if (u < 0.4) s.contest(t); return; }
    if (s.loose()) return s.shootDown(t);
    const [dx, dy] = [25 - me.x, 5.25 - me.y], l = Math.hypot(dx, dy) || 1; if (!has) { s.stick(t, (dx / l) * 0.6 + Math.cos(a) * 0.4, (dy / l) * 0.6 + Math.sin(a) * 0.4); if (u < 0.4) s.call(t, 0); return; }
    s.stick(t, dx / l, dy / l);
    if (l < 7 || (l < 24 && u < 0.16)) s.shootDown(t); else if (u < 0.36) { const m = this.rng.pick(s.side(0).filter((x: any) => x !== me)); s.pass(t, m.i); } else if (u < 0.75) { s.dribble(t); this.next = s.n + 8 + this.slow; }
  }
}
const [pos = "SG", N = "20", only = ""] = process.argv.slice(2), k = testKit();
const WAYS = (only || "sim,moments,beginner,poor,average,good,slow,ordinary,sharp").split(",");
const T: Record<string, Record<string, number>> = {}; const add = (w: string, m: string, v: number) => ((T[w] ??= {})[m] = (T[w]![m] ?? 0) + v);
let ovr = 0, sta = 0;
for (let seed = 1; seed <= Number(N); seed++) {
  const s = begin(k, { seed: seed * 31, pos: pos as any, build: seed % 6 });
  (s.player as any).open = true; if (process.env["STA"]) s.player.now["sta"] = Number(process.env["STA"]); ovr += overall(s.player); sta += s.player.now["sta"]!;
  for (const w of WAYS) {
    const ask = hsAsk(s.world as any, s.player, 0, w === "sim" ? "sim" : w === "moments" ? "moments" : "full", true);
    let r: any;
    if (w === "sim") r = simGame(ask);
    else {
      const g = new CareerGame(ask, { ease: 0.3, cpu: 0, arcade: true, shifts: true, flow: true, plays: true, stunts: true } as any), rng = makeRng(seed + 5);
      const own = { poor: 0.25, average: 0.6, moments: 0.6, good: 0.9 }[w];
      while (g.carry()) {
        const h = g.hoop as any, t: any = w === "beginner" ? new Beginner(h, rng) : w === "stands" ? new Beginner(h, rng, 150) : w === "stands3" ? new Beginner(h, rng, 90) : own !== undefined ? new Thumb(h, rng, own) : new WholeThumb(h, h.career.team, rng, (w === "slow" ? "slower" : w) as any, "ordinary");
        let from = h.gclock, q = h.q, seen = 0, on = 0; add(w, "shifts", 1);
        for (let i = 0; i < 60 * 60 * 9; i++) {
          const c0 = h.gclock; t.press(); const over = g.tick(); const me = h.me(); if (h.q === q) on += Math.max(0, c0 - h.gclock); q = h.q;
          for (; seen < h.events.length; seen++) { const e = h.events[seen]; if (e.k === "tired") add(w, "tiredShifts", 1), add(w, "tiredAt", on / 3600); if (me && e.k === "steal" && e.e === me.i) add(w, e.how === "pass" ? "passed away" : "stripped", 1); if (me && e.k === "charge" && e.e === me.i) add(w, "charged", 1); if (e.k === "clock") add(w, "clock", 1); }
          if (over) break;
        }
        add(w, "shiftMin", on / 3600); void from; g.settle();
      }
      r = g.result();
    }
    add(w, "n", 1); for (const m of ["min", "pts", "fga", "fgm", "ast", "tov", "reb", "stl"]) add(w, m, r.stats[m] ?? 0); add(w, "grade", r.grade); add(w, "won", r.won ? 1 : 0); add(w, "us", r.score[0]); add(w, "them", r.score[1]);
  }
}
console.log(`${pos}, overall ${(ovr / +N).toFixed(0)}, stamina ${(sta / +N).toFixed(0)}, ${N} careers`);
for (const [w, x] of Object.entries(T)) { const a = (m: string, d = 1) => ((x[m] ?? 0) / x["n"]!).toFixed(d); console.log(`${w.padEnd(9)} ${a("min", 0)} min  ${a("pts")} pts on ${a("fga")} (${Math.round((100 * x["fgm"]!) / (x["fga"] || 1))}%)  ${a("ast")} ast  ${a("reb")} reb  ${a("tov")} tov [stripped ${a("stripped")}, passed away ${a("passed away")}, charged ${a("charged")}, team's clock and out of bounds ${a("clock")}]  grade ${a("grade", 0)}  won ${Math.round(100 * x["won"]! / x["n"]!)}%  ${a("us", 0)}-${a("them", 0)}${x["shifts"] ? `  · ${a("shifts")} shifts of ${(x["shiftMin"]! / x["shifts"]!).toFixed(1)} min, legs gone in ${x["tiredShifts"] ?? 0} of ${x["shifts"]}, after ${((x["tiredAt"] ?? 0) / (x["tiredShifts"] || 1)).toFixed(1)} min` : ""}`); }
