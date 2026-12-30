/**
 * Rebuild NBA · Gameday — the three defense takeovers, each with its own thing. Pure. How to build one: base.ts.
 *
 * Lockdown (sig.lockin): cut off the right way, he has to pick the ball up. Rim Protector (hot.def): he gets there from the other side. Nightmare (pure.def): a miss costs him nothing.
 */
import { CT } from "../court";
import type { Ent, HoopSim } from "../sim";
import { mem, moment, own, owns, rare, type Kind, type Sight } from "./base";

export const DEF = {
  /** Lockdown: how long the dribble stays dead (steps), Bronze to Legend. A screen on his man this near (feet) ends it. */
  dead: [96, 210] as const,
  screen: 3,
  /** Rim Protector: feet more that his block reaches, Bronze to Legend, on a shot this near the rim; and how short of the shooter he lands. */
  reach: [2.5, 5] as const,
  lane: 14,
  short: 3.4,
  /** Nightmare: steps off balance and before he can go again, Bronze to Legend. */
  stun: 3,
  again: [28, 14] as const,
} as const;

const at = (of: readonly [number, number], e: Ent) => of[0] + (of[1] - of[0]) * rare(e);
const rim = (e: { x: number; y: number }) => Math.hypot(e.x - CT.rimX, e.y - CT.rimY);

interface Def {
  /** Lockdown: the man whose dribble is dead, who did it, and until when at the latest. */
  dead?: { h: number; by: number; until: number };
}
const def = (sim: HoopSim): Def => (mem(sim).def ??= {}) as Def;

// ── Lockdown ────────────────────────────────────────────────────────────────

/** `d` has stopped `h` cold (arcade.ts, the wall). */
export function cutOff(sim: HoopSim, h: Ent, d: Ent) {
  if (!owns(sim, d, "sig.lockin")) return;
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
}

// ── the three, every step ───────────────────────────────────────────────────

function step(sim: HoopSim, me: Ent) {
  const id = own(sim, me);
  // His block, his steal: that is the moment of the other two.
  const got = id === "hot.def" ? "block" : id === "pure.def" ? "steal" : null;
  const his = got ? sim.events.find((x) => x.k === got && x.by === me.i && sim.n - x.n <= 1) : undefined;
  if (his && mem(sim).mom?.n !== sim.n - 1) moment(sim, me);
  if (id === "sig.lockin") {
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
    return h && deadBall(sim, h) ? [{ k: "spot", x: h.x, y: h.y, r: 2.2 }] : [];
  }
  if (id === "hot.def") {
    const o = sim.ents.find((e) => e.side !== me.side && e.shot && e.shot.rel < 0 && reachMore(sim, me, e) > 0);
    return o && me.jump > 0 && me.dash ? [{ k: "spot", x: me.dash[0], y: me.dash[1], r: 1.6 }] : [];
  }
  return [{ k: "trail", e: me.i, of: "hands" }];
}

export const DEFENSE: Kind = { step, sights };
