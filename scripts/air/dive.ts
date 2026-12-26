/** Free football: DIVE and You cover, measured.   bun scripts/air/dive.ts   How often a low ball is got when he runs at it, comes short, stands on the spot, or stands a stride behind it; and what a corner stops by how near he is. */
import { one } from "./feel";
const at = [0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0];
console.log("low ball, pressed this long before it is due: how many of 20 he got");
for (const [name, short] of [["running at it", 0.35], ["a yard short", 1.2], ["two yards short", 2.2], ["standing on the spot", -0.4], ["past it", -1.4]] as const)
  console.log(name.padEnd(22), at.map((p) => { let n = 0; for (let i = 0; i < 20; i++) { const s = one("alone", "low", i + 1, p, short); if (s.end?.kind === "caught" || s.end?.kind === "saved") n++; } return `${p}:${n}`; }).join("  "));
const B: Record<string, number[]> = {};
for (const kind of ["deep", "fade", "shoulder", "short"] as const) for (let i = 0; i < 60; i++) for (const p of [0.45, 0.35, 0.25]) {
  let near = 9;
  const s = one("corner", kind, i + 1, p, 0.35, 0.5, (x) => { const b = x.free.ball; if (b && !x.end && Math.abs(b.aim.t - x.free.t - 0.36) < 0.01) near = Math.hypot(x.me.x - b.aim.x, x.me.y - b.aim.y); });
  const k = `${near < 1.5 ? "a: under it (1.5 yd)" : near < 3 ? "b: a stride or two (3)" : near < 5 ? "c: 3 to 5 away" : "d: farther"} pressed ${p}`, r = (B[k] ??= [0, 0, 0]);
  r[0]!++;
  if (s.end?.kind === "picked") r[1]!++;
  else if (s.end && s.end.kind !== "caught" && s.end.kind !== "saved") r[2]!++;
}
console.log("\nyou cover: where he was as he should go up, and what came of it");
for (const k of Object.keys(B).sort()) console.log(k.padEnd(40), `${B[k]![0]} balls, picked ${Math.round((100 * B[k]![1]!) / B[k]![0]!)}%, away ${Math.round((100 * B[k]![2]!) / B[k]![0]!)}%`);
// The way a careful thumb does it: jogs, runs to the ring, stands on it and waits.
import { makeRng } from "../../src/lib/games/rng";
import { AirPractice } from "../../src/lib/rebuild/play/air-practice";
import { L, play } from "./feel";
console.log("\nlow ball, jogging, then standing on the ring and waiting for it");
for (const jog of [0.3, 0.7, 1]) console.log(`before the throw at ${jog}`.padEnd(22), at.map((p) => {
  let n = 0; const speed: number[] = [];
  for (let i = 0; i < 20; i++) {
    const s = new AirPractice({ off: L[0]!, def: L[1]!, play, los: 25, rng: makeRng(i + 1) }, "alone", "low", i % 2 ? 1 : -1);
    s.snap();
    for (let k = 0, up = false; k < 600 && !s.end; k++) {
      const b = s.free.ball, m = s.me;
      if (!b) s.run(0, jog);
      else { const dx = b.aim.x - m.x, dy = b.aim.y - m.y, d = Math.hypot(dx, dy), g = d < 0.2 ? 0 : Math.min(1, d / 1.2) / d; s.run(dx * g, dy * g); if (!up && b.aim.t - s.free.t <= p) (up = true), speed.push(Math.hypot(m.vx, m.vy)), s.press("dive"); }
      s.step();
    }
    if (s.end?.kind === "caught" || s.end?.kind === "saved") n++;
  }
  return `${p}:${n}`;
}).join("  "));
console.log("\nyou cover, by how good the receiver is (pressed 0.42 before, a thumb 0.06 off)");
for (const level of [0, 0.1, 0.25, 0.5, 0.75, 0.9]) { const r = { picked: 0, away: 0 }, N = 240; for (let i = 0; i < N; i++) { const q = makeRng(i * 5 + 3), s = one("corner", (["deep", "fade", "shoulder", "short"] as const)[i % 4]!, i + 1, 0.42 + q.normal() * 0.06, 0.35, level); if (s.end?.kind === "picked") r.picked++; else if (s.end && !["caught", "saved"].includes(s.end.kind)) r.away++; } console.log(`level ${level}: picked ${Math.round((100 * r.picked) / N)}%, away ${Math.round((100 * r.away) / N)}%`); }
