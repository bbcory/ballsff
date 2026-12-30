/**
 * Rebuild NBA · Gameday — the three finishing takeovers, each with its own thing. Pure. How to build one: base.ts.
 *
 * Downhill Attack (sig.downhill): a dribble move costs him no speed. Rim Rocker (hot.fin): he takes off from way out. Through Contact (pure.fin): he wins the bump.
 */
import { fineOf } from "../career";
import { clamp, CT, rimDist } from "../court";
import type { Ent, HoopSim, ShotRead } from "../sim";
import { DRIVE, readShot } from "../shot";
import { putDown } from "../plays";
import { mem, owns, rare, type Kind } from "./base";

/** What the three of them remember: how fast he was as his last move began, and the man he went through on this shot. */
interface Fin {
  pace?: number | undefined;
  through?: number | undefined;
  /** Where the two of them met, and when: it is seen on the floor. */
  met?: { x: number; y: number; n: number };
}
const own = (sim: HoopSim): Fin => (mem(sim).fin ??= {}) as Fin;

/** Downhill Attack: how fast he has to have been (feet a second), for how many steps after a move began he picks it up again, and how much quicker (Bronze, Legend). */
export const DOWN = { pace: 8, steps: 44, more: [2.2, 3.4] } as const;
/** A dribble move begins (sim.ts `doMove`). */
export function moves(sim: HoopSim, e: Ent): void {
  if (owns(sim, e, "sig.downhill")) own(sim).pace = Math.hypot(e.vx, e.vy);
}
/** Downhill Attack: out of a move he has his speed back at once, the way his thumb points. No faster than he can run, and only if he was running. */
export function comesOutOf(sim: HoopSim, e: Ent, has: boolean): number {
  if (!has || e.mv > 0 || e.since2 > DOWN.steps || !owns(sim, e, "sig.downhill") || (own(sim).pace ?? 0) < DOWN.pace) return 1;
  return DOWN.more[0] + (DOWN.more[1] - DOWN.more[0]) * rare(e);
}

/** Rim Rocker: the dunking he needs at all; where the line lies for a 75 who jumps 70, what a point of dunking, of his jump and his rarity add (feet), the furthest; and how he has to come. */
export const ROCK = { from: 72, line: 10.5, dnk: 0.16, vrt: 0.08, rare: 1.6, most: 17, speed: 9, toward: 0.72 } as const;
/** How far off the rim the line lies for him; 0: he can't do that. */
export function rockLine(e: Ent): number {
  const f = fineOf(e.pl);
  return f.dnk < ROCK.from ? 0 : clamp(ROCK.line + (f.dnk - 75) * ROCK.dnk + (f.vrt - 70) * ROCK.vrt + rare(e) * ROCK.rare, 7, ROCK.most);
}
/** Rim Rocker: he is over the line, on the run at the rim: he throws it down from here. What it is worth is what his dunk is worth; who is in the way costs what he always costs. */
export function fromTheLine(sim: HoopSim, e: Ent, open: number, speed: number, toward: number): ShotRead | null {
  if (speed < ROCK.speed || toward < ROCK.toward || !owns(sim, e, "hot.fin")) return null;
  const d = rimDist(e.x, e.y);
  if (d > rockLine(e)) return null;
  const k = Math.min(1, (DRIVE - 0.2) / d), f = fineOf(e.pl);
  const r = readShot(e.pl.a, e.pl.ht, CT.rimX + (e.x - CT.rimX) * k, CT.rimY + (e.y - CT.rimY) * k, Math.max(open, -0.5), speed, toward, false, { ...f, vrt: 99 }, 3);
  return r.kind === "dunk" ? { ...r, dist: d } : null;
}

/** Through Contact: how near the man is (feet), how straight at him the thumb has to be, how long he has to have stood to be planted (steps); the chance to win it (even strength, a point of strength, rarity); how long he is out of it and how hard he goes back; the whistle, and that it goes in anyway. */
export const BUMP = { near: 4.2, at: 0.5, set: 14, win: [0.5, 0.012, 0.16], stun: 66, back: 24, ring: 34, whistle: 0.4, anyway: 0.45 } as const;
/** He goes up near the rim (sim.ts `gather`), his thumb into his man: the other one bounces off. Not off somebody who stands there planted, and not every time. */
export function intoHim(sim: HoopSim, e: Ent): void {
  if (!owns(sim, e, "pure.fin")) return;
  own(sim).through = undefined;
  const [sx, sy] = [sim.sx[e.side], sim.sy[e.side]], m = Math.hypot(sx, sy);
  if (!e.shot || e.shot.read.spot !== 0 || m < 0.3) return;
  let who: Ent | null = null, near: number = BUMP.near;
  for (const d of sim.ents) {
    const r = Math.hypot(d.x - e.x, d.y - e.y);
    if (d.side !== e.side && !d.down && r < near && ((d.x - e.x) * sx + (d.y - e.y) * sy) / ((r || 1) * m) > BUMP.at) [who, near] = [d, r];
  }
  if (!who || ((who.still ?? 0) >= BUMP.set && who.jump <= 0)) return;
  const [a, b, c] = BUMP.win;
  if (sim.rng.next() >= clamp(a + (fineOf(e.pl).str - fineOf(who.pl).str) * b + rare(e) * c, 0.15, 0.85)) return;
  const r = near || 1;
  // (He is seen to go: two steps back and onto his seat, and more to the side than back, so that nobody stands in front of it.)
  own(sim).met = { x: (e.x + who.x) / 2, y: (e.y + who.y) / 2, n: sim.n };
  putDown(sim, who, e, "stumble", BUMP.stun, ((who.x - e.x) / r) * 1.7 || 0.2, (who.y - e.y) / r, BUMP.back);
  own(sim).through = who.i;
  // (He was in the way as it was read, and he isn't any more. Whoever else is there counts as he always counts.)
  const s = e.shot, now = sim.openness(e), r2 = sim.readAt(e, now, Math.hypot(e.vx, e.vy), sim.toward(e));
  if (r2.kind === s.kind && r2.base > s.read.base) (s.read = { ...s.read, base: r2.base }), (s.open = Math.max(s.open, now));
}
/** The man he has just gone through on this shot, or -1. Asked once, as the ball leaves his hand. */
export function through(sim: HoopSim, e: Ent): number {
  if (!owns(sim, e, "pure.fin")) return -1;
  const f = own(sim), who = f.through ?? -1;
  f.through = undefined;
  return who;
}

export const FINISHING: Kind = {
  step(sim, me, id) {
    // (A new drive begins with its first dribble move: with the ball gone the last one is over.)
    if (id === "sig.downhill" && !(sim.ball.state === "held" && sim.ball.holder === me.i)) own(sim).pace = undefined;
  },
  sights(sim, me, id) {
    const met = id === "pure.fin" ? own(sim).met : undefined;
    if (met && sim.n - met.n < BUMP.ring) return [{ k: "shock", x: met.x, y: met.y, at: (sim.n - met.n) / BUMP.ring }];
    if (sim.ball.state !== "held" || sim.ball.holder !== me.i) return [];
    if (id === "sig.downhill") return own(sim).pace !== undefined || Math.hypot(me.vx, me.vy) > DOWN.pace ? [{ k: "trail", e: me.i, of: "feet" }] : [];
    const r = id === "hot.fin" ? rockLine(me) : 0;
    return r ? [{ k: "line", r, at: clamp(1 - (rimDist(me.x, me.y) - r) / 14, 0, 1) }] : [];
  },
};
