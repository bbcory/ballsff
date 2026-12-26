/** After the catch (B and C): how long he runs, how it ends, how good the jumps were.   bun scripts/air/run-on.ts */
import type { AirEnd, AirPractice, AirRun } from "../../src/lib/rebuild/play/air-practice";
import type { Feel } from "../../src/lib/rebuild/play/feel";
import { THUMBS } from "./goals";
import { run } from "./on";
/** `wiggles`: he cuts every so often instead of running straight on. */
export function runOn(f: Feel, level: number, wiggles: boolean, balls = 40, seeds = [1, 2, 3], alone = 0) {
  const runs: AirRun[] = [], ends: AirEnd[] = [];
  let slow = 0, jump = 0, cut: { of: AirRun | null; at: number; way: number } = { of: null, at: -1, way: 0 };
  for (const seed of seeds) {
    let had: AirRun | null = null, end: AirEnd | null = null;
    const o = run(balls, seed, alone ? balls : 0, THUMBS.good, level, undefined, (s: AirPractice) => {
      if (s.feel !== f) s.feel = f;
      if (s.end && s.end !== end) ends.push((end = s.end));
      if (s.carry && s.carry !== had && s.carry.over) runs.push((had = s.carry)), (slow = Math.max(slow, s.carry.overAt - s.carry.at));
    }, (s) => {
      if (!wiggles || !s.carry || s.carry.over) return false;
      const m = s.me, at = (x: { x: number; y: number }) => Math.hypot(x.x - m.x, x.y - m.y), c = [...(s as unknown as { corners: { x: number; y: number }[] }).corners].filter((x) => (x.y - m.y) * s.way > -0.5).sort((p, q) => at(p) - at(q))[0];
      // (Straight at him; this near one hard cut to the side with more field, then up the field again.)
      if (cut.of !== s.carry) cut = { of: s.carry, at: -1, way: 0 };
      if (c && cut.at < 0 && at(c) < 4) cut = { of: s.carry, at: s.t, way: m.x < 12 ? 1 : m.x > 41 ? -1 : c.x > m.x ? -1 : 1 };
      const cuts = cut.at >= 0 && s.t - cut.at < 0.3;
      if (cut.at >= 0 && s.t - cut.at > 0.8) cut.at = -1;
      s.run(cuts ? cut.way : 0, cuts ? 0.15 * s.way : s.way);
      return true;
    });
    jump = Math.max(jump, o.jump);
  }
  return { runs, ends, slow, jump };
}
if (import.meta.main) for (const f of ["B", "C"] as const) for (const level of [0.1, 0.5, 0.9]) for (const w of [false, true]) {
  const o = runOn(f, level, w), by: Record<string, number> = {}, t: Record<string, number> = {}, y = o.runs.map((r) => r.yards).sort((a, b) => a - b), s = o.runs.map((r) => r.overAt - r.at).sort((a, b) => a - b), n = o.ends.filter((e) => e.kind === "caught").length;
  for (const r of o.runs) by[r.over!] = (by[r.over!] ?? 0) + 1;
  for (const e of o.ends) t[`${e.timed}${e.kind === "caught" ? "" : " (no catch)"}`] = (t[`${e.timed}${e.kind === "caught" ? "" : " (no catch)"}`] ?? 0) + 1;
  console.log(f, level, w ? "cuts" : "straight", `| ${n} caught, over a man ${o.ends.filter((e) => e.over).length} |`, JSON.stringify(by), `| yards ${[0.25, 0.5, 0.9].map((p) => y[Math.floor(p * (y.length - 1))]?.toFixed(0)).join(" / ")} | seconds ${[0.5, 0.9, 1].map((p) => s[Math.floor(p * (s.length - 1))]?.toFixed(1)).join(" / ")} | farthest step ${o.jump.toFixed(2)}`, w ? "" : JSON.stringify(t));
}
