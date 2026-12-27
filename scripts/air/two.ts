/** TWO ON TWO: a good, an average and a random thumb as the receiver.   bun scripts/air/two.ts [drives] */
import { makeRng } from "../../src/lib/games/rng";
import { driveAfter, newDrive, twoOnTwo, type Drive } from "../../src/lib/park/football/two/drive";
import { footballCrew } from "../../src/lib/park/football/brain/men";
import { lineupOf } from "../../src/lib/park/football/down";
import { footballTeam } from "../../src/lib/park/football/teams";
import { pairOf } from "../../src/lib/park/football/two/pairs";
import { TOUGHER } from "../../src/lib/park/football/two/tougher";
import { setParkField } from "../../src/lib/park/field";
import type { Feel } from "../../src/lib/rebuild/play/feel";
import type { Arm, TwoOnTwo } from "../../src/lib/rebuild/play/two-on-two";
import { L, play } from "./feel";
/** `cuts`: how long after his corner has turned to run with him he cuts, `works`: he goes on working to get free; how exact his press is, and his place; how he answers a lunge. */
export const RECEIVERS = {
  good: { hard: true, works: true, sd: 0.05, off: 0.25, at: 0.28, sees: 0.25, cuts: 0.75 },
  average: { hard: false, works: true, sd: 0.1, off: 0.6, at: 0.42, sees: 0.4, cuts: 0.35 },
  random: { hard: false, works: false, sd: 0.3, off: 3, at: 9, sees: 0, cuts: 0 },
} as const;
export type Who = keyof typeof RECEIVERS;
/** The pair he meets with so many touchdowns in a row, lined up as the screen does. */
export const pairLine = (row: number) => lineupOf(footballCrew(footballTeam(pairOf(row).team), 5));
/** Plays one down to its end. */
export function down(s: TwoOnTwo, who: Who, seed: number, each?: (s: TwoOnTwo) => void) {
  const T = RECEIVERS[who], r = makeRng(seed * 41 + 5), press = 0.27 + r.normal() * T.sd, ox = r.normal() * T.off, oy = r.normal() * T.off;
  let leg = 0, up = false, till = 0, wild: [number, number] = [0, 0], cut = -9, to = 1, n = 0, over = 99, last = -9, juke = 0, jukeT = 0;
  s.snap();
  for (let i = 0; i < 60 * 20 && !(s.end && s.ready); i++) {
    const m = s.me, c = s.cb1, b = s.free.ball;
    if (who === "random") {
      if (s.t > till) (till = s.t + 0.25 + r.next() * 0.5), (wild = [r.next() * 2 - 1, r.next() * 2 - 0.7]);
      s.run(...wild);
      if (!up && s.flying && b && b.aim.t - s.free.t < 0.1 + r.next() * 0.9) (up = true), s.press(r.next() < 0.75 ? "jump" : "dive");
    } else if (s.carry && !s.carry.over && s.wr === m) {
      const l = s.free.events.filter((e) => e.startsWith("lunge:")), low = l.at(-1)?.endsWith(":low");
      // (A low one is jumped over, if he tells it.)
      if (l.length > n) (n = l.length), r.next() < T.cuts && (low && r.next() < T.cuts + 0.15 ? (over = s.t + T.at + r.normal() * 0.04) : (cut = s.t + T.at + r.normal() * 0.04), (to = m.x < 9 ? 1 : m.x > 44 ? -1 : s.cb!.x > m.x ? -1 : 1));
      if (s.t >= over) (over = 99), s.press("jump");
      // (And the last man, from the front: a cut as he comes near.)
      const z = s.cb2; if (z.y > m.y - 0.5 && Math.hypot(z.x - m.x, z.y - m.y) < 3.1 && s.t > last + 1 && z.down <= 0) (last = s.t), r.next() < T.cuts && ((cut = s.t + (who === "good" ? 0.02 : 0.1) + Math.abs(r.normal()) * 0.05), (to = m.x < 9 ? 1 : m.x > 44 ? -1 : z.x > m.x ? -1 : 1));
      const now = s.t >= cut && s.t < cut + 0.24;
      s.run(now ? to : m.x < 3 ? 0.3 : m.x > 50 ? -0.3 : 0, now ? 0.2 : 1);
    } else if (s.flying && b && s.wr === m) {
      const left = b.aim.t - s.free.t;
      if (s.t - (s as unknown as { gone: number }).gone > T.sees && !m.leap) { const dx = b.aim.x + ox - m.x, dy = b.aim.y + oy - 0.3 - m.y, d = Math.hypot(dx, dy), go = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03); s.run(d < 0.12 ? 0 : (dx / d) * go, d < 0.12 ? 0 : (dy / d) * go); }
      if (!up && left <= press && b.aim.z > m.tall * 0.86) (up = true), s.press("jump");
    } else if (!s.end && s.wr !== m && s.flying) s.run(0, 0.4);
    else if (!s.end) {
      // His way: along the drawn one. A good one sets his corner up before he breaks (a step the wrong way), breaks hard, and goes on working after its end.
      const way = s.ways.you, p = way[Math.min(leg + 1, way.length - 1)]!, d = Math.hypot(p[0] - m.x, p[1] - m.y);
      if (leg < way.length - 1) {
        if (who === "good" && leg === 0 && d < 2.6 && juke === 0 && way[2]) (juke = -Math.sign(way[2][0] - p[0]) || 1), (jukeT = s.t);
        if (d < 1) leg++;
        const k = who === "average" ? 0.93 : 1, j = juke && s.t - jukeT < 0.22 ? juke : 0;
        s.run(j ? j * 0.8 : ((p[0] - m.x) / (d || 1)) * k, j ? 0.6 : ((p[1] - m.y) / (d || 1)) * k);
      } else if (T.works) {
        // Away from him, another way every now and then.
        if (s.t > till) (till = s.t + (who === "good" ? 0.8 : 1.2) + r.next() * 0.3), (wild = [m.x < 6 ? 1 : m.x > 47 ? -1 : (c.x > m.x ? -1 : 1) * (r.next() < (who === "good" ? 0.85 : 0.6) ? 1 : -1), m.y > 10 ? -0.5 : 0.3]);
        s.run(...wild);
      } else s.run(((p[0] - way[way.length - 2]![0]) > 0 ? 1 : -1) * (m.x > 3 && m.x < 50 ? 0.7 : 0), 0.25);
    } else s.run(0, 0);
    s.step(); each?.(s);
  }
  return s;
}
export function drives(f: Feel, who: Who, n: number, tds = 0, each?: (s: TwoOnTwo) => void, arm: Arm = "calm", /** Touchdowns in a row he comes with. */ row = 0) {
  setParkField("lot");
  const downs: TwoOnTwo[] = [], ends: Drive[] = [];
  for (let k = 0; k < n; k++) {
    let d: Drive = { ...newDrive(null, row, TOUGHER.on), n: k, tds };
    for (let i = 0; !d.over && i < 6; i++) {
      const s = down(Object.assign(twoOnTwo({ off: L[0]!, def: TOUGHER.on ? pairLine(row) : L[1]!, play, rng: makeRng(k * 97 + d.down * 13 + 3) }, d, f), { arm }), who, k * 7 + d.down, each);
      downs.push(s);
      const a = driveAfter(d, s);
      if (!a) { ends.push({ ...d, over: "stopped" }); console.log("NOT OVER", k, d.down, s.t, s.end, s.carry); break; }
      d = a;
    }
    ends.push(d);
  }
  setParkField(null);
  return { downs, ends };
}
export function report(N: number) {
  // How many touchdowns in a row, with the corners getting better: each step of it by itself, and the row that makes.
  TOUGHER.on = true;
  // How soon the ball leaves once a man is open (as far as the passer goes by it), for the four of them.
  for (const arm of ["calm", "loud", "old", "young"] as const) {
    const wait: number[] = []; let covered = 0, all = 0, still = 0, away = 0;
    for (const row of [0, 2, 4]) {
      const since = new Map<object, Map<string, number>>(), told = new Set<object>();
      drives("B", "average", Math.round(N / 3), row, (s) => {
        if (told.has(s) || s.phase === "pre") return;
        const m = since.get(s) ?? since.set(s, new Map()).get(s)!, need = Math.max(0.6, { calm: 2.7, loud: 2.8, old: 2.4, young: 0.7 }[arm] - (pairOf(row).how.trusts ?? 0));
        if (s.gone0) for (const x of [s.me, s.mate]) s.freeBy(x) > need ? m.has(x.id) || m.set(x.id, s.t) : s.passer.throws?.to === x.id || m.delete(x.id);
        else { told.add(s); if (s.thrownAway) return void away++; all++; if (s.freeBy(s.wr) > need - 0.3) still++; const a = m.get(s.wr.id); a === undefined ? covered++ : wait.push(s.t - a); }
      }, arm, row);
    }
    wait.sort((a, b) => a - b);
    console.log(arm.padEnd(6), `open to thrown: middle ${wait[Math.floor(wait.length / 2)]?.toFixed(2)} s, within 0.6 s ${Math.round((100 * wait.filter((x) => x <= 0.6).length) / Math.max(1, wait.length))} of 100, within 0.8 s ${Math.round((100 * wait.filter((x) => x <= 0.8).length) / Math.max(1, wait.length))} | still open as it leaves ${Math.round((100 * still) / Math.max(1, all))} | thrown away ${Math.round((100 * away) / Math.max(1, all + away))}`);
  }
  const ps = (a: number, b: number) => Math.round((100 * a) / Math.max(1, b));
  for (const who of ["good", "average"] as const) console.log(who.padEnd(8), "each pair:", [0, 1, 2, 3, 4].map((row) => { const o = drives("B", who, N, row, undefined, "calm", row).downs, him = o.filter((s) => s.wr === s.me && !s.thrownAway && s.end), t = him.filter((s) => s.end!.timed === "good" || s.end!.timed === "perfect"); return `to him ${ps(him.length, o.length)} (to somebody ${ps(o.filter((s) => !s.thrownAway).length, o.length)}), in time and lost ${ps(t.filter((s) => s.end!.kind === "picked" || s.end!.kind === "knocked").length, t.length)}`; }).join(" | "));
  for (const who of ["good", "average"] as const) {
    // (And as it goes: ten drives a visit, the row stays; stopped once it is the first pair again.)
    const p = Array.from({ length: 5 }, (_, row) => drives("B", who, N, row, undefined, "calm", row).ends.filter((d) => d.over === "touchdown").length / N);
    let all = 1, mean = 0;
    const at: number[] = p.map((x) => ((all *= x), (mean += all), all));
    console.log(who.padEnd(8), "touchdowns of 100 against pair 1 to 5:", p.map((x) => Math.round(100 * x)).join(" "), "| a row of", (mean + (all * p[4]!) / Math.max(0.05, 1 - p[4]!)).toFixed(1), "on average, half get", at.filter((x) => x >= 0.5).length, "| drives won as it goes", Math.round(100 * (1 - 1 / (1 + mean + (all * p[4]!) / Math.max(0.05, 1 - p[4]!)))));
  }
}
if (import.meta.main && process.argv[3] === "row") {
  report(Number(process.argv[2]) || 100);
} else if (import.meta.main && process.argv[3] === "arms") {
  // The four who throw, beside each other.
  const N = Number(process.argv[2]) || 200, pc = (n: number, of: number) => Math.round((100 * n) / Math.max(1, of));
  for (const who of ["good", "average"] as const) for (const arm of ["calm", "loud", "old", "young"] as const) {
    const { downs: o, ends } = drives("B", who, N, 0, undefined, arm), thrown = o.filter((s) => !s.thrownAway), got = thrown.filter((s) => s.end?.kind === "caught" || s.end?.kind === "saved"), air = thrown.map((s) => s.flew).sort((a, b) => a - b), at = o.map((s) => s.passer.throws?.at ?? 0).sort((a, b) => a - b), m = (a: number[]) => (a[a.length >> 1] ?? 0).toFixed(1);
    console.log(who.padEnd(8), arm.padEnd(6), `touchdown ${pc(ends.filter((d) => d.over === "touchdown").length, ends.length)} | gone at ${m(at)} | in the air ${m(air)} | to be jumped for ${pc(thrown.filter((s) => s.passer.throws!.high).length, thrown.length)} | caught ${pc(got.length, thrown.length)} | picked ${pc(o.filter((s) => s.end?.kind === "picked").length, o.length)} | away ${pc(o.length - thrown.length, o.length)} | yards a down ${(got.reduce((a, s) => a + s.carry!.y + s.carry!.yards, 0) / o.length).toFixed(1)}`);
  }
} else if (import.meta.main) {
  const N = Number(process.argv[2]) || 60, pc = (a: readonly unknown[], n: number) => Math.round((100 * n) / Math.max(1, a.length));
  for (const f of ["B", "C"] as const) for (const tds of [0, 4]) for (const who of ["good", "average", "random"] as const) {
    const { downs: o, ends } = drives(f, who, N, tds), mine = o.filter((s) => s.wr === s.me && !s.thrownAway), his = o.filter((s) => s.wr !== s.me && !s.thrownAway), got = (a: TwoOnTwo[]) => a.filter((s) => s.end?.kind === "caught" || s.end?.kind === "saved").length;
    const ch = o.filter((s) => s.chose), bad = ch.filter((s) => { const c = s.chose!, t = c.to === s.me.id ? c.you : c.mate, u = c.to === s.me.id ? c.mate : c.you; return t < 1.9 && u > 2.7; });
    const at = o.map((s) => s.passer.throws?.at ?? 0).sort((a, b) => a - b), yards = o.filter((s) => s.carry).map((s) => s.carry!.y + s.carry!.yards);
    const run = (a: TwoOnTwo[]) => { const c = a.filter((x) => x.carry), m = (g: (x: TwoOnTwo) => number) => (c.reduce((t, x) => t + g(x), 0) / Math.max(1, c.length)).toFixed(0); return `${m((x) => x.carry!.y)}+${m((x) => x.carry!.yards)}`; };
    console.log(f, `after ${tds} td`, who.padEnd(7), `to him ${pc(o, mine.length)} (caught ${pc(mine, got(mine))}) at ${run(mine)} | mate ${pc(o, his.length)} (caught ${pc(his, got(his))}) at ${run(his)} | away ${pc(o, o.filter((s) => s.thrownAway).length)} | picked ${pc(o, o.filter((s) => s.end?.kind === "picked").length)} | to a covered man, other free ${pc(ch, bad.length)} | yards ${(yards.reduce((a, b) => a + b, 0) / Math.max(1, o.length)).toFixed(1)} | ball gone at ${at[at.length >> 1]!.toFixed(1)} (${at[Math.floor(at.length * 0.1)]!.toFixed(1)}-${at[Math.floor(at.length * 0.9)]!.toFixed(1)}) | TOUCHDOWN ${pc(ends, ends.filter((d) => d.over === "touchdown").length)} of 100 drives`);
  }
}
