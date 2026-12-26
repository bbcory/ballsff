/**
 * Which Park field the next football game is played on. Empty = the stadium, exactly as before. Kept apart from the
 * fields themselves so asking costs nothing (as lib/park/court.ts is for basketball). The football stage
 * (components/rebuild/gameday/stage3d.ts) asks when it makes its arena.
 */
export interface ParkField {
  id: "lot";
  /** The lighter build, for a weak phone. */
  lite: boolean;
  /** The game's yard at the place's near goal line, and how long it is between the goal lines (lib/park/football/rules.ts LOT). */
  from: number;
  len: number;
}
let on: ParkField | null = null;
export const parkField = () => on;
export const setParkField = (id: ParkField["id"] | null, lite = false) => void (on = id ? { id, lite, from: 50, len: 50 } : null);
