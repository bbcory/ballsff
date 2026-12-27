/**
 * How the line between two phones did in the friend game now on this phone, for the Phone report
 * (lib/rebuild/phone-report.ts): three numbers, kept on this phone only. No name, no room's code, nothing is sent.
 */
/** The other phone is called quiet after this long without a word from it (ms). */
export const QUIET = 2000;

export class LinkTally {
  /** How long the last presses took to come back confirmed (ms). None on the phone that runs the game. */
  private readonly press: number[] = [];
  private quiet = 0;
  private longest = 0;
  /** Seconds this phone's game stood still, waiting for another phone's. */
  private stood = 0;
  /** Times the game went to another phone, and times this phone's football game was put right. */
  private moves = 0;
  private mended = 0;
  /** The silence now going on has been counted. */
  private inOne = false;

  pressed(ms: number) {
    this.press.push(ms);
    if (this.press.length > 300) this.press.shift();
  }
  /** Once a tick: how long the other phone has been silent (ms), seconds that passed standing, and the two counts. */
  tick(o: { silent: number; stood: number; moves: number; mended: number }) {
    if (o.silent > QUIET) {
      if (!this.inOne) this.quiet++;
      this.inOne = true;
      this.longest = Math.max(this.longest, o.silent);
    } else this.inOne = false;
    this.stood += o.stood;
    this.moves = o.moves;
    this.mended = o.mended;
  }
  words(): string {
    const p = [...this.press].sort((a, b) => a - b);
    const press = p.length ? `press ${Math.round(p[p.length >> 1]!)} ms, worst ${Math.round(p[p.length - 1]!)} (${p.length})` : "no presses timed";
    const s = (ms: number) => (ms / 1000).toFixed(1);
    return `friend game: ${press}, quiet ${this.quiet}${this.quiet ? ` (longest ${s(this.longest)} s)` : ""}, stood ${s(this.stood * 1000)} s, changed phones ${this.moves}, put right ${this.mended}`;
  }
}

let now: LinkTally | null = null;
/** The friend game's link says it has begun, or that it is over. */
export const tallyFor = (t: LinkTally) => void (now = t);
export const tallyOver = (t: LinkTally) => void (now === t && (now = null));
export const tallyNow = (): LinkTally | null => now;
