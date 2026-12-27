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
export const TAPES: Partial<Record<Sport, Tape>> = {
  hoops: {
    file: "/sounds/hoops-fd5061de.m4a",
    cuts: {
      woodHard: [
        [0.12, 0.2],
        [0.44, 0.2],
        [0.76, 0.2],
        [1.08, 0.2],
        [1.4, 0.2],
        [1.72, 0.2],
        [2.04, 0.2],
      ],
      stoneHard: [
        [2.36, 0.2],
        [2.68, 0.2],
        [3, 0.2],
        [3.32, 0.2],
        [3.64, 0.2],
        [3.96, 0.2],
        [4.28, 0.2],
      ],
      swish: [
        [4.6, 0.6],
        [5.32, 0.6],
        [6.04, 0.6],
        [6.76, 0.6],
      ],
      chainNet: [
        [7.48, 0.6],
        [8.2, 0.6],
        [8.92, 0.6],
      ],
      rim: [
        [9.64, 0.6],
        [10.36, 0.6],
        [11.08, 0.6],
      ],
      glass: [[11.8, 0.2]],
      squeak: [[12.12, 0.3]],
      whistle: [[12.54, 0.8]],
      horn: [[13.46, 1.054]],
    },
    loud: { swish: 0.9, chainNet: 0.9, glass: 0.9, squeak: 0.5, whistle: 0.6, horn: 0.8 },
  },
  foot: {
    file: "/sounds/foot-f529844b.m4a",
    cuts: {
      catchTwo: [
        [0.12, 0.3],
        [0.54, 0.3],
        [0.96, 0.3],
        [1.38, 0.3],
      ],
      pads: [
        [1.8, 0.3],
        [2.22, 0.3],
        [2.64, 0.3],
        [3.06, 0.3],
      ],
      padsHard: [[3.48, 0.45]],
      cleat: [
        [4.05, 0.18],
        [4.35, 0.18],
        [4.65, 0.18],
        [4.95, 0.18],
      ],
      whistle: [[5.25, 0.506]],
    },
    loud: { cleat: 0.35, whistle: 0.6 },
  },
};
