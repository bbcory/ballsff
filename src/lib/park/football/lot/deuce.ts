/**
 * Park football · the teammate who throws, on a down where the person is the receiver. Pure.
 *
 * The ball goes to HIM or to nobody: winning his man is the play. Open, he gets a good ball as soon as the passer is set. Covered, he gets
 * one he has to fight for, when he calls for it or when the passer can't wait any longer. Smothered, the passer waits for him to come open
 * and then throws it away, or is sacked first: the down is lost. It never goes to somebody else for free.
 * (No dice here: the same down always goes the same way.)
 */
import { CALL_LASTS, type Ent, type PlaySim } from "@/lib/rebuild/play/sim";

export const DEUCE = {
  /** How open he is (the engine's 0 to 1, sim.open): from here a good ball, from here one he can fight for; under that, none. */
  open: 0.6,
  fight: 0.3,
  /** Seconds after the snap before the passer is set: a quick play, any other. */
  set: [0.95, 1.35],
  /** He heard the call this long after it. */
  hears: 0.15,
  /** Seconds after he is set that he waits for his man to come open, and the rush that ends the wait early. */
  waits: 1.7,
  rushed: 0.7,
} as const;

export function deuceThrows(sim: PlaySim, me: Ent) {
  if (sim.phase !== "live" || sim.o.play.kind !== "pass") return;
  const p = sim.open[me.id] ?? 0;
  const set = DEUCE.set[sim.o.play.cat === "short" ? 0 : 1];
  const since = sim.t - sim.callAt;
  const called = since >= DEUCE.hears && since < CALL_LASTS;
  // His eyes are on him from the start: there is nobody else to look at.
  sim.eyes = me.id;
  if (sim.t < (called ? Math.min(set, 0.75) : set)) return;
  const ball = () => void sim.throwTo(me.id, me.y > 16 ? 0.4 : me.y > 8 ? 0.2 : 0.05);
  if (p >= DEUCE.open) return ball();
  if (called && p >= DEUCE.fight) return ball();
  // Out of time, or the rush is on him: a ball to fight for if there is anything there, away if there isn't.
  if (sim.t >= set + DEUCE.waits || sim.pressure >= DEUCE.rushed) return p >= DEUCE.fight ? ball() : void sim.throwAway();
}
