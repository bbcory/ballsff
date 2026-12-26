// How far a foot that is down slips in each cut of free football (gameday/cuts.ts), on the real rules, without a picture: bun scripts/athlete/football/slip.ts [ckBack brOut ...] [--top] [--heavy]
// Each is tried from eight places in his stride, both ways round. In yards: the most in one planted step, the mean over the whole, and the same thumb without a cut.
import * as THREE from "three";
import { BI, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { flatOut } from "@/components/rebuild/athlete/football-set";
import { packClip, want } from "@/components/rebuild/athlete/packs";
import { ALL_CUTS, Cuts, drawnOf } from "@/components/rebuild/gameday/cuts";
import { newAir, newMan, stepAir } from "@/lib/rebuild/play/air";
import { menOf } from "../bar";
const ids = process.argv.slice(2).filter((a) => !a.startsWith("--")), flag = (x: string) => process.argv.includes(`--${x}`), YD = 2.9, g = 1 / 60;
await loadAthletes("nfl"); await loadAthletes("nba"); await want("nfl-cut"); await want("nfl-routes"); flatOut(true);
const man = menOf("nfl")[flag("heavy") ? 2 : 1]!;
/** The turn each is tried with (degrees). */
const DEG: Record<string, number> = { brSlant: 45, brCorner: 48, brPost: 40, brBound: 40, brLean: 72, brOut: 90, brClub: 90, brCross: 90, brShake: 80, ckStop: 0, ckOff: 90 };
const deg = (id: string) => DEG[id] ?? (/^ckBack/.test(id) ? 176 : /^ckWheel/.test(id) ? 135 : /90/.test(id) ? 90 : 45);
export function trial(id: string | null, turn: number, late: number, side: 1 | -1, kind: "turn" | "stop" | "start", top: boolean, skip: number | null = null, seed = 0, then?: readonly [number, number]) {
  const ath = man.fresh() as any, H = ath.H as number, a = (turn * side * Math.PI) / 180, on: [number, number] = [Math.sin(a), Math.cos(a)];
  const m = newMan({ id: "a", side: "o", tall: YD, x: 26, y: 40, spd: 88, acc: 88, agi: 88, spring: 88, hands: 88, hold: 80 }), air = newAir([m]), c = new Cuts(seed, (x) => (id === "*" ? true : x === id), skip);
  let [n, old, made] = [-1, 0, ""], past: THREE.Vector3[] = []; const steps: { s: number; t: number; f: number }[] = [], now2: (null | { s: number; t: number; f: number })[] = [null, null], at = new THREE.Vector3(), leap = [0, 0, 0], hopped = [false, false]; let hops = 0; const hopAt: string[] = [];
  for (let i = 0; i < 150; i++) {
    const t = i * g - 1.2 - late; m.stick = then && t >= then[0] ? [Math.sin((then[1] * side * Math.PI) / 180), Math.cos((then[1] * side * Math.PI) / 180)] : kind === "start" ? (t < 0 ? [0, 0] : on) : t < 0 ? [0, 1] : kind === "stop" ? [0, 0] : on;
    const [vx, vy, x, y] = [m.vx, m.vy, m.x, m.y]; stepAir(air); at.x -= ((m.x - x) / YD) * H; at.z += ((m.y - y) / YD) * H; [m.x, m.y] = [26, 40];
    const p = c.step({ stick: m.stick, vx: m.vx, vy: m.vy, dir: m.dir, top: m.top, free: !!id, stride: ath.step });
    if (p && p.n !== n) (made ||= p.id + (p.top ? "^" : "")), (n = p.n), ath.play(p.id, packClip(p.id, "nfl")!.n / 30, { mirror: p.flip, in: p.in, out: 0.12, hold: true, top: p.top || top });
    if (p?.stride != null) ath.step = p.stride;
    if (p) ath.seek(p.at); else if (ath.playing) ath.quit(0.12);
    ath.root.position.copy(at); ath.root.rotation.y = -m.dir; ath.root.updateMatrixWorld(true);
    const [sn, cs] = [Math.sin(m.dir), Math.cos(m.dir)], own = (u: number, v: number) => [-(u * cs - v * sn) / YD, (u * sn + v * cs) / YD] as [number, number], [vl, vf] = own(m.vx, m.vy), [al, af] = own((m.vx - vx) / g, (m.vy - vy) / g);
    ath.move({ dt: g, vf, vl, af: af * 0.8, al: al * 0.8, low: false, ball: false, snap: i === 0, clock: i * g, seed: 0.3, arcade: flag("heavy") ? "heavy" : "light", turn: -(m.dir - old) / g }); old = m.dir;
    ath.turning = !!ath.playing; const d = new Drive(); d.look = 0; ath.finish(d, g, i === 0); ath.steady(g, ath.playing ? 12 : 7.5, [i < 2, i < 2]); ath.root.updateMatrixWorld(true);
    const now = ath.bones.map((b: THREE.Object3D) => b.getWorldPosition(new THREE.Vector3()).multiplyScalar(YD / H)) as THREE.Vector3[];
    if (t > -0.05 && t < 1) {
      const d0 = now[0]!.clone().sub(past[0]!), rel = (...js: number[]) => Math.max(...js.map((j) => now[j]!.clone().sub(past[j]!).sub(d0).length()));
      [Math.abs(d0.y), rel(BI.head, BI.chest), rel(BI.handp, BI.handn, BI.footp, BI.footn)].forEach((z, j) => (leap[j] = Math.max(leap[j]!, z)));
      for (const f of [0, 1] as const) {
        const j = f ? BI.toen : BI.toep, toe = now[j]!, is = ath.held[f] && toe.y < 0.035 * YD && !(ath.hop[f] > 0.05 && ath.hop[f] < 0.95);
        if (ath.hop[f] > 0 && !hopped[f]) hops++, hopAt.push(`${t.toFixed(1)}${(f === 1) === (side < 0) ? "o" : "i"}`); hopped[f] = ath.hop[f] > 0;
        if (is && now2[f]) now2[f]!.s += Math.hypot(toe.x - past[j]!.x, toe.z - past[j]!.z); else if (is) steps.push((now2[f] = { s: 0, t, f })); else now2[f] = null;
      }
    }
    past = now;
  }
  const worst = steps.reduce((x, y) => (y.s > x.s ? y : x), { s: 0, t: 0, f: 0 });
  return { all: steps.reduce((x, y) => x + y.s, 0), worst, leap, made, hops, hopAt };
}
if (flag("chosen")) {
  // What he really makes, by the table: every way his thumb can go, from 28 places in his stride.
  const seen = new Map<string, number>(); let [n, holds] = [0, 0];
  for (const turn of [35, 45, 60, 75, 90, 110, 135, 155, 176]) {
    const a: ReturnType<typeof trial>[] = [], b: typeof a = [];
    for (const side of [-1, 1] as const) for (let k = 0; k < 28; k++) (a.push(trial("*", turn, k * 0.0167, side, "turn", false, null, k)), b.push(trial(null, turn, k * 0.0167, side, "turn", false)));
    for (const r of a) seen.set(r.made, (seen.get(r.made) ?? 0) + 1), n++, (holds += +(r.worst.s <= 0.15));
    const say = (l: typeof a) => { const o = l.map((x) => x.worst.s).sort((x, y) => x - y); return `one step: middle ${o[28]!.toFixed(2)}, nine of ten under ${o[50]!.toFixed(2)}, most ${o[55]!.toFixed(2)}, whole ${(l.reduce((x, y) => x + y.all, 0) / l.length).toFixed(2)}, hurried steps ${(l.reduce((x, y) => x + y.hops, 0) / l.length).toFixed(1)}`; };
    console.log(String(turn).padStart(3), " with cuts  ", say(a), "  leap", [0, 1, 2].map((j) => Math.max(...a.map((r) => r.leap[j]!)).toFixed(2)).join("/"), "\n     without    ", say(b));
  }
  console.log(`${holds} of ${n} hold (0.15)   `, [...seen].sort((x, y) => y[1] - x[1]).map(([x, y]) => `${x} ${y}`).join("  "));
} else if (flag("tune")) {
  // The numbers of `step` that let a foot slip least: when it lands, when his running takes over, and how soon the next foot comes down then.
  for (const id of ids) {
    const st = drawnOf(id)!.step as { lands: number; on: number; in: number }, [lo, hi] = [drawnOf(id)!.from, drawnOf(id)!.to], at = /^br/.test(id) ? [Math.max(37, lo + 6), hi - 8] : /45/.test(id) ? [38, 58] : /90/.test(id) ? [68, 88, 108] : /Wheel/.test(id) ? [115, 135, 155] : [148, 174];
    const cost = () => {
      const l = at.flatMap((turn) => ([-1, 1] as const).flatMap((side) => Array.from({ length: 14 }, (_, k) => trial(id, turn, k * 0.0334, side, "turn", false, null, k)))).filter((x) => x.made === id);
      if (l.length < at.length * 11) return 9;
      const o = l.map((x) => x.worst.s).sort((a, b) => a - b); return o[Math.floor(o.length * 0.9)]! + o.at(-1)! * 0.5 + l.reduce((a, b) => a + b.hops, 0) / l.length * 0.03 + Math.max(0, Math.max(...l.map((x) => x.leap[0]!)) - 0.14) * 4 + Math.max(0, Math.max(...l.map((x) => x.leap[2]!)) - 0.42) * 3;
    };
    let best = cost(); const start = best;
    for (const by of [1.6, 0.8, 0.4]) for (let again = 0; again < 2; again++) for (const key of ["on", "in", "lands"] as const) for (const d of [-by, by]) for (;;) {
      const was = st[key]; st[key] = Math.round((was + d) * 10) / 10; if (st.on > drawnOf(id)!.n - 1.2 || st.on < 5 || st.in < -3 || st.lands < -3 || st.in > 6) { st[key] = was; break; }
      const c = cost(); if (c < best - 0.002) best = c; else { st[key] = was; break; }
    }
    console.log(id.padEnd(8), start.toFixed(3), "->", best.toFixed(3), JSON.stringify(st));
  }
} else if (flag("double")) {
  // His thumb changes once more in the middle of a cut: how long after the first, and which way then.
  const says = (l: ReturnType<typeof trial>[]) => { const o = l.map((x) => x.worst.s).sort((x, y) => x - y), at = (q: number) => o[Math.floor((o.length - 1) * q)]!.toFixed(2); return `one step: middle ${at(0.5)}, nine of ten ${at(0.9)}, most ${at(1)}, whole ${(l.reduce((x, y) => x + y.all, 0) / l.length).toFixed(2)}, hurried ${(l.reduce((x, y) => x + y.hops, 0) / l.length).toFixed(1)}, leap ${[0, 1, 2].map((j) => Math.max(...l.map((x) => x.leap[j]!)).toFixed(2)).join("/")}`; };
  let [n, ok] = [0, 0];
  for (const [name, a, b] of [["90 and the other 90", 90, -90], ["45 zigzag", 45, -30], ["right back twice", 178, 0], ["90, then on ahead", 90, 0], ["135, then on ahead", 135, 20], ["45, then more of it", 45, 120]] as const) for (const t2 of [0.1, 0.2, 0.3, 0.42]) {
    const run = (id: string | null) => ([-1, 1] as const).flatMap((side) => Array.from({ length: 28 }, (_, k) => trial(id, a, k * 0.0167, side, "turn", false, null, k, [t2, b]))), l = run("*"); n += l.length; ok += l.filter((x) => x.worst.s <= 0.15).length;
    console.log(name.padEnd(20), t2.toFixed(2), says(l), ...(flag("bare") ? ["\n                without ", says(run(null))] : []));
  }
  console.log(`${ok} of ${n} hold (0.15)`);
} else if (flag("each")) {
  // One cut at a time, in step, at each of its angles: only the places in his stride where it is the right foot's turn.
  for (const id of ids) for (const turn of /^br/.test(id) ? [Math.max(36, drawnOf(id)!.from + 2), (drawnOf(id)!.from + drawnOf(id)!.to) / 2, drawnOf(id)!.to - 3] : /45/.test(id) ? [36, 45, 60] : /90/.test(id) ? [65, 80, 95, 110] : /Wheel/.test(id) ? [112, 125, 140, 155] : [145, 160, 176]) {
    const l: ReturnType<typeof trial>[] = []; for (const side of [-1, 1] as const) for (let k = 0; k < 28; k++) { const x = trial(id, turn, k * 0.0167, side, "turn", false, null, k); if (x.made === id) l.push(x); }
    if (!l.length) continue;
    const w = l.reduce((a, b) => (b.worst.s > a.worst.s ? b : a)); const o = l.map((x) => x.worst.s).sort((a, b) => a - b);
    console.log(id.padEnd(8), turn, `${l.length} of 56  middle ${o[o.length >> 1]!.toFixed(2)} most ${w.worst.s.toFixed(2)} at ${w.worst.t.toFixed(2)}${w.worst.f ? "R" : "L"}  hurried ${(l.reduce((a, b) => a + b.hops, 0) / l.length).toFixed(1)}  at ${[...new Set(l.flatMap((x) => x.hopAt))].sort().join(" ")}  leap ${[0, 1, 2].map((j) => Math.max(...l.map((x) => x.leap[j]!)).toFixed(2)).join("/")}`);
  }
} else if (flag("phase")) {
  // For every place in his stride, how much a step slips if the drawing begins at frame 0, 1, 2 … 4.
  for (const id of ids) { const kind = /^ckStop/.test(id) ? "stop" : "turn"; console.log(id); for (const side of [-1, 1] as const) for (let skip = 0; skip < 5; skip++) console.log(`  ${side < 0 ? "left " : "right"} from ${skip}: ${Array.from({ length: 12 }, (_, k) => trial(id, deg(id), k * 0.0375, side, kind, false, skip).worst.s.toFixed(2)).join(" ")}`); }
} else if (import.meta.main) for (const id of ids.length ? ids : ALL_CUTS) {
  const kind = /^ckStop/.test(id) ? "stop" : /^ckOff/.test(id) ? "start" : "turn", rows: ReturnType<typeof trial>[] = [], bare: ReturnType<typeof trial>[] = [];
  for (const side of [-1, 1] as const) for (let k = 0; k < 8; k++) (rows.push(trial(id, deg(id), k * 0.055, side, kind, flag("top"))), bare.push(trial(null, deg(id), k * 0.055, side, kind, false)));
  const mean = (l: typeof rows) => l.reduce((a, b) => a + b.all, 0) / l.length, most = (l: typeof rows) => Math.max(...l.map((x) => x.worst.s));
  console.log(`${most(rows) <= 0.15 && mean(rows) <= mean(bare) + 0.03 ? "HOLDS" : "SLIPS"} ${id.padEnd(9)} ${String(deg(id)).padStart(3)}  one step ${most(rows).toFixed(2)}  whole ${mean(rows).toFixed(2)}   without: ${most(bare).toFixed(2)} ${mean(bare).toFixed(2)}   best half ${Math.min(...Array.from({ length: 8 }, (_, i) => Math.max(...[0, 1, 2, 3].flatMap((j) => [rows[(i + j) % 8]!.worst.s, rows[8 + ((i + j + 4) % 8)]!.worst.s])))).toFixed(2)}   by stride ${rows.slice(0, 8).map((r) => `${r.worst.s.toFixed(2)}@${r.worst.t.toFixed(2)}${r.worst.f ? "R" : "L"}`).join(" ")}   leap ${[0, 1, 2].map((j) => Math.max(...rows.map((r) => r.leap[j]!)).toFixed(2)).join("/")}`);
}
