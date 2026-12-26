/**
 * One run of balls in the jump-ball practice (Park's catch practice; the screen's `flow`). Pure: which ball comes next and what counts.
 *
 * The first `alone` balls he has to himself; from the next one a corner is on him, who gets better the longer the run of catches is.
 * It counts catches in a row and his best. When he covers ("corner"), a stop counts instead of a catch.
 */
import type { AirEnd, AirMode } from "./air-practice";

/** How good the corner is at the start of a run, per catch in a row, and at most (0 to 1). */
export const RUN = { level: 0.1, per: 0.05, most: 0.9 };

/** The ball numbered `k` (from 0): alone, or with the corner; unless he chose to cover. */
export const runMode = (k: number, alone: number, chosen: AirMode): AirMode => (chosen === "corner" ? "corner" : k < alone ? "alone" : "covered");
/** How good the computer's man is after `row` catches in a row. */
export const runLevel = (row: number) => Math.min(RUN.most, RUN.level + Math.max(0, row) * RUN.per);
/** Did that ball go his way? */
export const runGood = (mode: AirMode, kind: AirEnd["kind"]) => (mode === "corner" ? kind === "picked" || kind === "knocked" : kind === "caught" || kind === "saved");
/** The count after a ball: one more in a row, or back to nothing; the best never goes down. */
export const runCount = (was: { row: number; best: number }, good: boolean) => {
  const row = good ? was.row + 1 : 0;
  return { row, best: Math.max(was.best, row) };
};
