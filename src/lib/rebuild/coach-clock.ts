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
export function takesTimeout(left: number, timeouts: number, firstDown: boolean, /** The person calls them himself: the coach only steps in when it gets tight. */ his = false): boolean {
  if (timeouts <= 0 || left <= 0 || left > 120 || (his && left > 40)) return false;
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

/** THE SWITCH for two-point tries in games that begin now, in the new look: the coach's card without the dice, and the person's own choice after his offense's touchdown. */
export const TWO_TRIES = { on: true };
/** How often a try the computer makes by itself is good. */
export const TWO_GOOD = 0.47;
/**
 * The coach's card. `lead`: his points more (or fewer) once the six are up. `left`: seconds left in the quarter. (Watched, Dec 31, 2026, 33,148 touchdowns: half of all tries were dice, one touchdown in thirty whatever
 * the score, once with the lead there for a kick.)
 */
export function goesForTwo(lead: number, q: number, left: number): boolean {
  if (q === 3) return lead === -2;
  if (q < 4) return false;
  if ([-2, -5, -9, -10, -16, 5].includes(lead)) return true;
  return (lead === 1 && (q > 4 || left < 420)) || (lead === -8 && (q > 4 || left < 600));
}
/** Is it a question at all? When the card says two, and in the fourth quarter of a game still open. Else it is kicked without asking (watched, Dec 31, 2026: one time in eight to ten; screens only, the game still writes down his answer). */
export const asksForTwo = (lead: number, q: number, left: number): boolean => goesForTwo(lead, q, left) || (q >= 4 && Math.abs(lead) <= 16);
/** What the coach says to a person who has the choice: one plain line. */
export function tryAdvice(lead: number, q: number, left: number): string {
  if (!goesForTwo(lead, q, left)) return lead === 0 ? "The kick puts us ahead." : lead === -1 ? "The kick ties it." : "Coach takes the kick.";
  return { "-2": "A two ties it.", "-5": "A two makes it a field goal game.", "-8": "A two now, and the next touchdown can win it.", "-9": "A two makes it a touchdown and a kick.", "-10": "A two makes it one score.", "-16": "A two makes it two scores.", "1": "A two puts us up a field goal.", "5": "A two puts us up a touchdown." }[String(lead)] ?? "Coach goes for two.";
}
