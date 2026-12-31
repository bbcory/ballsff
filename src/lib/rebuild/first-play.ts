/**
 * Somebody's very first game (new look, Dec 31, 2026): the first play waits for him. He has the ball, nobody comes at him until his thumb has moved (WAIT_MOST at the
 * longest, one tap skips it), and the lesson stands there until he has done it once. Armed only by "play the computer" on a phone that has never started a game; the game
 * that is up takes it and it is gone when that game is left. So: never in the second game, never online, never at Park, never in the old look.
 */
export const WAIT_MOST = 20_000;

export interface FirstPlay {
  /** Still his first game. */
  on: boolean;
  /** The rush has been let go: by his thumb, by a skip, or by the clock. It never holds again. */
  gone: boolean;
  /** When the waiting began (the game's own clock, ms). */
  since: number | null;
  moved: boolean;
  threw: boolean;
  skipped: boolean;
}

const off = (): FirstPlay => ({ on: false, gone: false, since: null, moved: false, threw: false, skipped: false });
export const first: FirstPlay = off();

export function armFirstPlay(yes: boolean): void {
  Object.assign(first, off(), { on: yes });
}
export const leaveFirstPlay = () => armFirstPlay(false);

/** Is the other side held still right now? `ready`: he has the ball and the play is live. */
export function waitsForHim(now: number, ready: boolean): boolean {
  if (!first.on || first.gone || !ready) return false;
  first.since ??= now;
  if (now - first.since >= WAIT_MOST) first.gone = true;
  return !first.gone;
}
/** His thumb did something: the game is on. */
export function thumbMoved(): void {
  if (first.on) first.gone = true;
}
export function skipFirstPlay(): void {
  if (first.on) Object.assign(first, { gone: true, skipped: true });
}
/** Football's two lessons, until each is done once (or skipped). */
export const stillTeaching = (): boolean => first.on && !first.skipped && !(first.moved && first.threw);
