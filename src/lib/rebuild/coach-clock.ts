/**
 * What the coaches do with the last minutes of a half (Dec 31, 2026). Watched first: one first half in five ended in field goal range without a kick, the timeouts were gone by 1:20, a team down a
 * touchdown in overtime punted the game away, and the computer handed the ball off with eighteen seconds left and four points behind. Both teams, in games a person calls or plays (Franchise against
 * the computer, Career), and only in games begun with it (`SimOptions.wise`): a game left in the middle is played again from its first snap. Everything the computer plays by itself is as it was. Pure.
 */

/** THE SWITCH for games that begin now, in the new look. */
export const COACH_CLOCK = { on: true };

/** Seconds from one snap to the next when the clock keeps running and they hurry: the play and the run back to the line. */
export const NEXT_SNAP = 20;

/** With so little left he kicks now, whatever down it is: with a timeout one more play fits in, without one it doesn't. */
export const kicksNow = (clock: number, timeouts: number): boolean => clock <= (timeouts > 0 ? 8 : NEXT_SNAP);

/**
 * The offense is level or behind in the last two minutes and the clock is running: does the coach take a timeout? `left`: seconds left in the half. Over a minute only when the play brought no first down,
 * and one is kept; under a minute after every play, the last one only from 0:40.
 */
export function takesTimeout(left: number, timeouts: number, firstDown: boolean): boolean {
  if (timeouts <= 0 || left <= 0 || left > 120) return false;
  if (left > 60) return timeouts > 1 && !firstDown;
  return timeouts > 1 || left <= 40;
}

/**
 * No timeout left, the clock running, in range: they run up and spike it, so the kick is not a scramble. How many seconds run off before the spike, or null: no spike. `left`: seconds left when the last play
 * ended; `down`: the down that is next.
 */
export function spikesAfter(left: number, timeouts: number, down: number): number | null {
  if (timeouts > 0 || down > 3 || left < 9 || left > NEXT_SNAP + 13) return null;
  return left > 16 ? 13 : 6;
}

/** What a play-caller has to know about the clock. `left`: seconds left in the half, `lead`: his own points more (or fewer). */
export interface Late {
  q: number;
  left: number;
  lead: number;
}
export type Hurry = "score" | "burn" | null;
/** Must they score (throw, along the sidelines), or run the clock out? Neither, and the down decides, as ever. */
export function hurryOf(l: Late | undefined): Hurry {
  if (!l) return null;
  if (l.q >= 4) {
    if (l.lead < 0 && (l.left <= 120 || (l.lead < -8 && l.left <= 480))) return "score";
    if (l.lead > 0 && l.left <= 240) return "burn";
    if (l.lead === 0 && l.left <= 60) return "score";
    return null;
  }
  return l.q === 2 && l.lead <= 0 && l.left <= 60 ? "score" : null;
}
