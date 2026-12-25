/**
 * Rebuild NBA · Gameday — more things to do above the rim (`ArcadeRules.stunts`, off unless it is passed). Pure and seeded like the rest,
 * on the buttons there already are. In plain words, with the numbers: docs/arcade-gameplay-basketball.md.
 *
 * Chase-down: BLOCK from behind on the run. Too early he flies past, too late he fouls. The man in front sees him coming and can fake,
 * dump it off or finish it well. Lob: PASS to a man on his way to the rim, SHOOT as it gets there. Off the glass: MOVE with the lane
 * open (to himself), or PASS to a man trailing him; SHOOT as it gets there, or it is a live rebound. Dive: STEAL at a ball on the floor.
 */
import { fineOf } from "./career";
import { clamp, CT, rimDist } from "./court";
import { dunkReach } from "./shot";
import type { Ent, HoopSim } from "./sim";

export const STUNT = {
  /** BLOCK from behind is right when this many steps are left until the ball leaves his hand; before that he flies past. */
  chase: [6, 23],
  /** How far behind he can still get there, and how fast he has to be going (feet, feet a second). */
  far: 11,
  run: 9,
  /** SHOOT on a lob is right when this many steps at most are left until it gets there. */
  lob: 18,
  /** What a man just being near it does to one: the chance he gets a hand on it, right beside him. */
  near: 0.3,
  /** A man worth throwing one to: how hard he is going at the rim, and how free. */
  going: 0.85,
  free: 0.3,
  /** Steps a pinned ball is held on the glass. */
  pin: 10,
  /** Off the glass: steps until it hits the board, how high, and from how far out. */
  hit: 12,
  high: 11.5,
  from: [6, 17],
  /** A dive: how far, how long it takes, and how long he lies there with nothing. */
  dive: [8.5, 12, 40],
} as const;

export const stunting = (sim: HoopSim) => !!sim.arc?.rules.stunts;

/** What is up there right now. */
export interface Stunt {
  /** A lob or a ball off the glass on its way: how many steps were left when he pressed SHOOT (−1 = he hasn't). */
  press: number;
  /** Off the glass: where it hits the board. */
  glass: { x: number; y: number } | null;
}

// ── chase-downs ─────────────────────────────────────────────────────────────

/** He is behind a man going to the basket, running, and near enough to catch him. */
export function chasing(d: Ent, e: Ent): boolean {
  if (d.down || d.stun > 0 || d.side === e.side) return false;
  const [dx, dy] = [d.x - e.x, d.y - e.y];
  const r = Math.hypot(dx, dy);
  const l = rimDist(e.x, e.y) || 1;
  const back = (dx * (CT.rimX - e.x) + dy * (CT.rimY - e.y)) / (l * (r || 1));
  return r < STUNT.far && r > 1.2 && back < -0.35 && Math.hypot(d.vx, d.vy) > STUNT.run;
}
/** Whoever is running him down, nearest first (for the warning he gets). */
export function chaserOf(sim: HoopSim, e: Ent): Ent | null {
  if (!stunting(sim) || rimDist(e.x, e.y) > 24) return null;
  let who: Ent | null = null;
  for (const d of sim.ents) if (chasing(d, e) && (!who || Math.hypot(d.x - e.x, d.y - e.y) < Math.hypot(who.x - e.x, who.y - e.y))) who = d;
  return who;
}
/** In the air after him: at where the ball will be when it leaves his hand, as fast as that takes (within reason). */
export function leapAt(e: Ent, d: Ent): [number, number] {
  const s = e.shot!;
  const l = rimDist(e.x, e.y) || 1;
  const near = Math.min(l, 2.2);
  const [x, y] = [CT.rimX + ((e.x - CT.rimX) / l) * near, CT.rimY + ((e.y - CT.rimY) / l) * near];
  const [dx, dy] = [x - d.x, y - d.y];
  const r = Math.hypot(dx, dy) || 1;
  const v = Math.min(23, (Math.max(0, r - 1.6) * 60) / Math.max(4, s.ideal - s.t));
  return [(dx / r) * v, (dy / r) * v];
}
/** The chance a chase-down timed right gets it: legs and hands against the man in front, who can finish well enough to beat it. */
export function chaseOdds(sim: HoopSim, d: Ent, e: Ent, dunk: boolean): number {
  const err = e.shot && !e.shot.auto ? Math.abs(e.shot.rel - e.shot.ideal) : 9;
  const well = err <= Math.max(1.2, e.shot?.pw ?? 0) ? 0.14 : 0;
  return clamp(0.48 + (d.pl.a.ath - 74) * 0.008 + (d.pl.a.blk - 58) * 0.005 - (e.pl.a.ath - 74) * 0.005 - (dunk ? 0.08 : 0) - well, 0.08, 0.65);
}
/** The computer's men behind a shot: does one of them go for it? */
export function cpuChase(sim: HoopSim, e: Ent) {
  const s = e.shot;
  if (!s || (s.kind !== "layup" && s.kind !== "dunk")) return;
  for (const d of sim.ents) {
    if (!chasing(d, e) || d.jump > 0 || d.load) continue;
    if (sim.human[1] && sim.ctrl[1] === d.i) continue;
    if (sim.rng.next() > clamp(0.2 + (d.pl.a.ath + d.pl.a.blk - 134) * 0.007, 0.05, 0.5)) continue;
    // The good ones time it; the others are up too soon.
    const good = sim.rng.next() < clamp(0.58 + (d.pl.a.iq - 70) * 0.01, 0.35, 0.85);
    d.big = good ? 2 : 1;
    d.chase = e.i;
    d.react = -1;
    d.load = Math.max(1, s.ideal - s.t - (good ? 16 : 25));
    return;
  }
}

