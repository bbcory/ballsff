/**
 * Rebuild NBA · Gameday — the three defense takeovers, each with its own thing. Pure. How to build one: base.ts.
 *
 * Lockdown (sig.lockin): cut off the right way, he has to pick the ball up. Rim Protector (hot.def): he gets there from the other side. Nightmare (pure.def): a miss costs him nothing.
 */
import { CT } from "../court";
import type { Ent, HoopSim } from "../sim";
import { mem, moment, own, owns, pictured, rare, type Kind, type Sight } from "./base";

export const DEF = {
  /** Lockdown: how long the dribble stays dead (steps), Bronze to Legend. A screen on his man this near (feet) ends it. */
  dead: [96, 210] as const,
  screen: 3,
  /** Lockdown: he need only be in the way, this near (feet, Bronze to Legend), of a man who starts to go. Not again for this long (steps). */
  cut: [4.5, 6] as const,
  rest: 240,
  /** Rim Protector: feet more that his block reaches, Bronze to Legend, on a shot this near the rim; and how short of the shooter he lands. */
  reach: [4, 7] as const,
  lane: 18,
  short: 3.4,
  /** Nightmare: steps off balance and before he can go again, Bronze to Legend. */
  stun: 3,
  again: [28, 14] as const,
  /**
   * Lockdown, a big man's own: he holds his ground. This near (feet), a man coming at the rim through him keeps this much of his speed; a shot within
   * `paint` feet of the rim over him loses this much of its chance, Bronze to Legend; one picture for a drive or a post up, not again for this long (steps).
   */
  near: 3.2,
  stuck: 0.15,
  paint: 9,
  over: [0.06, 0.14] as const,
  calm: 150,
} as const;

const at = (of: readonly [number, number], e: Ent) => of[0] + (of[1] - of[0]) * rare(e);
const rim = (e: { x: number; y: number }) => Math.hypot(e.x - CT.rimX, e.y - CT.rimY);

interface Def {
  /** Lockdown: the man whose dribble is dead, who did it, and until when at the latest. */
  dead?: { h: number; by: number; until: number };
  /** The step he was last stopped. */
  last?: number;
  /** A big man's: the step of the last picture for holding his ground. */
  stood?: number;
}
const def = (sim: HoopSim): Def => (mem(sim).def ??= {}) as Def;

// ── Lockdown ────────────────────────────────────────────────────────────────

/** A center or power forward: his Lockdown is its own (a dead dribble out of his man's hands made the other side score more). */
const big = (e: Ent) => e.pl.p === "C" || e.pl.p === "PF";
/** The big man with it on, set between `o` and the rim and right up on him; null for everybody else. */
function ground(sim: HoopSim, o: Ent, near: number): Ent | null {
  const me = sim.career?.tap ? sim.me() : null;
  if (!me || !owns(sim, me, "sig.lockin") || !big(me) || me.side === o.side || me.stun > 0) return null;
  return rim(me) < rim(o) && Math.hypot(o.x - me.x, o.y - me.y) < near ? me : null;
}
function stood(sim: HoopSim, o: Ent) {
  if (sim.n - (def(sim).stood ?? -DEF.calm) >= DEF.calm) moment(sim, o);
  def(sim).stood = sim.n;
}
/** `h` backs him down: nowhere. */
export function holdsPost(sim: HoopSim, h: Ent, d: Ent): boolean {
  if (ground(sim, h, BACKED) !== d) return false;
  stood(sim, h);
  return true;
}
/** `h` comes at the rim through him, with the ball: what is left of his speed. */
export function driveLeft(sim: HoopSim, h: Ent): number {
  if ((h.tx - h.x) * (CT.rimX - h.x) + (h.ty - h.y) * (CT.rimY - h.y) <= 0 || !ground(sim, h, DEF.near)) return 1;
  stood(sim, h);
  return DEF.stuck;
}
/** A shot over him near the rim: what it loses. */
export function shotOver(sim: HoopSim, o: Ent): number {
  const me = rim(o) < DEF.paint ? ground(sim, o, BACKED) : null;
  if (!me) return 0;
  moment(sim, o);
  return at(DEF.over, me);
}
/** How close a man is who leans on him or shoots over him (feet). */
const BACKED = 4.4;

/** `d` has stopped `h` cold (arcade.ts, the wall). */
export function cutOff(sim: HoopSim, h: Ent, d: Ent) {
  if (!owns(sim, d, "sig.lockin")) return;
  // (A big man: the picture of the bump; his own thing is holding his ground.)
  if (big(d)) return moment(sim, h);
  def(sim).last = sim.n;
  def(sim).dead = { h: h.i, by: d.i, until: sim.n + Math.round(at(DEF.dead, d)) };
  moment(sim, h);
}
/** Has he picked it up for good? Then he can only pass or shoot: no steps, no moves. */
export function deadBall(sim: HoopSim, h: Ent): boolean {
  if (!sim.career?.tap) return false;
  const k = own(sim, sim.me()) === "sig.lockin" ? def(sim).dead : undefined;
  return !!k && k.h === h.i && sim.n < k.until && sim.ball.state === "held" && sim.ball.holder === h.i;
}

