/** TWO ON TWO, the person covers: a good, an average and a random thumb.   bun scripts/air/two-cover.ts [drives] */
import { makeRng } from "../../src/lib/games/rng";
import { driveAfter, newDrive, twoOnTwo, type Drive } from "../../src/lib/park/football/two/drive";
import { setParkField } from "../../src/lib/park/field";
import { YouCover } from "../../src/lib/rebuild/play/you-cover";
import type { Who } from "./two";
import { L, play } from "./feel";
/** `sees`: how late he sees what his man does; `reads`: does he read the wind-up and go for the other one's ball; how exact his press and his place are. */
const COVER = { good: { sees: 0.24, reads: true, sd: 0.05, off: 0.3 }, average: { sees: 0.38, reads: false, sd: 0.1, off: 0.7 }, random: { sees: 0, reads: false, sd: 0.3, off: 3 }, away: { sees: 0.24, reads: true, sd: 0.05, off: 0.3 } } as const;
export function coverDown(s: YouCover, who: Who | "away", seed: number, each?: (s: YouCover) => void) {
  const T = COVER[who], r = makeRng(seed * 29 + 3), press = 0.25 + r.normal() * T.sd, ox = r.normal() * T.off, seen: { t: number; x: number; y: number; vx: number; vy: number }[] = [];
  let up = false, till = 0, wild: [number, number] = [0, 0];
  s.snap();
  for (let i = 0; i < 60 * 20 && !(s.end && s.ready); i++) {
    const m = s.me, h = s.his, b = s.free.ball, w = s.wr;
    const of = s.carry ? w : h;
    seen.push({ t: s.t, x: of.x, y: of.y, vx: of.vx, vy: of.vy });
    const o = seen.find((q) => q.t >= s.t - T.sees) ?? seen[0]!, to = (x: number, y: number) => { const dx = x - m.x, dy = y - m.y, d = Math.hypot(dx, dy); d < 0.25 ? s.run(0, 0) : s.run(dx / d, dy / d); };
    if (who === "random") {
      if (s.t > till) (till = s.t + 0.25 + r.next() * 0.5), (wild = [r.next() * 2 - 1, r.next() * 2 - 1]);
      s.run(...wild);
      if (!up && s.flying && b && b.aim.t - s.free.t < 0.1 + r.next() * 0.9) (up = true), s.press("jump");
    } else if (s.carry && !s.carry.over) {
      const d = Math.hypot(w.x - m.x, w.y - m.y), lead = T.sees + Math.min(0.8, d / 11);
      to(o.x + o.vx * lead, o.y + o.vy * lead);
      if (d < 1.8 && s.t - s.carry.at > 0.3 && !m.leap) s.press("dive");
    } else if (s.flying && b && !b.loose && (w === h || (T.reads && Math.hypot(b.aim.x - m.x, b.aim.y - m.y) / m.top < b.aim.t - s.free.t + 0.35))) {
      const left = b.aim.t - s.free.t;
      if (!m.leap) to(b.aim.x + ox, b.aim.y - 0.6);
      if (!up && left <= press && b.aim.z > m.tall * 0.86) (up = true), s.press("jump");
    } else if (who === "away" && s.gone0 && s.t > 0.6) to(s.mate.x, s.mate.y + 1);
    else if (!s.end) to(o.x + o.vx * (T.sees + 0.1), o.y + o.vy * (T.sees + 0.1) + 0.7);
    else s.run(0, 0);
    s.step(); each?.(s);
  }
  return s;
}
export function coverDrives(who: Who | "away", n: number) {
  setParkField("lot");
  const downs: YouCover[] = [], ends: Drive[] = [];
  for (let k = 0; k < n; k++) {
    let d: Drive = { ...newDrive(), n: k };
    for (let i = 0; !d.over && i < 6; i++) {
      const s = coverDown(twoOnTwo({ off: L[0]!, def: L[1]!, play, rng: makeRng(k * 97 + d.down * 13 + 3) }, d, "B", "cover") as YouCover, who, k * 7 + d.down);
      downs.push(s);
      const a = driveAfter(d, s);
      if (!a) { console.log("NOT OVER", k, d.down, s.t.toFixed(1), s.end, s.carry); break; }
      d = a;
    }
    ends.push(d);
  }
  setParkField(null);
  return { downs, ends };
}
if (import.meta.main) {
  const N = Number(process.argv[2]) || 80, pc = (n: number, of: number) => Math.round((100 * n) / Math.max(1, of));
  for (const who of ["good", "average", "random", "away"] as const) {
    const { downs: o, ends } = coverDrives(who, N), mine = o.filter((s) => s.wr === s.his && !s.thrownAway), other = o.filter((s) => s.wr !== s.his && !s.thrownAway), k = (a: YouCover[], ...w: string[]) => pc(a.filter((s) => w.includes(s.end?.kind ?? "")).length, a.length);
    console.log(who.padEnd(8), `kept them out ${pc(ends.filter((d) => d.over !== "touchdown").length, ends.length)} of 100 (picked ${pc(ends.filter((d) => d.over === "picked").length, ends.length)}) | to his man ${pc(mine.length, o.length)}: caught ${k(mine, "caught", "saved")} knocked ${k(mine, "knocked")} picked ${k(mine, "picked")} | to the other ${pc(other.length, o.length)}: caught ${k(other, "caught", "saved")} knocked ${k(other, "knocked")} picked ${k(other, "picked")} | away ${pc(o.filter((s) => s.thrownAway).length, o.length)}`);
  }
}
