/**
 * Park football · the teammate who throws, on a down where the person is the receiver. Pure.
 *
 * The ball goes to HIM or to nobody: winning his man is the play. Open, he gets a good ball as soon as the passer is set. Covered, he gets
 * one he has to fight for, when he calls for it or when the passer can't wait any longer. Smothered, the passer waits for him to come open
 * and then throws it away, or is sacked first: the down is lost. It never goes to somebody else for free.
 * (No dice here: the same down always goes the same way.)
 */
import { duelWon } from "@/lib/career/nfl/engine/down";
import type { PasserId } from "@/lib/park/football/lot-looks";
import { CALL_LASTS, type Ent, type PlaySim, type ThrowKind } from "@/lib/rebuild/play/sim";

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
  /** Seconds after the snap he has to win his man, when it is the one-on-one. */
  duel: 3,
} as const;
/**
 * The eye TWO ON TWO's passer has (Cory, Dec 27: "the qb was terrible so i didnt get good looks"), for a game against the computer (seconds). Set, he throws the moment the
 * man is open: that is as it was. Who gives up soon looks so much longer (`loud`), and who throws at once looks for so long whether he comes open, or nearly (`young`, `nearly`), and then throws it all the same.
 * (With two people the passer stays as he is: both phones play by the same rules.)
 */
export const EYE = { loud: 0.45, young: 0.3, nearly: 0.5 } as const;

/**
 * The other three who can throw (his pick): each is Deuce with something changed, and the line about him on the picker says what (two/how.ts). Siren is set sooner, waits less and
 * throws it flat. Unc takes longer, puts every ball up high and sends one into tighter cover. Junior lets it go as soon as he is set, covered or not.
 */
export const HANDS: Readonly<Record<PasserId, { set: readonly [number, number]; waits: number; duel: number; fight: number; kind?: ThrowKind; early?: true }>> = {
  calm: DEUCE,
  loud: { set: [0.75, 1.05], waits: 0.9, duel: 2.2, fight: DEUCE.fight, kind: "bullet" },
  old: { set: [1.2, 1.65], waits: 2.3, duel: 3.5, fight: 0.18, kind: "lob" },
  young: { set: [0.7, 0.95], waits: 0, duel: 0, fight: 0, early: true },
};

export function deuceThrows(sim: PlaySim, me: Ent, arm: PasserId = "calm", /** He has the eye. */ eye = false) {
  if (sim.phase !== "live" || sim.o.play.kind !== "pass") return;
  const p = sim.open[me.id] ?? 0;
  const h = HANDS[arm];
  const set = h.set[sim.o.play.cat === "short" ? 0 : 1]!;
  const since = sim.t - sim.callAt;
  const called = since >= DEUCE.hears && since < CALL_LASTS;
  // His eyes are on him from the start: there is nobody else to look at.
  sim.eyes = me.id;
  const ball = () => void sim.throwTo(me.id, me.y > 16 ? 0.4 : me.y > 8 ? 0.2 : 0.05, [0, 0], h.kind);
  if (sim.t < (called ? Math.min(set, 0.75) : set)) return;
  if (h.early) return eye && p < EYE.nearly && sim.t < set + EYE.young && sim.pressure < DEUCE.rushed ? undefined : ball();
  // Receiver against corner (rebuild/play/duel.ts): a break won is the moment and the ball comes at once, into a tight window too
  // (the same rule career's passer has). He is given until DEUCE.duel to win it; then it is the ball to fight for, or away.
  const oo = sim.oo?.me === me.id ? sim.oo : null;
  if (oo) {
    // (When he has won is career's own rule, one function for both.)
    if (duelWon(sim)) return void sim.throwTo(me.id, 0.2, [0, 0], h.kind ?? (me.y > 17 ? "lob" : me.y > 5 ? "touch" : "bullet"));
    if (sim.t < h.duel && sim.pressure < DEUCE.rushed) return;
    return p >= h.fight ? ball() : void sim.throwAway();
  }
  if (p >= DEUCE.open) return ball();
  if (called && p >= h.fight) return ball();
  // Out of time, or the rush is on him: a ball to fight for if there is anything there, away if there isn't.
  if (sim.t >= set + h.waits + (eye && arm === "loud" ? EYE.loud : 0) || sim.pressure >= DEUCE.rushed) return p >= h.fight ? ball() : void sim.throwAway();
}
