/**
 * Rebuild NBA · Gameday — the three rebounding takeovers, each with its own thing. Pure. How to build one: base.ts.
 *
 * Glass Cleaner (sig.glass): he knows first where it comes down. Second Chance (hot.reb): he is up again first. Board Boss (pure.reb): catches it and throws it, all in one.
 */
import { BIG, landing } from "../bigman";
import { CT } from "../court";
import type { Ent, Flight, HoopSim } from "../sim";
import { mem, moment, own, owns, pictured, rare, type Kind, type Sight } from "./base";

export const REB = {
  /** Glass Cleaner: how far off the gray ring may be (feet), Bronze to Legend. */
  off: [4, 1.2] as const,
  /** Second Chance: with this many steps or fewer left of a jump (of 28) he is up again, Bronze to Legend. Never at the top or before it. */
  again: [11, 14] as const,
  /** Second Chance: feet the second jump carries him toward the ball. */
  hop: 3,
  /** Second Chance: after the second jump, feet more he gets to a miss at his own end from, Bronze to Legend; the most pictures in one spell. */
  extra: [1, 2] as const,
  most: 4,
  /** Board Boss: feet more he reaches a loose ball from, Bronze to Legend. */
  grab: [1.5, 3] as const,
  /** Board Boss: steps after the catch that the outlet is his, Bronze to Legend; feet a second it flies faster; what is left of the chance it is picked off; steps his side runs. */
  outlet: [50, 100] as const,
  zip: 12,
  risk: 0.5,
  run: 150,
} as const;

const at = (of: readonly [number, number], e: Ent) => of[0] + (of[1] - of[0]) * rare(e);
const inside = (v: number, max: number) => Math.max(1, Math.min(max - 1, v));

interface Reb {
  /** Board Boss: the outlet is on until here; the man he tapped while still up. */
  until?: number;
  to?: number;
  /** Second Chance: he has gone up again for this ball; how many times it has won him something this spell. */
  up?: true;
  won?: number;
}
const reb = (sim: HoopSim): Reb => (mem(sim).reb ??= {}) as Reb;

// ── Glass Cleaner ───────────────────────────────────────────────────────────

/** Where this shot would come down if it missed. Every shot has a way off the rim, made or not, so this tells nothing about which it is. */
export function downAt(f: Pick<Flight, "x1" | "y1" | "bx" | "by" | "bz">): [number, number] {
  const up = f.bz * f.bz + 64.4 * (CT.rimH + 0.25 - BIG.catchAt);
  const t = up > 0 ? (f.bz + Math.sqrt(up)) / 32.2 : 0;
  return [inside(f.x1 + f.bx * t, CT.w), inside(f.y1 + f.by * t, CT.len)];
}
/** His good guess: that place, some way off. Which way comes from where the shot left from (no dice). */
export function guessAt(f: Flight, off: number): [number, number] {
  const n = Math.sin(f.x0 * 12.9898 + f.y0 * 78.233) * 43758.5453;
  const way = (n - Math.floor(n)) * Math.PI * 2;
  const [x, y] = downAt(f);
  return [inside(x + Math.cos(way) * off, CT.w), inside(y + Math.sin(way) * off, CT.len)];
}

// ── Second Chance ───────────────────────────────────────────────────────────

/** Can he leave the floor again before this jump is over? */
export const upAgain = (sim: HoopSim, d: Ent): boolean => !!sim.career?.tap && owns(sim, d, "hot.reb") && sim.loose() && d.jump <= at(REB.again, d);
/** He goes again from the height he has come down to, rising: no drop to the floor first, and at the top again that much sooner. */
export function again(sim: HoopSim, d: Ent) {
  reb(sim).up = true;
  const b = sim.ball, gap = Math.hypot(b.x - d.x, b.y - d.y), u = Math.min(1, REB.hop / (gap || 1));
  d.dash = [d.x + (b.x - d.x) * u, d.y + (b.y - d.y) * u, 10];
  d.jump = 28 - d.jump;
  d.took = sim.n;
}
/** He goes again straight out of his own miss: the shot is over for him. */
export function offHisShot(sim: HoopSim, d: Ent) {
  if (sim.career?.tap && owns(sim, d, "hot.reb") && d.act === "shoot" && d.shot && d.shot.rel >= 0 && sim.ball.state === "loose") {
    d.act = "idle";
    d.shot = null;
  }
}

