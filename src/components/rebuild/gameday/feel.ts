/**
 * What of a feel (play/feel.ts) is the screen's: the stick under the thumb, the camera, and how his body follows his legs. A is null everywhere: exactly as it was.
 * Which one: `?feel=B` in the address for this visit only, else what the button chose last on this phone, else A.
 */
import { type Feel, FEELS, isFeel } from "@/lib/rebuild/play/feel";

export interface Look {
  /** The camera goes after him this fast (a second): it follows where he is, and what the ball asks for on top of that comes gently as ever. */
  readonly follow: number;
  /** The look from the side in a jump or a dive, against A's. */
  readonly swing: number;
  /** His body goes round after his legs: how eagerly (a second), and no faster than this (radians a second). */
  readonly eager: number;
  readonly turn: number;
  /** At a turn the outer foot is down again within so many pictures. */
  readonly plant: number;
}
export const LOOKS: Readonly<Record<Feel, Look | null>> = {
  A: null,
  B: { follow: 34, swing: 0.5, eager: 40, turn: 18, plant: 5 },
  C: { follow: 60, swing: 0, eager: 60, turn: 30, plant: 4 },
};

/** Pushed this share of the way it is full speed; below it he walks. (Back under `keep` before a run is a walk again: a thumb on the line doesn't make him stutter.) */
export const STICKS = { dead: 0.12, full: 0.4, keep: 0.32, walk: 0.45 } as const;
/** The stick's length for a thumb pushed `share` of the way to the rim, tight feels only. `ran` = he was running already. */
export function pushed(share: number, ran: boolean): number {
  if (share < STICKS.dead) return 0;
  return share >= (ran ? STICKS.keep : STICKS.full) ? 1 : 0.2 + (STICKS.walk - 0.2) * Math.min(1, (share - STICKS.dead) / (STICKS.full - STICKS.dead));
}

const KEY = "bb-football-feel";
export function feelNow(): Feel {
  if (typeof window === "undefined") return "A";
  const q = new URLSearchParams(window.location.search).get("feel")?.toUpperCase();
  if (isFeel(q)) return q;
  try {
    const v = window.localStorage.getItem(KEY);
    return isFeel(v) ? v : "A";
  } catch {
    return "A";
  }
}
export function keepFeel(f: Feel): void {
  try {
    window.localStorage.setItem(KEY, f);
  } catch {
    // (A phone that keeps nothing: for this visit.)
  }
}
export const nextFeel = (f: Feel): Feel => FEELS[(FEELS.indexOf(f) + 1) % FEELS.length]!;
/** The feel a down is played in: the rules carry it. */
export const feelOf = (sim: object | null | undefined): Feel => {
  const f = (sim as { feel?: unknown } | null | undefined)?.feel;
  return isFeel(f) ? f : "A";
};
