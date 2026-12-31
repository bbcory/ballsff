/**
 * The end of a game at the Lot, new look: before the card one sees how they take it, as after a career game (rebuild/gameday/last-whistle.ts has the scene; this only says who
 * won it and whom they run to). A picture only: the game is over and counted.
 */
import { decided, type LastWhistle } from "@/components/rebuild/gameday/last-whistle";
import type { PlaySim } from "@/lib/rebuild/play/sim";

/** Seconds it is seen before the card comes, if nobody taps: long enough for the two who bump and for a few steps of those who walk off. */
export const LOT_SEEN = 3.4;
/** `sim`: the last down as it ended. `won`: this phone's side won. `d`: this phone's man was on defense in it. */
export function lotEnd(sim: PlaySim, me: string, won: boolean, d: boolean, score: readonly [number, number]): LastWhistle | null {
  const r = sim.result;
  if (!r) return null;
  const mine = d ? "d" : "o", side = won ? mine : mine === "o" ? "d" : "o";
  // (A down that went the offense's way was made by the one who caught it or ran it, any other by whoever stopped it.)
  const forO = r.td ? !r.defTd : !/^(int|fum|sack|inc|away)$/.test(r.kind) && r.yards > 1, by = forO ? (r.target ?? null) : (r.by ?? null);
  const men = sim.ents.map((e) => ({ id: e.id, side: e.side, role: e.role, ovr: e.p.ovr }));
  return { won: side, me, hero: decided(men, side, { by, good: (side === "o") === forO }, { id: me, good: won }), big: Math.abs(score[0] - score[1]) <= 8, clear: true };
}
