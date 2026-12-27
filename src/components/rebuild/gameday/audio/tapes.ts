/** What is on each sport's tape of recordings. The list itself is written by scripts/sound/pack.ts: don't change it by hand. */
import type { SoundId } from "./bodies";

export type Sport = "hoops" | "foot";
/** Where a take is on the tape, in seconds: from, how long. */
export type Cut = readonly [from: number, long: number];
export interface Tape {
  file: string;
  cuts: Partial<Record<SoundId, readonly Cut[]>>;
  /** Against the others (1, or not there = as the game says it). */
  loud?: Partial<Record<SoundId, number>>;
}
/** Empty until Cory has said yes to the recordings: then nothing is fetched at all. */
export const TAPES: Partial<Record<Sport, Tape>> = {};
