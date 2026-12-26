/**
 * The dives of free football (pack nfl-dive), one line each. Written by scripts/athlete/football/dive_table.py from the drawings: don't edit by hand.
 *
 * All of them are drawn to his LEFT, on the spot, facing as he faced at the press; the game carries him, slide and all, and lifts him while he is up.
 */
export interface Dive {
  /** Frames in all (30 a second); he is flat, his palms are on the ball, he first touches the grass. The time between them may be stretched. */
  readonly frames: number;
  readonly flat: number;
  readonly contact: number;
  readonly down: number;
  /** Degrees from the way he faces to the way he flies: 0 straight ahead, 90 to his left. */
  readonly angle: number;
  /** The middle of each palm at `contact`, in his heights from the spot he is on: to his left, up from his soles (the lift left out), ahead of him. */
  readonly left: readonly [number, number, number];
  readonly right: readonly [number, number, number];
  readonly hands: "both" | "left" | "right";
  /** What he does when he stays down (goes round), and how he gets up and runs: both begin as the dive ends. */
  readonly stay: string;
  readonly up: string;
}

export const DIVES: Readonly<Record<string, Dive>> = {
  dvSide: { frames: 29, flat: 4.5, contact: 9, down: 18, angle: 80, left: [0.707, 0.202, 0.058], right: [0.688, 0.317, 0.143], hands: "both", stay: "dgSide", up: "duSide" },
};
