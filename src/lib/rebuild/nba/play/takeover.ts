/**
 * Rebuild NBA · Gameday — a takeover at full power: what the next three trips each way are like while it is on. Pure.
 *
 * Only for the person's own man, in an arcade career game where he turns it on himself (`career.tap`). Everywhere else a takeover is what it
 * was: the numbers in career.ts. These come on top of those, so its rarity still counts. Each kind changes one thing he can see:
 *   fin  Nobody keeps him from the rim: faster with the ball, he takes off from further out, and bodies in the way don't matter.
 *   sht  A hand in his face doesn't matter: every jump shot is worth what an open one is, with more room for the thumb.
 *   ply  He makes everybody a shooter: passes get there fast and are never picked off, what they lead to drops, and his moves freeze his man.
 *   def  Nothing for the other side near him: his man and anybody he gets to miss, his hands find the ball, he keeps up with anybody, and his team scores going
 *        the other way.
 *   reb  Every ball off the rim is his, and he puts it straight back in.
 */
import type { Ent, HoopSim } from "./sim";
import { asBefore, LIVE } from "./takeovers/base";

export type Take = "fin" | "sht" | "ply" | "def" | "reb";
export const FULL = {
  /** Speed with the ball, added to his dunking and jumping (points), and to anything at the rim (make chance). */
  fin: { speed: 0.09, legs: 16, make: 0.2 },
  /** How open every jump shot is at the least (1 = nobody near), what it is worth on top, and steps added to the perfect window. */
  sht: { open: 0.4, make: 0.13, window: 1.5 },
  /** A teammate's shot off his pass, how much faster it gets there (feet a second), and steps a move freezes his man longer. */
  ply: { make: 0.26, zip: 10, freeze: 12 },
  /** Off any shot within `near` feet of him, off everybody else's (the whole team gets after it), on his team's shots in the first six seconds going the other way, his speed on defense, and what his hands get to (steal chance). */
  def: { make: 0.13, near: 7, others: 0.08, run: 0.15, speed: 0.07, hands: 0.35 },
  /** His pull on a rebound, his shot right after one, and how far off he still gets there (feet). */
  reb: { pull: 110, make: 0.3, reach: 11 },
} as const;

const OF: Record<string, Take> = { "sig.downhill": "fin", "sig.zone": "sht", "sig.maestro": "ply", "sig.lockin": "def", "sig.glass": "reb" };
const KINDS: ReadonlySet<string> = new Set(["fin", "sht", "ply", "def", "reb"]);

/** The kind of the one this man has on right now, whichever way that kind works; null for everybody else. */
export function lit(sim: HoopSim, e: Ent | null | undefined): Take | null {
  const c = sim.career;
  if (!c?.tap || !sim.arc || !e || sim.n >= sim.sigUntil || e.team !== c.team || e.pl.id !== c.id) return null;
  const k = e.pl.cx?.kind ?? OF[e.pl.cx?.sig ?? ""];
  return k && KINDS.has(k) ? (k as Take) : null;
}
/** Which one he has on at full power, the way all three of a kind share it. Null as well for a kind where each has its own thing by now (takeovers/base.ts LIVE). */
export function taking(sim: HoopSim, e: Ent | null | undefined): Take | null {
  const k = lit(sim, e);
  return k && (!LIVE.has(k) || asBefore(e)) ? k : null;
}
/** His teammates get him the ball: any takeover that is about scoring or making others score. */
export function feeds(sim: HoopSim, me: Ent | null | undefined): boolean {
  const k = lit(sim, me);
  return k === "fin" || k === "sht" || k === "ply";
}
/** His takeover is a stopper's: what his team gets out of running the other way before they are back. */
export const runs = (sim: HoopSim, e: Ent): number => (sim.career?.tap && sim.arc && sim.n - sim.arc.turned.n < 360 && e.team === sim.career.team && taking(sim, sim.me()) === "def" ? FULL.def.run : 0);
/** What the person's man takes off a shot by `e`, by being near it. */
export function smothers(sim: HoopSim, e: Ent): number {
  const me = sim.career?.tap && sim.arc ? sim.me() : null;
  if (!me || me.side === e.side || me.stun > 0 || taking(sim, me) !== "def") return 0;
  return Math.hypot(me.x - e.x, me.y - e.y) < FULL.def.near ? FULL.def.make : FULL.def.others;
}
