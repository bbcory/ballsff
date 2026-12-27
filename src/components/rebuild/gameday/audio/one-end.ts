/**
 * ONE ON ONE: the second after the fourth ball (park/menu/one-end.tsx). The balls climb and stop on a note that wants another one; only a new
 * best closes it. So an ordinary go ends open, and the next one is a tap away. Everything here is gone the moment he taps.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { SoundId } from "./bodies";
import type { Cue } from "./ear";
import { playCues, readyMade, sinceRoar, stopMade } from "./play";

export type OneEnd = "ball" | "total" | "best";
export const ONE_END: readonly SoundId[] = [
  "oneBall",
  "oneGold",
  "oneNone",
  "oneTotal",
  "oneBest",
  "fenceRoar",
];
/** How far up each ball is, in half tones: the fourth is the open one. */
export const CLIMB = [0, 2, 4, 7] as const;
/** The most one ball can be. */
const GOLD = 10;
/** Balls longer apart than this (seconds) are not of one go. */
const APART = 0.6;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

let nth = 0;
let last = -9;
let turn = 0;
/** What is heard for one of the three, `now` in seconds: worked out apart from playing it. */
export function oneEndCues(
  what: OneEnd,
  points: number,
  now: number,
  /** Seconds since the people last went up. */ roar = 99,
): Cue[] {
  const cue = (id: SoundId, vol: number, rate = 1, late = 0): Cue => ({
    id,
    take: turn++ % 3,
    vol,
    pan: 0,
    rate,
    at: now + late,
  });
  if (what === "ball") {
    nth = now - last < APART ? nth + 1 : 0;
    last = now;
    if (points <= 0) return [cue("oneNone", 0.16)];
    const rate = 2 ** (CLIMB[clamp(nth, 0, 3)]! / 12);
    const k = clamp(points / GOLD, 0, 1);
    return [
      cue("oneBall", 0.24 + 0.32 * Math.sqrt(k), rate),
      ...(points >= GOLD ? [cue("oneGold", 0.34, rate)] : []),
    ];
  }
  last = -9;
  // (Under the fourth ball, an octave and more below it. Nothing at all is no hit.)
  if (what === "total") return points > 0 ? [cue("oneTotal", 0.5)] : [];
  // (They have only just been up for the last basket or the last ball: once is enough.)
  return [cue("oneBest", 0.95), ...(roar < 5 ? [] : [cue("fenceRoar", 0.34, 1, 0.09)])];
}

/**
 * Call it as each happens, beside the haptics. `points`: the ball's own, or the whole go's for "total" (0: silent). It keeps to the Sound setting and the
 * arcade look, and does nothing where there is no sound.
 */
export function oneEndSound(what: OneEnd, points = 1) {
  if (typeof window === "undefined" || !arcadeOn()) return;
  readyMade(ONE_END);
  playCues((now) => oneEndCues(what, points, now, sinceRoar()));
}
/** He has tapped, or it is gone for any other reason: whatever still rings fades within a few hundredths of a second. */
export function oneEndQuiet() {
  last = -9;
  stopMade(ONE_END);
}
