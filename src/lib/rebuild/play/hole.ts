/**
 * The back against the man in the hole. Pure rules (the sim moves the men, play/sim.ts `gap`).
 *
 * The same shape as receiver against corner (duel.ts): something to read, something to do, something he sees.
 *  - The ball is his. He runs behind his line with patience; one linebacker nobody blocks waits in the hole.
 *  - He shows which side he fills. Shoulders only: a fake, he comes back. His hips too: he is going.
 *  - A flick the OTHER way as he goes, and the back is through, at a burst. Before he goes, he goes with you. Into him, or nothing at all: he is there, and the
 *    man-to-man of the open field (arcade.ts) starts right on the line.
 * The thumb decides who wins it; ratings decide how much time there is and how much is won.
 */
import type { Player } from "../types";
import type { Way } from "./duel";

export const HOLE = {
  /** Seconds after the handoff that he first shows a side, and between one show and the next. */
  first: [0.28, 0.5] as const,
  next: [0.12, 0.26] as const,
  /** Shoulders first; if it is real his hips go this much later, and he goes this much after the shoulders. */
  sink: 0.2,
  goes: 0.5,
  /** This long after he has gone a flick is still good; the first part of it, from his hips on, is perfect. */
  after: 0.13,
  fakes: 0.4,
  /** At most so many fakes: then it is real. */
  most: 1,
  /** How fast he goes while he waits for it, and how far behind the line. */
  patient: 0.5,
  behind: -1.5,
  /** Through: how long the man in the hole is beaten (perfect, good), how far to the side it goes, the burst, and how long nobody who is blocked can reach him. */
  beat: [1.25, 0.85] as const,
  side: 1.9,
  burst: 1.16,
  burstFor: 0.4,
  slip: 0.45,
  /** The next man starts for him this long after: time to see him come. */
  breath: 0.3,
  /** The line drives its men apart there, so that he can see down it: how far to each side it is clear, and how fast it opens (yards a second). */
  clear: 2.9,
  opens: 4.2,
  /** Who waits behind him: across from the hole and how deep, nearest first. One after another, each with something to read. */
  behindHim: [[-1.7, 6.2], [2, 7.8], [0, 10.5]] as const,
  /** Not through: he has him lined up, and the man is there this much faster. */
  lined: 0.14,
  meets: 1.3,
  /** A right move in time can't be stopped while his legs are fresh: the worth it needs (arcade.ts, how tired the last moves have made him). */
  fresh: 0.86,
  /** The men behind him come this much faster than on an ordinary run: it is their one chance at him. */
  chase: 1.07,
  /** Straight at it: it is quick, and he is only half a step wrong. */
  straight: 0.3,
} as const;

export interface Show {
  way: Way;
  real: boolean;
  at: number;
  sinks: number;
  goes: number;
}
export type HoleSays = "through" | "there" | "soon" | "straight" | "late";
/** His flick, against what the man in the hole is showing. `up`: he just hits it. */
export function atHole(f: Way | 0, show: Show | null, t: number): { says: HoleSays; grade: 0 | 1 | 2 } {
  if (f === 0) return { says: "straight", grade: show?.real && t >= show.sinks ? 1 : 0 };
  if (!show || !show.real || t < show.sinks) return { says: show && f === show.way && show.real ? "there" : "soon", grade: 0 };
  if (f === show.way) return { says: "there", grade: 0 };
  return { says: "through", grade: t <= show.goes ? 2 : 1 };
}

const a = (p: Player, k: "agi" | "elu" | "vis" | "acc" | "awr" | "pur" | "tak") => (p.a as Partial<Record<string, number>>)[k] ?? 70;
/** Seconds more (or fewer) that he is beaten: feet against how he reads the ball. */
export const holeMore = (r: Player, d: Player) => Math.max(-0.25, Math.min(0.35, (a(r, "elu") * 0.5 + a(r, "agi") * 0.5 - a(d, "pur") * 0.5 - a(d, "awr") * 0.5) * 0.01));
/** How much later his hips follow his shoulders: a better one hides it longer. */
export const hides = (d: Player) => Math.max(-0.04, Math.min(0.07, (a(d, "awr") - 76) * 0.004));
