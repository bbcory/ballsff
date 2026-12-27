/** TWO ON TWO, the person is the quarterback: a good, an average and a random thumb.   bun scripts/air/two-qb.ts [drives] */
import { makeRng } from "../../src/lib/games/rng";
import { driveAfter, hardOf, newDrive, twoOnTwo, type Drive } from "../../src/lib/park/football/two/drive";
import { setParkField } from "../../src/lib/park/field";
import { YouThrow } from "../../src/lib/rebuild/play/you-throw";
import { L, play } from "./feel";
import { down, type Who } from "./two";
/** `sees`: how late he sees that somebody is open; `needs`: how open he wants him, `waits`: so long at most; `steps`: does he step aside when the rusher throws himself at him, and how late. */
const PASSERS = { good: { sees: 0.25, needs: 2.6, waits: 4.6, steps: 0.85, late: 0.13 }, average: { sees: 0.45, needs: 2, waits: 3.4, steps: 0.5, late: 0.26 }, random: { sees: 0, needs: 0, waits: 2.5, steps: 0, late: 0 }, first: { sees: 1, needs: 2.7, waits: 6, steps: 0.35, late: 0.32 } } as const;
export function qbDown(s: YouThrow, who: Who | "first", seed: number, each?: (s: YouThrow) => void) {
  const r = makeRng(seed * 23 + 9), spread = makeRng(seed * 41 + 7), of = PASSERS[who], vary = who === "random" ? 0 : 1,
    // (Nobody is a machine: every play a little sooner or later, a little bolder or shyer, round the same average.)
    P = { ...of, sees: Math.max(0.12, of.sees * (1 + spread.normal() * 0.35 * vary)), needs: of.needs + spread.normal() * 0.35 * vary, waits: of.waits + spread.normal() * 0.7 * vary }, film: { l: number; r: number }[] = [], when = 0.6 + r.next() * 3;
  let step = -9, to = 1, dives = 0, till = 0, wild: [number, number] = [0, 0];
  s.snap();
  for (let i = 0; i < 60 * 12 && s.gone0 && !s.end; i++) {
    const y = s.you, k = s.rushMan, both = [s.man("left"), s.man("right")] as const;
    film.push({ l: s.freeBy(both[0]), r: s.freeBy(both[1]) });
    if (who === "random") {
      if (s.t > till) (till = s.t + 0.3 + r.next() * 0.5), (wild = [r.next() * 2 - 1, r.next() * 1.4 - 0.8]);
      s.run(...wild);
      if (s.t > when) s.throwTo2(r.next() < 0.5 ? "left" : "right", r.next() < 0.5);
    } else {
      const n = s.free.events.filter((e) => e === `lunge:${k.id}`).length;
      if (n > dives) (dives = n), r.next() < P.steps && ((step = s.t + P.late + r.next() * 0.08), (to = y.x < 12 ? 1 : y.x > 41 ? -1 : k.x > y.x ? -1 : 1));
      // Back a little at first; then he stands, and gives ground to the side as the man comes near.
      s.run(s.t >= step && s.t < step + 0.4 ? to : 0, s.t >= step && s.t < step + 0.4 ? -0.25 : s.t < 1 ? -0.55 : 0);
      const f = film[Math.max(0, film.length - 1 - Math.round(P.sees * 60))]!, best = f.l >= f.r ? "left" : "right", g = Math.max(f.l, f.r), m = s.man(best);
      if (s.t > 0.7 && (g > P.needs || s.t > P.waits)) s.throwTo2(best, g < 3.4 || m.y - y.y > 24);
    }
    s.step(); each?.(s);
  }
  return down(s, who === "first" ? "average" : who, seed, each as never) as YouThrow;
}
export function qbDrives(who: Who | "first", n: number, row = 0) {
  setParkField("lot");
  const downs: YouThrow[] = [], ends: Drive[] = [];
  for (let k = 0; k < n; k++) {
    let d: Drive = { ...newDrive(null, row), n: k };
    for (let i = 0; !d.over && i < 6; i++) {
      const s = qbDown(twoOnTwo({ off: L[0]!, def: L[1]!, play, rng: makeRng(k * 97 + d.down * 13 + 3) }, d, "B", "throw") as YouThrow, who, k * 7 + d.down);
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
/** One person who plays on, `n` drives: his row goes on as in the game. */
export function qbRun(who: Who | "first", n: number, fixed: number | null = null, seed = 0) {
  setParkField("lot");
  const downs: { s: YouThrow; step: number }[] = [], ends: Drive[] = [];
  let d = newDrive();
  for (let k = 0; k < n; k++) {
    if (fixed !== null) d = { ...d, n: d.n + 1, row: fixed };
    for (let i = 0; !d.over && i < 6; i++) {
      const s = qbDown(twoOnTwo({ off: L[0]!, def: L[1]!, play, rng: makeRng(seed + k * 97 + d.down * 13 + 3) }, d, "B", "throw") as YouThrow, who, seed + k * 7 + d.down);
      downs.push({ s, step: hardOf(d) });
      const a = driveAfter(d, s);
      if (!a) { console.log("NOT OVER", k, d.down, s.t, s.end, s.carry); break; }
      d = a;
    }
    ends.push(d);
    // (Ten drives a visit; the row stays on his phone.)
    d = (k + 1) % 10 ? newDrive(d) : newDrive(null, newDrive(d).row ?? 0);
  }
  setParkField(null);
  return { downs: downs.map((q) => q.s), ends };
}
if (import.meta.main) {
  const goneAt = (s: YouThrow) => (s as unknown as { gone: number }).gone;
  const N = Number(process.argv[2]) || 100, pc = (n: number, of: number) => Math.round((100 * n) / Math.max(1, of));
  for (const who of ["first", "good", "average", "random"] as const) for (const fixed of [null, 0, 1, 2, 3]) {
    const { downs: o, ends } = qbRun(who, N, fixed), sack = o.filter((s) => s.kept && s.passer.does === "down"), thrown = o.filter((s) => !s.kept), has = (...k: string[]) => thrown.filter((s) => k.includes(s.end?.kind ?? "")), picks = has("picked");
    console.log(who.padEnd(8), fixed === null ? "as it goes" : `step ${fixed + 1}    `, `won ${pc(ends.filter((d) => d.over === "touchdown").length, ends.length)} of 100 | plays ${o.length}: sacked ${pc(sack.length, o.length)}, picked ${pc(picks.length, o.length)}, caught ${pc(has("caught", "saved").length, thrown.length)}, knocked ${pc(has("knocked").length, thrown.length)} | gone at ${(thrown.reduce((a, s) => a + goneAt(s), 0) / Math.max(1, thrown.length)).toFixed(1)}, sacked at ${(sack.reduce((a, s) => a + goneAt(s), 0) / Math.max(1, sack.length)).toFixed(1)}`);
  }
}