/** The second jump got him the board, or a block: that is its moment. Going up again and getting nothing is not. */
function wonIt(sim: HoopSim, d: Ent) {
  const k = reb(sim);
  delete k.up;
  if ((k.won ?? 0) >= REB.most) return;
  k.won = (k.won ?? 0) + 1;
  moment(sim, d);
}

// ── Board Boss ──────────────────────────────────────────────────────────────

/** Feet more he reaches a loose ball from: nothing for anybody else. */
export function boardMore(sim: HoopSim, e: Ent): number {
  if (!sim.career?.tap) return 0;
  if (owns(sim, e, "pure.reb")) return at(REB.grab, e);
  return e.side === 0 && owns(sim, e, "hot.reb") && reb(sim).up ? at(REB.extra, e) : 0;
}
/** The ball off a miss is his. True: his side runs. */
export function boardUp(sim: HoopSim, e: Ent): boolean {
  if (sim.career?.tap && owns(sim, e, "hot.reb") && reb(sim).up) wonIt(sim, e);
  else if (reb(sim).up) delete reb(sim).up;
  if (sim.career?.tap && (owns(sim, e, "sig.glass") || owns(sim, e, "pure.reb"))) moment(sim, e);
  if (!sim.career?.tap || !owns(sim, e, "pure.reb")) return false;
  reb(sim).until = sim.n + Math.round(at(REB.outlet, e));
  return true;
}
/** He taps a man while the ball is still in the air: it goes to him as soon as he has it. */
export function tapAhead(sim: HoopSim, e: Ent, to: number) {
  if (sim.career?.tap && owns(sim, e, "pure.reb") && sim.loose() && e.jump > 0 && sim.ents[to]?.team === e.team && to !== e.i) reb(sim).to = to;
}
/** Is the pass he throws now the outlet? */
export const outlet = (sim: HoopSim, e: Ent): boolean => !!sim.career?.tap && owns(sim, e, "pure.reb") && sim.n < (reb(sim).until ?? 0);

// ── the three, every step ───────────────────────────────────────────────────

function step(sim: HoopSim, me: Ent) {
  const id = own(sim, me);
  const k = reb(sim);
  if (id === "hot.reb" && k.up) {
    if (sim.events.some((x) => x.k === "block" && x.by === me.i && sim.n - x.n <= 1)) wonIt(sim, me);
    // (The ball is somebody's again, or through the net: that second jump got him nothing.)
    else if (!sim.loose()) delete k.up;
  }
  if (id !== "pure.reb") return;
  if (k.to === undefined) return;
  const b = sim.ball;
  if (b.state === "held" && b.holder === me.i) {
    sim.throwBall(me, k.to);
    delete k.to;
  } else if (b.state !== "loose" || me.jump <= 0) delete k.to;
}

function sights(sim: HoopSim, me: Ent): Sight[] {
  const id = own(sim, me);
  if (id === "sig.glass") {
    const b = sim.ball;
    const f = b.state === "shot" ? b.fl : null;
    if (f && f.kind !== "ft") {
      const [x, y] = guessAt(f, at(REB.off, me));
      return [{ k: "ring", glass: true, x, y, r: 3, sure: false, at: Math.min(1, f.t / f.T) * 0.5 }];
    }
    const l = landing(sim);
    return l ? [{ k: "ring", glass: true, x: l[0], y: l[1], r: 2.4, sure: true, at: Math.max(0.5, Math.min(1, 1 - l[2] / 1.4)) }] : [];
  }
  if (id === "hot.reb") return pictured(sim, "back");
  const burst = id === "pure.reb" ? pictured(sim, "burst") : [];
  if (id === "pure.reb" && sim.ball.state === "held" && sim.ball.holder === me.i && outlet(sim, me)) {
    const ahead = sim.ents.filter((o) => o.team === me.team && o !== me).sort((a, c) => Math.hypot(a.x - CT.rimX, a.y - CT.rimY) - Math.hypot(c.x - CT.rimX, c.y - CT.rimY))[0];
    return ahead ? [...burst, { k: "man", e: ahead.i, how: "hand" }] : burst;
  }
  return burst;
}

export const REBOUNDING: Kind = { step, sights };
