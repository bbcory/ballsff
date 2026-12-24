// Are the lay-ups with steps in them fair? The same drives with the longer takeoff on and off: bun scripts/athlete/footwork.ts
import { makeRng } from "@/lib/games/rng";
import type { NAttrs } from "@/lib/rebuild/nba/types";
import { CT } from "@/lib/rebuild/nba/play/court";
import { FOOT_AFTER, FOOT_WINDOW } from "@/lib/rebuild/nba/play/shot";
import { HoopSim, type MoveKind, type PPlayer } from "@/lib/rebuild/nba/play/sim";
const attrs = (v: number): NAttrs => ({ ins: v, mid: v, tp: v, ft: v, hnd: v, pas: v, orb: v, drb: v, idf: v, pdf: v, stl: v, blk: v, ath: v, iq: v });
const team = (v: number, tag: string): PPlayer[] => (["PG", "SG", "SF", "PF", "C"] as const).map((p, k) => ({ id: tag + p, n: p, j: String(k), p, ht: 75 + k * 2, a: { ...attrs(v), ath: 62 }, td: { us: 50, t3: 40, rim: 70, fd: 50 } }));
const all = { ...FOOT_AFTER };
const set = (on: boolean) => Object.keys(all).forEach((k) => (FOOT_AFTER[k] = on ? all[k] : undefined));
const N = Number(process.argv[2] ?? 1500);
interface T { n: number; made: number; blocked: number; fouled: number; contest: number; grade: Record<string, number>; steps: number }
/** One drive: a dribble move, then the finish. `who` "cpu" lets the shot go by itself, "thumb" times it, a bit off. */
function drives(on: boolean, who: "cpu" | "thumb", moves: MoveKind[]): T {
  set(on);
  const t: T = { n: 0, made: 0, blocked: 0, fouled: 0, contest: 0, grade: {}, steps: 0 };
  for (let i = 0; i < N; i++) {
    const s = new HoopSim({ seed: i + 1, off: team(76, "o"), def: team(76, "d"), mode: "half", human: [true, false] }), rng = makeRng(i + 7), e = s.ents[s.ctrl[0]]!;
    e.x = CT.rimX + (rng.next() - 0.5) * 12; e.y = CT.rimY + 11 + rng.next() * 3; e.vx = 0; e.vy = -10;
    const d = s.ents[e.man]!; d.x = e.x + (rng.next() - 0.5) * 3; d.y = e.y - 3;
    const to = () => { const l = Math.hypot(CT.rimX - e.x, CT.rimY - e.y) || 1; s.stick(0, (CT.rimX - e.x) / l, (CT.rimY - e.y) / l); };
    to(); s.dribble(0, moves[i % moves.length]!, i % 2 ? 1 : -1);
    let shot: typeof e.shot = null, at = 0;
    for (let k = 0; k < 160; k++) {
      if (!shot) { to(); if (Math.hypot(CT.rimX - e.x, CT.rimY - e.y) < 5 && e.mv <= 0 && e.act === "idle" && s.ball.holder === e.i && s.ball.state === "held") { if (e.since2 >= FOOT_WINDOW) break; if (who === "cpu") s.gather(e, true); else s.shootDown(0); shot = e.shot; if (!shot || shot.kind !== "layup") break; at = shot.ideal + Math.round(rng.normal() * 4); } }
      else if (who === "thumb" && shot.rel < 0 && shot.t >= at) s.shootUp(0);
      s.step();
      const ev = s.events;
      if (shot && ev.some((x) => x.k === "release" && x.e === e.i)) {
        const r = ev.find((x) => x.k === "release" && x.e === e.i)! as { grade: string };
        if (!t.grade[`${i}`]) { t.n++; t.grade[r.grade] = (t.grade[r.grade] ?? 0) + 1; t.steps += shot.ideal; if (s.ents.some((o) => o.side === 1 && o.jump > 0 && 1 - o.jump / 28 > 0.22 && 1 - o.jump / 28 < 0.78 && Math.hypot(o.x - e.x, o.y - e.y) < 5)) t.contest++; }
        for (let q = 0; q < 60 && !ev.some((x) => ["make", "miss", "block", "foul"].includes(x.k)); q++) s.step();
        if (ev.some((x) => x.k === "make" && x.e === e.i)) t.made++;
        if (ev.some((x) => x.k === "block")) t.blocked++;
        if (ev.some((x) => x.k === "foul")) t.fouled++;
        break;
      }
      if (s.phase !== "live") break;
    }
  }
  return t;
}
const pct = (a: number, n: number) => ((100 * a) / Math.max(1, n)).toFixed(1) + "%";
for (const who of ["cpu", "thumb"] as const) for (const [name, mv] of [["euro", ["cross", "between", "behind"]], ["hop", ["hesi", "inout", "burst"]], ["spin", ["spin"]]] as [string, MoveKind[]][])
  for (const on of [false, true]) { const t = drives(on, who, mv); console.log(who.padEnd(6), name.padEnd(5), on ? "new" : "old", `shots ${t.n}  made ${pct(t.made, t.n)}  blocked ${pct(t.blocked, t.n)}  fouled ${pct(t.fouled, t.n)}  man in the air in time ${pct(t.contest, t.n)}  steps ${(t.steps / t.n).toFixed(0)}`, who === "thumb" ? JSON.stringify(t.grade) : ""); }
