/**
 * Is this kick blocked? The rule only: no picture, no screen. Cory's yes: Dec 31, 2026, for franchises and careers begun in the new look from then on
 * (RebuildSave.blk, CareerPlayer.blk); KICK_BLOCKS.on switches all of it off.
 *
 * Rare, as in real games: about 2 in 100 field goals, 1 in 125 extra points (never more often than in the league, and nothing makes it more likely), about 1 in 200 punts. More often after a bad snap,
 * and when a kick by hand is let go late (they are on him by then; too early costs aim and power, not this).
 * One roll from a seed: the same seed gives the same answer on every phone. Whoever asks takes the seed from the game and
 * the down, never from the clock on the wall.
 *
 * Where the ball ends up and who has it is the game's business. The picture is Stage.kickBlocked(by).
 */
import { FEEL, type KickKind } from "./play/kick-hand";
import { seeded } from "./ratings";

export const KICK_BLOCKS = { on: true };

/** The chance with a clean snap and a kick in time; how many times as likely after a bad snap, and at the very latest; the most it can ever be. */
export const BLOCK = { goal: 0.019, extra: 0.008, punt: 0.005, badSnap: 4, late: 4, most: { goal: 0.2, punt: 0.06 } } as const;

/** A punt brought back goes all the way this often, in the same saves (2024 and 2025: 21 of the league's 1,700; until now never here). */
export const PUNT_ALL_THE_WAY = 0.0125;

export interface BlockAsk {
  kind: KickKind;
  /** The snap was high, low or slow. */
  badSnap?: boolean;
  /** By hand: seconds after the right moment (Pull.late; under 0 = too early). Left out for the computer's kicks. */
  late?: number;
}

/** 0 to 1. A kickoff has nobody in front of it. */
export function blockChance({ kind, badSnap, late = 0 }: BlockAsk): number {
  if (kind === "kickoff" || kind === "onside") return 0;
  if (kind === "xp") return BLOCK.extra;
  const what = kind === "punt" ? "punt" : "goal";
  const slow = Math.max(0, Math.min(1, (late - FEEL.clean) / (FEEL.worst - FEEL.clean))) || 0;
  return Math.min(BLOCK.most[what], BLOCK[what] * (badSnap ? BLOCK.badSnap : 1) * (1 + (BLOCK.late - 1) * slow));
}

/** Null = it gets away. Otherwise the place in the line of the one who got it (one of `line`, e.g. the rushers' ids): the same one every time. */
export function blockedBy<T>(ask: BlockAsk, seed: number, line: readonly T[]): T | null {
  if (!KICK_BLOCKS.on || !line.length) return null;
  // (Its own roll: the same seed may already have decided the kick itself.)
  const dice = seeded(seed ^ 0x51ab0c7d);
  // (A late kick is measured against the same roll: being late can only make it worse, never save it.)
  if (dice.next() >= blockChance(ask)) return null;
  return line[Math.floor(dice.next() * line.length)] ?? null;
}