/** Two phones: a lob to the far one hangs for as long as his line is slow, or his SHOOT would always come after the ball. */
export const lobHang = (sim: HoopSim, e: Ent) => (stunting(sim) && sim.human[0] && sim.human[1] ? Math.min(24, sim.arc!.lag[e.team]) : 0);
/** Steps until it is there, as the man it is for should count them. */
export const lobLeft = (sim: HoopSim) => sim.ball.pT - sim.ball.pt - (sim.arc?.remote === undefined && sim.ents[sim.ball.to] ? lobHang(sim, sim.ents[sim.ball.to]!) : 0);

// ── lobs, and off the glass ─────────────────────────────────────────────────

/** SHOOT while it is on its way to him: noted, and judged when it gets there. */
export function reachFor(sim: HoopSim, e: Ent): boolean {
  const b = sim.ball;
  const a = sim.arc!;
  if (b.state !== "pass" || !b.lob || b.to !== e.i || !a.stunt) return false;
  if (a.stunt.press < 0) a.stunt.press = Math.max(0, lobLeft(sim) + (a.late.n === sim.n ? a.late.by : 0));
  return true;
}
/** The light on SHOOT while it is coming to him: 1 = coming, 2 = now. */
export function lobLight(sim: HoopSim, e: Ent): 0 | 1 | 2 {
  const b = sim.ball;
  if (!stunting(sim) || b.state !== "pass" || !b.lob || b.to !== e.i) return 0;
  return lobLeft(sim) <= STUNT.lob ? 2 : 1;
}
export type Caught = "slam" | "lay" | "blown" | "tipped";
/** It is there: what becomes of it. */
export function caughtHow(sim: HoopSim, e: Ent): Caught {
  const st = sim.arc!.stunt;
  const mine = sim.human[e.side] && sim.ctrl[e.side] === e.i;
  // Somebody up there with him, on time, gets a hand on it.
  for (const d of sim.ents) {
    const r = Math.hypot(d.x - e.x, d.y - e.y);
    if (d.side === e.side || d.down || d.stun > 0 || r > 6) continue;
    const up = d.jump > 0 && d.big === 2;
    if (sim.rng.next() < (up ? clamp(0.42 + (d.pl.a.ath - e.pl.a.ath) * 0.008 + (d.pl.ht - e.pl.ht) * 0.02 - r * 0.03, 0.1, 0.65) : STUNT.near * (1 - r / 7))) {
      sim.arc!.tipBy = d.i;
      return "tipped";
    }
  }
  if (!mine) {
    const r = sim.rng.next();
    return r < 0.1 ? "blown" : r < 0.62 || st?.glass ? "slam" : "lay";
  }
  if (!st || st.press < 0) return st?.glass ? "blown" : "lay";
  return st.press <= STUNT.lob ? "slam" : sim.rng.next() < 0.7 ? "blown" : "lay";
}

