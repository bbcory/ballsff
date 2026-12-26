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
  /** The same in 0.18 s, for JUMP while he lies there. */
  readonly pop: string;
}

export const DIVES: Readonly<Record<string, Dive>> = {
  dvSide: { frames: 29, flat: 4.5, contact: 9, down: 18, angle: 80, left: [0.711, 0.247, 0.001], right: [0.694, 0.36, 0.077], hands: "both", stay: "dgSide", up: "duSide", pop: "dqSide" },
  dvAhead: { frames: 29, flat: 4.5, contact: 9, down: 18, angle: 0, left: [0.074, 0.445, 0.675], right: [-0.068, 0.433, 0.679], hands: "both", stay: "dgAhead", up: "duAhead", pop: "dqAhead" },
  dvDiag: { frames: 29, flat: 4.5, contact: 9, down: 18, angle: 42, left: [0.547, 0.355, 0.419], right: [0.452, 0.417, 0.5], hands: "both", stay: "dgDiag", up: "duDiag", pop: "dqDiag" },
  dvScoop: { frames: 29, flat: 4.5, contact: 8, down: 13, angle: 0, left: [0.042, 0.211, 0.702], right: [-0.037, 0.196, 0.7], hands: "both", stay: "dgAhead", up: "duAhead", pop: "dqAhead" },
  dvOver: { frames: 29, flat: 4.5, contact: 9, down: 18, angle: 0, left: [-0.023, 0.394, 0.669], right: [-0.058, 0.349, 0.672], hands: "both", stay: "dgAhead", up: "duAhead", pop: "dqAhead" },
  dvOne: { frames: 29, flat: 4.5, contact: 9, down: 18, angle: 80, left: [0.699, 0.253, -0.049], right: [0.02, 0.627, 0.029], hands: "left", stay: "dgSide", up: "duSide", pop: "dqSide" },
  dvBack: { frames: 29, flat: 4.5, contact: 9, down: 18, angle: 125, left: [0.574, 0.188, -0.405], right: [0.577, 0.325, -0.39], hands: "both", stay: "dgBack", up: "duBack", pop: "dqBack" },
  dvTop: { frames: 29, flat: 5, contact: 9, down: 18, angle: 0, left: [0.071, 0.208, 0.704], right: [-0.071, 0.202, 0.702], hands: "both", stay: "dgAhead", up: "duAhead", pop: "dqAhead" },
  dvMiss: { frames: 29, flat: 4.5, contact: 9, down: 18, angle: 30, left: [0.427, 0.313, 0.493], right: [0.239, 0.525, 0.581], hands: "both", stay: "dgMiss", up: "duMiss", pop: "dqMiss" },
  dvFeet: { frames: 29, flat: 5, contact: 9, down: 18, angle: 0, left: [0.024, 0.642, 0.168], right: [-0.011, 0.634, 0.172], hands: "both", stay: "dgFeet", up: "duFeet", pop: "dqFeet" },
};
