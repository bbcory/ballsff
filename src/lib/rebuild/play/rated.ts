/**
 * Arcade career: what the ratings of the one man the person plays are worth on top of the game's own formulas (`PlayOptions.rated`). The builder's rule
 * is that a person has to notice 68 against 88 within a game, in the thing the rating is named after. Everything here starts from nothing at 60 and only
 * grows, so nobody made before plays worse than he did; left out, today's game, franchise and everybody else are exactly what they were. Pure.
 */
import type { AttrKey, Player } from "../types";

/** Points over 60, each worth `k`. */
export const up = (p: Player, key: AttrKey, k: number) => Math.max(0, (p.a[key] ?? 60) - 60) * k;

/** Off a blocker: the right move against how he is set. */
export const RUSH = {
  /** Bull: yards the blocker goes back, over this long (Power rush, some Strength), and time off his hold. */
  drive: (p: Player) => up(p, "prp", 0.085) + up(p, "str", 0.045),
  driveFor: 0.42,
  bull: (p: Player) => up(p, "prp", 0.009),
  /** Around him or across his face: this much more of his hold is gone, which is most of it for the best (Finesse rush). */
  past: (p: Player) => up(p, "prf", 0.024),
  /** On a run: through him (Run stopping, some Strength). */
  shed: (p: Player) => up(p, "rsh", 0.012) + up(p, "str", 0.008),
  /** The wrong one costs him less, and he is ready again sooner (Agility). */
  forgive: (p: Player) => up(p, "agi", 0.008),
  again: (p: Player) => up(p, "agi", 0.014),
  /** Free: his first steps to the quarterback (Acceleration), for this long. */
  burst: (p: Player) => up(p, "acc", 0.003),
  burstFor: 0.9,
  /** Off with the snap, and past his man before he is set: how often, and when he is by him (Acceleration). */
  jump: (p: Player) => up(p, "acc", 0.003),
  jumpAt: 0.9,
  /** He reads the blocker wrong, sees it in time and changes his hands: how often a wrong move becomes the right one (Awareness). */
  fix: (p: Player) => up(p, "awr", 0.02),
};
/** Chasing the ball: speed over his own (Pursuit). */
export const CHASE = (p: Player) => up(p, "pur", 0.0035);
/** He has him, or nearly: a tackle he would have missed that he makes after all, how much farther he reaches, and yards the runner doesn't fall forward (Tackling). */
export const TACKLE = { again: (p: Player) => up(p, "tak", 0.03), reach: (p: Player) => up(p, "tak", 0.016), stop: (p: Player) => up(p, "tak", 0.055) };
/** Rushing, with the throw going by him: he gets a hand up (Ball skills), the farther from its way the better he feels it coming (Zone coverage). */
export const BAT = { odds: (p: Player) => up(p, "bsk", 0.0036), near: (p: Player) => 1.4 + up(p, "zon", 0.035), pick: 0.12 };
/**
 * They know who he is, the passer too (`rid`: how often he gets rid of it with this man on him: a pressure and no sack): the better he is as a whole, the more help the line gives against him (seconds more on a pass, on a run). It keeps what a good
 * one gets done in a game about where it was, while each rating by itself still shows.
 */
export const RESPECT = { pass: (p: Player) => known(p) * 2.6, run: (p: Player) => known(p) * 1.1, rid: (p: Player) => known(p) * 0.5 };
/** 0 at 60, all of it from 80 on: one rating more must not cost him at another. */
const known = (p: Player) => Math.max(0, Math.min(1, (p.ovr - 60) / 20));
