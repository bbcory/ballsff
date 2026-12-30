/**
 * The two benches answer what their own five just did (arcade): off their seats for a dunk, a three, a block, broken ankles or a basket with the foul,
 * and down on their knees with it when it was done to them. Before this both sat in the crowd's own rhythm: the visitors' bench jumped for the home side
 * and never for itself.
 *
 * Only two times a side; what they do with it is in the crowd's own paint (arcade-arena.ts), so there is nothing more to draw.
 */
import type { Ev } from "@/lib/rebuild/nba/play/sim";

/** Pure: whose bench is up for this, and for how much (1 a dunk or a block, less for a three). Null: nobody's. */
export function upFor(ev: Ev, teamOf: (i: number) => 0 | 1 | undefined): { team: 0 | 1; k: number } | null {
  const at = (i: number, k: number) => {
    const team = teamOf(i);
    return team === undefined ? null : { team, k };
  };
  if (ev.k === "make") return ev.kind === "dunk" ? at(ev.e, 1) : ev.pts === 3 && ev.kind !== "ft" ? at(ev.e, 0.7) : null;
  if (ev.k === "block") return at(ev.by, 1);
  if (ev.k === "down") return ev.how === "stumble" ? null : at(ev.by, 1);
  if (ev.k === "foul") return ev.shots === 1 ? at(ev.on, 0.85) : null;
  return null;
}
