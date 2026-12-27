/**
 * Two phones, and the field of one is still loading ("dark"): the other one waits for it, so that nobody plays what he can't see. But never for ever: whoever hears it
 * counts, from the first word on, and after a minute he plays on whatever the other phone goes on saying. Pure; the clock is handed in (milliseconds).
 */
export const DARK = { /** All the waiting there is in one game. */ most: 60_000, /** A word counts for so long: a phone that has gone says nothing more. */ fresh: 1200 } as const;

export class DarkWait {
  private first: number | null = null;
  private last = -Infinity;
  constructor(private readonly fresh: number = DARK.fresh) {}
  /** The other phone says its field isn't there yet; or a word of it comes without saying so. */
  heard(now: number, dark = true) {
    if (!dark) return void (this.last = -Infinity);
    this.first ??= now;
    this.last = now;
  }
  waits(now: number): boolean {
    return this.first !== null && now - this.last < this.fresh && now - this.first < DARK.most;
  }
}

/** Five on five against each other: does the game stand still, and may the ball be snapped. */
export class BothFields {
  /** This phone's own field is there (or its cover has given up). */
  here = false;
  readonly far = new DarkWait();
  private held = false;
  constructor(private readonly since: number) {}
  stands(now: number): boolean {
    return (!this.here && now - this.since < DARK.most) || this.far.waits(now);
  }
  /** His thumb snaps it. False: kept until the other one can see. */
  snap(now: number): boolean {
    if (!this.far.waits(now)) return true;
    this.held = true;
    return false;
  }
  /** Asked again and again: the kept snap is due (once). */
  due(now: number): boolean {
    if (!this.held || this.far.waits(now)) return false;
    this.held = false;
    return true;
  }
}
