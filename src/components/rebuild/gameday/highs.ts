/**
 * The catches at the top of a jump (pack nfl-high), one line each. Written by scripts/athlete/football/high_table.py from the drawings: don't edit by hand.
 *
 * Drawn with the ball to his LEFT, on the clock of the other jumps (pressed at 0, off the grass at 2, highest at 10.5, down at 22.5, thirty frames a second); the game lifts him.
 * His hands are beyond the ball and under it, palms back to where it comes from: so from behind him it is in sight.
 */
export interface High {
  readonly frames: number;
  /** His palms are on it; he holds it up there until; then it comes down outside his left shoulder and is tucked at his left side at 22.5. */
  readonly contact: number;
  readonly until: number;
  /** The middle of each palm at `contact`, in his heights from the spot he is on: to his left, up from his soles (the lift left out), ahead of him. */
  readonly left: readonly [number, number, number];
  readonly right: readonly [number, number, number];
}

export const HIGHS: Readonly<Record<string, High>> = {
  hiRun: { frames: 36, contact: 9, until: 15, left: [0.138, 1.100, -0.079], right: [0.156, 1.102, -0.071] },
  hiUp: { frames: 36, contact: 9, until: 15, left: [0.162, 1.094, -0.081], right: [0.177, 1.089, -0.073] },
};