/** Nobody between him and the basket who could do anything about it. */
function laneOpen(sim: HoopSim, e: Ent): boolean {
  const l = rimDist(e.x, e.y);
  return !sim.ents.some((d) => d.side !== e.side && !d.down && d.stun <= 0 && rimDist(d.x, d.y) < l + 0.5 && Math.hypot(d.x - e.x, d.y - e.y) < l + 3);
}
const bouncy = (e: Ent) => dunkReach(e.pl.a, e.pl.ht, e.pl.cx?.f) >= 3;
/** Now and then the computer does it too, out in front with nobody near and somebody who can. */
export function cpuGlass(sim: HoopSim, h: Ent): boolean {
  if (sim.n % 8 !== 0 || !canGlass(sim, h) || rimDist(h.x, h.y) < 9 || sim.rng.next() > 0.12) return false;
  const t = sim.side(h.side).find((m) => trailer(sim, h, m)) ?? (bouncy(h) ? h : null);
  if (!t) return false;
  offGlass(sim, h, t);
  return true;
}
/** Could he throw it off the glass from here: on his way, with the lane open, and good enough to try. */
export function canGlass(sim: HoopSim, e: Ent): boolean {
  const r = rimDist(e.x, e.y);
  return sim.ball.state === "held" && sim.ball.holder === e.i && e.act === "idle" && r > STUNT.from[0] && r < STUNT.from[1] && sim.toward(e) > 0.8 && e.y > CT.rimY + 3 && (fineOf(e.pl).hnd >= 68 || e.pl.a.ath >= 80) && laneOpen(sim, e);
}
/** The man behind him it could go to. */
export function trailer(sim: HoopSim, e: Ent, t: Ent): boolean {
  const r = rimDist(e.x, e.y);
  const q = rimDist(t.x, t.y);
  return canGlass(sim, e) && t !== e && q > r + 3 && q < r + 14 && q < 24 && sim.toward(t) > 0.8 && bouncy(t);
}
/** Off the backboard, to himself or to the man behind him. */
export function offGlass(sim: HoopSim, e: Ent, t: Ent) {
  const b = sim.ball;
  const self = t === e;
  const x = CT.rimX + (e.x < CT.rimX ? -1.5 : 1.5);
  const speed = Math.max(13, Math.hypot(t.vx, t.vy));
  Object.assign(b, { state: "pass", holder: -1, to: t.i, pt: 0, px: e.x, py: e.y, pz: 6, pick: -1, lob: true });
  b.pT = Math.round(clamp(((rimDist(t.x, t.y) - 3.6) / speed) * 60 + 4, STUNT.hit + 15, 46)) + lobHang(sim, t);
  sim.arc!.stunt = { press: -1, glass: { x, y: CT.boardY + 0.4 } };
  t.from = self ? -1 : e.i;
  t.cut = 0;
  sim.ctrl[e.side] = t.i;
  sim.events.push({ k: "glass", n: sim.n, e: e.i, to: t.i, hit: STUNT.hit, x, y: CT.boardY + 0.4, z: STUNT.high });
}
/** Where a ball off the glass is, `t` steps into it. */
export function glassAt(sim: HoopSim, to: Ent): [number, number, number] {
  const b = sim.ball;
  const g = sim.arc!.stunt!.glass!;
  if (b.pt <= STUNT.hit) {
    const u = b.pt / STUNT.hit;
    return [b.px + (g.x - b.px) * u, b.py + (g.y - b.py) * u, b.pz + (STUNT.high - b.pz) * u + 1.2 * 4 * u * (1 - u)];
  }
  const u = Math.min(1, (b.pt - STUNT.hit) / Math.max(1, b.pT - STUNT.hit));
  return [g.x + (to.x - g.x) * u, g.y + (to.y - g.y) * u, STUNT.high + (10.3 - STUNT.high) * u + 1 * 4 * u * (1 - u)];
}

// ── on the floor ────────────────────────────────────────────────────────────

/** A ball on the floor he could throw himself at. */
export function diveable(sim: HoopSim, d: Ent): boolean {
  const b = sim.ball;
  const r = Math.hypot(b.x - d.x, b.y - d.y);
  return stunting(sim) && sim.reb && b.state === "loose" && b.z < 4.5 && b.vz < 6 && r < STUNT.dive[0] && r > 1.5 && d.stun <= 0 && d.jump <= 0;
}
export function dive(sim: HoopSim, d: Ent) {
  const b = sim.ball;
  const n = STUNT.dive[1];
  // At where it will be.
  d.dash = [b.x + (b.vx * n) / 90, b.y + (b.vy * n) / 90, n];
  sim.arc!.dive = { e: d.i, at: sim.n + n };
}
/** Did he get there? */
export function dived(sim: HoopSim) {
  const v = sim.arc!.dive;
  if (!v || sim.n < v.at) return;
  sim.arc!.dive = null;
  const d = sim.ents[v.e]!;
  const b = sim.ball;
  const l = Math.hypot(d.vx, d.vy) || 1;
  const ok = sim.reb && b.state === "loose" && b.z < 5 && Math.hypot(b.x - d.x, b.y - d.y) < 3.4;
  sim.events.push({ k: "dive", n: sim.n, e: d.i, ok, dx: d.vx / l, dy: d.vy / l });
  if (ok) sim.board(d);
  else d.down = d.stun = STUNT.dive[2];
}
