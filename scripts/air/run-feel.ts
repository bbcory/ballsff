/** The three feels of his running (play/feel.ts): how long from the thumb to him, in the game itself, and what they do to catching and to getting open.   bun scripts/air/run-feel.ts */
import { makeRng } from "../../src/lib/games/rng";
import { AirPractice, practiceLos } from "../../src/lib/rebuild/play/air-practice";
import { PAD, type Feel } from "../../src/lib/rebuild/play/feel";
import { L, play } from "./feel";
import { THUMBS } from "./goals";
import { run } from "./on";
const FEELS: Feel[] = ["A", "B", "C"];
/** Seconds until he does it: nine tenths of the way there. `drift`: yards he still goes the old way. */
export function answers(feel: Feel, was: [number, number], now: [number, number]) {
  const s = new AirPractice({ off: L[0]!, def: L[1]!, play, los: practiceLos(), rng: makeRng(4) }, "alone", "deep", 1, 0.5);
  s.feel = feel;
  s.snap();
  // (Nothing is thrown: only his legs.)
  (s as unknown as { throwAt0: number }).throwAt0 = 99;
  s.me.y = 20;
  for (let i = 0; i < 60; i++) s.run(...was), s.step();
  const m = s.me, [x0, y0, a0] = [m.x, m.y, m.dir], n = Math.hypot(...now), old = Math.hypot(...was);
  let first = -1, done = -1, faced = -1, drift = 0;
  const v0: [number, number] = [m.vx, m.vy];
  for (let i = 1; i < 120; i++) {
    s.run(...now), s.step();
    const top = m.top * (feel === "C" ? 1.1 : 1), off = Math.hypot(m.vx - now[0] * top, m.vy - now[1] * top), turn = n ? Math.abs(Math.atan2(Math.sin(Math.atan2(...now) - m.dir), Math.cos(Math.atan2(...now) - m.dir))) : 0;
    if (first < 0 && Math.hypot(m.vx - v0[0], m.vy - v0[1]) > 0.1) first = i / 60;
    if (done < 0 && off < 0.1 * top) done = i / 60;
    if (faced < 0 && n && turn < 0.2) faced = i / 60;
    if (old) drift = Math.max(drift, ((m.x - x0) * was[0] + (m.y - y0) * was[1]) / old);
  }
  void a0;
  return { first, done, faced, drift };
}
if (import.meta.main) {
  for (const f of FEELS) {
    const go = answers(f, [0, 0], [0, 1]), stop = answers(f, [0, 1], [0, 0]), round = answers(f, [0, 1], [0, -1]), side = answers(f, [0, 1], [1, 0]);
    console.log(`${f}  full speed ${go.done.toFixed(2)} s | stops ${stop.done.toFixed(2)} s, ${stop.drift.toFixed(2)} yd on | right round ${round.done.toFixed(2)} s, ${round.drift.toFixed(2)} yd on, faces it ${round.faced.toFixed(2)} s | square cut ${side.done.toFixed(2)} s, ${side.drift.toFixed(2)} yd on, faces it ${side.faced.toFixed(2)} s | first sign ${go.first.toFixed(3)} s | thumb right round ${PAD[f].rim + PAD[f].full} px`);
  }
  for (const level of [null, 0.1, 0.5, 0.9]) for (const who of ["good", "first"] as const) console.log((level === null ? "alone" : `corner ${level}`).padEnd(11), who.padEnd(6), FEELS.map((f) => {
    let n = 0, got = 0, picked = 0; const T0 = performance.now(); let steps = 0;
    for (const seed of [1, 2, 3, 4]) { let ended: unknown = null; run(60, seed, level === null ? 60 : 0, THUMBS[who], level ?? 0.5, undefined, (s) => { steps++; if (s.feel !== f) s.feel = f; if (!s.end || s.end === ended) return; ended = s.end; n++; if (/caught|saved/.test(s.end.kind)) got++; if (s.end.kind === "picked") picked++; }); }
    return `${f} caught ${Math.round((100 * got) / n)} picked ${Math.round((100 * picked) / n)} (${((performance.now() - T0) / steps * 1000).toFixed(0)} µs a step)`;
  }).join(" | "));
}
