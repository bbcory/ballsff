/**
 * What of a feel (play/feel.ts) is the picture's: the camera, and how his body follows his legs. A is null: exactly as it was. The legs, the stick and the button are not here.
 */
import type { Feel } from "@/lib/rebuild/play/feel";

export interface Look {
  /** The camera goes after him this fast (a second): it is where he is, and what the ball asks for on top of that comes gently as ever. */
  readonly follow: number;
  /** The look from the side in a jump or a dive, against A's. */
  readonly swing: number;
  /** His body goes round after his legs: how eagerly (a second), and no faster than this (radians a second). */
  readonly eager: number;
  readonly turn: number;
}
export const LOOKS: Readonly<Record<Feel, Look | null>> = {
  A: null,
  // (No swing round him as he goes for it: from the throw to the catch the picture keeps its direction. Cory, Dec 27.)
  B: { follow: 34, swing: 0, eager: 40, turn: 18 },
  C: { follow: 60, swing: 0, eager: 60, turn: 30 },
};
const isFeel = (x: unknown): x is Feel => x === "A" || x === "B" || x === "C";
/** The feel a down is played in: the rules carry it. */
export const feelOf = (sim: object | null | undefined): Feel => {
  const f = (sim as { feel?: unknown } | null | undefined)?.feel;
  return isFeel(f) ? f : "A";
};
/** One asked for in the address (?feel=B): for this visit only, the phone's own choice stays as it is. */
export function askedFeel(): Feel | null {
  const f = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("feel")?.toUpperCase();
  return isFeel(f) ? f : null;
}
