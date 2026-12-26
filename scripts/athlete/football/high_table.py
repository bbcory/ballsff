"""Writes src/components/rebuild/gameday/highs.ts: what the game has to know of the high catches (two_high.py), measured from the drawing itself. Run it after the pack is written."""
import two_high as D
from two_kit import *

r3 = lambda v: "[" + ", ".join(f"{x:.3f}" for x in v) + "]"
rows = []
for name, (touch, until) in D.MARKS.items():
    m = D.MOVES[name]()
    G, W = fk(norm(m["q"]), m["h"])
    i = int(round(touch))
    at = lambda s: W[i, I("hand" + s)] + rot(G[i : i + 1, I("hand" + s)], np.asarray(ALONG[s]) * 0.064 + np.asarray(PALM[s]) * 0.024)[0]
    rows.append(f'  {name}: {{ frames: {len(W)}, contact: {touch:g}, until: {until:g}, left: {r3(at("p"))}, right: {r3(at("n"))} }},')
open("src/components/rebuild/gameday/highs.ts", "w", encoding="utf8", newline="\n").write(
    """/**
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
"""
    + "\n".join(rows) + "\n};\n")
print("\n".join(rows))
