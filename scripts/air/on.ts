/** The practice as it goes on, ball after ball in one world: does anybody jump from one place to another, how long is it between balls, does everybody get to where he should be.
 *  bun scripts/air/on.ts [show] */
import { makeRng } from "../../src/lib/games/rng";
import { AirPractice, orderOf, practiceLos, THROWS, type Room } from "../../src/lib/rebuild/play/air-practice";
import { L, play } from "./feel";
import { THUMBS } from "./goals";
export function run(balls: number, seed: number, alone: number, thumb = THUMBS.good, level = 0.5, room?: Room, each?: (s: AirPractice, k: number) => void, /** He has the ball and runs: true, the thumb has been dealt with. */ carries?: (s: AirPractice) => boolean) {
  const s = new AirPractice({ off: L[0]!, def: L[1]!, play, los: practiceLos(), rng: makeRng(seed) }, alone ? "alone" : "covered", orderOf(alone ? "alone" : "covered")[0]!, 1, level, room, true), r = makeRng(seed + 99);
  const got: Record<string, number> = {}, gaps: number[] = [], leads: number[] = [];
  let k = 0, jump = 0, worst = "", up = false, press = 0, short = 0, side = 0, was = 0, first = true;
  const roll = () => { const dive = THROWS[s.kind].past || s.kind === "low"; [press, short, side, up, first] = [(dive ? 0.27 : 0.27) + r.normal() * thumb.sd, thumb.short + r.normal() * thumb.off, r.normal() * thumb.off, false, true]; };
  roll();
  s.snap();
  const at = new Map<string, [number, number, number]>();
  while (k < balls && s.t < balls * 12) {
    const m = s.me, b = s.free.ball;
    if (s.flying && b && !b.loose) {
      if (first) (first = false), gaps.push(s.t - was), s.cb && leads.push((s.cb.y - m.y) * s.way);
      const left = b.aim.t - s.free.t, dx = b.aim.x + side - m.x, dy = b.aim.y - short * s.way - m.y, d = Math.hypot(dx, dy), q = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03);
      if (!m.leap) s.run(d < 0.12 ? 0 : (dx / d) * q, d < 0.12 ? 0 : (dy / d) * q);
      if (s.kind !== "chest" && left <= press && !up) (up = true), s.press(THROWS[s.kind].past || s.kind === "low" ? "dive" : "jump");
    } else if (!carries?.(s)) s.thumb(0, 1);
    s.step();
    each?.(s, k);
    for (const e of s.ents) {
      const p = at.get(e.id), z = s.free.men.find((x) => x.id === e.id)?.up ?? 0;
      if (p) { const d = Math.hypot(e.x - p[0], e.y - p[1], z - p[2]); if (d > jump) (jump = d), (worst = `${e.role} ball ${k} ${s.t.toFixed(2)} ${s.kind}`); }
      at.set(e.id, [e.x, e.y, z]);
    }
    if (s.ready) { got[`${s.mode} ${s.end!.kind}`] = (got[`${s.mode} ${s.end!.kind}`] ?? 0) + 1; was = s.t; k++; s.again(orderOf(k < alone ? "alone" : "covered")[k % orderOf(k < alone ? "alone" : "covered").length]!, { mode: k < alone ? "alone" : "covered", level, soon: k + 1 >= alone ? orderOf("covered")[(k + 1) % orderOf("covered").length]! : null }); roll(); }
  }
  return { s, k, got, gaps, leads, jump, worst };
}
if (import.meta.main) for (const [name, room] of [["stadium", undefined], ["small field", { left: 8, right: 45, far: 46 }]] as const) for (const seed of [1, 2]) {
  const o = run(60, seed, 20, THUMBS.good, 0.5, room), q = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return [0, 0.5, 1].map((p) => b[Math.min(b.length - 1, Math.floor(p * b.length))]?.toFixed(1)).join(" / "); };
  console.log(name, o.k, "balls in", o.s.t.toFixed(0), "s | farthest step of anybody", o.jump.toFixed(2), "yd,", o.worst, "| from one ball to the next throw", q(o.gaps.slice(1)), "s | the corner ahead at the throw", q(o.leads), "|", JSON.stringify(o.got));
}
