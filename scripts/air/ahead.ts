/** Two phones: one man run ahead from his own thumb, with nothing of the world but its edges and the feel. How far from where the game has him then?   bun scripts/air/ahead.ts */
import { type Air, legs, type Man, newAir } from "../../src/lib/rebuild/play/air";
import type { AirPractice } from "../../src/lib/rebuild/play/air-practice";
import type { Feel } from "../../src/lib/rebuild/play/feel";
import { THUMBS } from "./goals";
import { run } from "./on";
/** Yards off after `steps`, by what happened in them: on his feet with nobody touching him, bumped or brought, or in the air (without the press being known). */
export function ahead(f: Feel, steps: number, level = 0.5) {
  const off: Record<"feet" | "touched" | "pressed", number[]> = { feet: [], touched: [], pressed: [] };
  run(30, 3, 0, THUMBS.good, level, undefined, (s: AirPractice) => {
    if (s.feel !== f) s.feel = f;
    const now = going.get(s) ?? going.set(s, []).get(s)!, m = s.me;
    for (const g of now) {
      g.man.stick = [...m.stick];
      if (m.leap || m.down > 0) g.air = true;
      // (Brought down, over the line, or in the beat after a play, which two phones never have: the rules have him stand still at once.)
      if (m.slide || s.carry?.over || s.beating || s.free.men.some((x) => x !== m && Math.hypot(x.x - m.x, x.y - m.y) < 1)) g.hit = true;
      legs(g.w, g.man, 1 / 60);
      g.w.t += 1 / 60;
      if (++g.n >= steps) off[g.air ? "pressed" : g.hit ? "touched" : "feet"].push(Math.hypot(g.man.x - m.x, g.man.y - m.y));
    }
    going.set(s, now.filter((g) => g.n < steps));
    if (!m.leap && m.down <= 0 && !m.slide && Math.round(s.t * 60) % 7 === 0) {
      const { left, right, near, far } = s.free, man: Man = { ...m, stick: [...m.stick], leap: null, ground: null, slide: null, lift: null, contact: null, steer: null }, w = newAir([man], { left, right, near, far });
      if (s.free.feel) w.feel = s.free.feel;
      w.t = s.free.t;
      going.get(s)!.push({ w, man, n: 0, hit: false, air: false });
    }
  });
  return off;
}
const going = new Map<AirPractice, { w: Air; man: Man; n: number; hit: boolean; air: boolean }[]>();
if (import.meta.main) for (const f of ["A", "B", "C"] as const) for (const n of [10, 15]) {
  const o = ahead(f, n);
  console.log(f, `${n} steps ahead |`, Object.entries(o).map(([k, a]) => (a.sort((p, q) => p - q), `${k}: ${a.length} times, half ${a[a.length >> 1]?.toFixed(3)}, 19 in 20 ${a[Math.floor(a.length * 0.95)]?.toFixed(3)}, most ${a[a.length - 1]?.toFixed(3)}`)).join(" | "));
}
