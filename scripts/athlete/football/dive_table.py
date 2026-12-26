"""Writes src/components/rebuild/gameday/dives.ts: what the game has to know of each dive (two_dive.py), measured from the drawing itself. Run it after the pack is written."""
import os

import two_dive as D
from two_kit import *

OUT = "src/components/rebuild/gameday/dives.ts"
r3 = lambda v: "[" + ", ".join(f"{x:.3f}".rstrip("0").rstrip(".") if abs(x) > 5e-4 else "0" for x in v) + "]"
rows = []
for name, (flat, touch, down) in D.MARKS.items():
    m = D.MOVES[name]()
    G, W = fk(norm(m["q"]), m["h"])
    i = int(round(touch))
    # (The middle of the arcade man's palm: athlete.ts `palm`.)
    at = lambda s: W[i, I("hand" + s)] + rot(G[i : i + 1, I("hand" + s)], np.asarray(ALONG[s]) * 0.064 + np.asarray(PALM[s]) * 0.024)[0]
    way, hands, stay, up, pop = D.HOW[name]
    rows.append(f'  {name}: {{ frames: {len(W)}, flat: {flat}, contact: {touch}, down: {down}, angle: {way}, left: {r3(at("p"))}, right: {r3(at("n"))}, hands: "{hands}", stay: "{stay}", up: "{up}", pop: "{pop}" }},')
open(OUT, "w", encoding="utf8", newline="\n").write(
    """/**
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
"""
    + "\n".join(rows)
    + "\n};\n"
)
print("\n".join(rows))
