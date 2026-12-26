/** Free football in a real down (slice E, step 1), at the Lot: he is the receiver, one ball to him, the whistle at the contact. What becomes of it, by thumb; is it the same twice, and
 *  from its recorded presses; and with air at 0, is nothing of it there.   bun scripts/air/down.ts */
import { makeRng } from "../../src/lib/games/rng";
import { setParkField } from "../../src/lib/park/field";
import { lineupOf, ParkDown } from "../../src/lib/park/football/down";
import { crew } from "../../src/lib/park/football/people";
import { PARK_PLAYS } from "../../src/lib/park/football/plays";
import type { PlaySim } from "../../src/lib/rebuild/play/sim";
import { THROWS } from "../../src/lib/rebuild/play/air-throw";
import { THUMBS } from "./goals";
setParkField("lot");
const T = [lineupOf(crew("a")), lineupOf(crew("b"))], passes = PARK_PLAYS.filter((p) => p.play.kind === "pass");
type Who = keyof typeof THUMBS | "off";
export function down(n: number, who: Who, air = 1, look: "man" | "zone" | "blitz" = "man") {
  const d = new ParkDown({ off: T[0]!, def: T[1]!, play: passes[n % passes.length]!, look, men: 5, count: 2, los: 60, rng: makeRng(n + 1), heat: { o: 0, d: 0 } }), s = d.sim, r = makeRng(n * 31 + 5);
  if (air) s.o.air = air;
  const me = s.at("o", "WR1"), t = who === "off" ? { sd: 0, short: 0.3, off: 0 } : THUMBS[who], press = 0.26 + r.normal() * t.sd, short = t.short + r.normal() * t.off, side = r.normal() * t.off;
  s.takeOff(me.id, 0); s.snap();
  let up = false, jump = 0; const seen: [number, number][] = [];
  for (let i = 0; i < 900 && !s.result; i++) {
    const [x, y] = [me.x, me.y], b = s.free?.ball;
    if (s.phase === "live" && s.t > 1.3 + (n % 3) * 0.3) s.throwTo(me.id, 0, [0, 0], (["touch", "lob", "bullet", "touch"] as const)[n % 4]!);
    if (b && s.free && who !== "off") {
      const left = b.aim.t - s.free.t, dx = b.aim.x + side - me.x, dy = b.aim.y - short - me.y, q = Math.min(1, Math.hypot(dx, dy) / Math.max(0.1, left) / 8.5 + 0.03), dist = Math.hypot(dx, dy) || 1;
      if (dist > 0.12) s.moveMe((dx / dist) * q, (dy / dist) * q); else s.moveMe(0, 0);
      if (!up && left <= press && b.needs !== "feet") (up = true), b.needs === "dive" ? s.leapOut() : s.leapUp();
    }
    d.step();
    jump = Math.max(jump, Math.hypot(me.x - x, me.y - y)); seen.push([me.x, me.y]);
  }
  return { s, me, jump, seen };
}
if (import.meta.main) {
  for (const look of ["man", "zone"] as const) for (const who of ["perfect", "good", "first", "off"] as Who[]) {
    const K: Record<string, number> = {}, Y: number[] = []; let far = 0, air = 0; const kinds = new Set<string>(), by: Record<string, [number, number]> = {};
    for (let n = 0; n < 200; n++) { const { s, jump } = down(n, who, 1, look), r = s.result; const k = r ? (r.kind === "inc" && r.by ? "knocked away" : r.kind) : "NO END"; K[k] = (K[k] ?? 0) + 1; if (r?.kind === "pass") Y.push(r.yards); far = Math.max(far, jump); if (s.free) air++; const t = (s as unknown as { inAir: { thrown: string } | null }).inAir?.thrown; if (t) { kinds.add(t); const b = (by[t] ??= [0, 0]); b[1]++; if (r?.kind === "pass") b[0]++; } }
    Y.sort((a, b) => a - b); console.log(look.padEnd(5), who.padEnd(8), JSON.stringify(K), `| gains ${Y[0]} / ${Y[Y.length >> 1]} / ${Y[Y.length - 1]} yards | ${air} of 200 downs with the Air | throws: ${kinds.size} of ${Object.keys(THROWS).length} | his farthest step ${far.toFixed(2)} yd | caught of 100: ${Object.entries(by).map(([k, [g, m]]) => `${k} ${Math.round((100 * g) / m)}`).join(" ")}`);
  }
  const shot = (s: PlaySim) => JSON.stringify([s.result, s.t, s.ents.map((e) => [e.x, e.y, e.pose]), s.ball, s.events]);
  let same = 0, none = 0; for (let n = 0; n < 60; n++) { if (shot(down(n, "good").s) === shot(down(n, "good").s)) same++; const z = down(n, "good", 0).s; if (!z.free && !z.inputs.some((i) => /^leap/.test(String(i[2]))) && !z.events.some((e) => e.startsWith("air:"))) none++; }
  console.log(`the same twice: ${same} of 60 | at 0 nothing of it: ${none} of 60`);
}