// ── Rim Protector ───────────────────────────────────────────────────────────

/** Feet more he can get to `o`'s shot from: nothing for anybody else, and nothing for a shot from outside. */
export const reachMore = (sim: HoopSim, d: Ent, o: Ent): number => (sim.career?.tap && owns(sim, d, "hot.def") && rim(o) < DEF.lane ? at(DEF.reach, d) : 0);
/** He goes up from across the lane: he flies to it. */
export function flyTo(sim: HoopSim, d: Ent, o: Ent | undefined) {
  if (!o || !reachMore(sim, d, o)) return;
  const gap = Math.hypot(o.x - d.x, o.y - d.y);
  if (gap <= DEF.short + 0.6) return;
  const u = (gap - DEF.short) / gap;
  d.dash = [d.x + (o.x - d.x) * u, d.y + (o.y - d.y) * u, 12];
  moment(sim, d);
}

// ── the three, every step ───────────────────────────────────────────────────

function step(sim: HoopSim, me: Ent) {
  const id = own(sim, me);
  // His block, his steal: that is the moment of the other two.
  // His block; every reach of his, got or not: those are the moments of the other two.
  const his = sim.events.some((x) => sim.n - x.n <= 1 && (id === "hot.def" ? x.k === "block" && x.by === me.i : id === "pure.def" && x.k === "reach" && x.e === me.i));
  const m = mem(sim).mom;
  // (A block after he flew to it is told from the flight: that one is the hit.)
  if (his && (id === "hot.def" ? !(m?.hit && sim.n - m.n < 3) : (m?.n ?? -9) < sim.n - 2)) moment(sim, me, id === "hot.def");
  if (id === "sig.lockin") {
    const go = sim.handler();
    if (go && !big(me) && !def(sim).dead && go.man === me.i && go.side !== me.side && (go.burst > 0 || go.mv > 0 || sim.drive) && sim.n - (def(sim).last ?? -DEF.rest) >= DEF.rest && rim(me) < rim(go) && Math.hypot(go.x - me.x, go.y - me.y) < at(DEF.cut, me)) cutOff(sim, go, me);
    const k = def(sim).dead;
    if (!k) return;
    const h = sim.ents[k.h]!;
    const s = sim.screen >= 0 ? sim.ents[sim.screen] : undefined;
    const freed = !!s && s.side === h.side && s !== h && Math.hypot(s.x - me.x, s.y - me.y) < DEF.screen;
    if (freed || !deadBall(sim, h)) {
      delete def(sim).dead;
      return;
    }
    // (He holds it where he is. No drive is on, and nothing is being wound up but a pass.)
    h.mv = h.burst = 0;
    h.tx = h.x;
    h.ty = h.y;
    sim.drive = 0;
    return;
  }
  if (id !== "pure.def") return;
  // A reach that got nothing, just now: it is taken back.
  const missed = sim.events.some((x) => x.k === "reach" && x.e === me.i && !x.ok && sim.n - x.n <= 1);
  if (!missed) return;
  me.stun = Math.min(me.stun, DEF.stun);
  me.rcd = Math.min(me.rcd, Math.round(at(DEF.again, me)));
  const h = sim.handler();
  if (h && h.side !== me.side && h.man === me.i) {
    h.burst = 0;
    const a = sim.arc!;
    if (a.gone?.e === h.i && a.gone.until - sim.n >= 168) a.gone.until = 0;
    if (a.tell?.said === "wrong") delete a.tell.said;
  }
}

function sights(sim: HoopSim, me: Ent): Sight[] {
  const id = own(sim, me);
  if (id === "sig.lockin") {
    const k = def(sim).dead;
    const h = k ? sim.ents[k.h] : undefined;
    if (!h || !deadBall(sim, h)) return pictured(sim, "wall");
    // (The wall stands as long as the dribble is dead.)
    return [{ k: "pic", pic: "wall", e: h.i, x: h.x, y: h.y, at: Math.min(1, (sim.n - (def(sim).last ?? sim.n)) / 30) }];
  }
  if (id === "hot.def") {
    const o = sim.ents.find((e) => e.side !== me.side && e.shot && e.shot.rel < 0 && reachMore(sim, me, e) > 0);
    return [...(o && me.jump > 0 && me.dash ? [{ k: "spot", x: me.dash[0], y: me.dash[1], r: 1.6 } as const] : []), ...pictured(sim, "hand")];
  }
  return [{ k: "trail", e: me.i, of: "hands" }, ...pictured(sim, "streak")];
}

export const DEFENSE: Kind = { step, sights };
