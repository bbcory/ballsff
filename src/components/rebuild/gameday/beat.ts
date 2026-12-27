/**
 * Is a phone slow, or is it held? An iPhone in Low Power Mode shows 30 pictures a second whatever is drawn: every gap 33 ms, one like the other. That
 * is no reason for a plainer picture, it would not make it any faster. A phone that really can't keep up is mostly uneven; but one that needs a bit
 * more than one beat of its screen for every picture comes out just as even. What tells them apart is how fast it goes when it has nothing to
 * draw (its paints are still being built), or that it drew at full speed until the moment it was held. Pure: both sports' watches ask it.
 */
const MANY = 30, LOW = 27, HIGH = 40, FAST = 24;
export class Beat {
  private readonly gaps: number[] = [];
  private idle = 0;
  /** Drawing at full speed: how many pictures running, and whether it ever did for a good second. */
  private run = 0;
  private ran = false;
  /** A gap (ms) in which nothing was drawn. */
  blank(ms: number) {
    if (ms > 4 && ms < FAST) this.idle++;
  }
  /** A gap (ms) between two pictures. */
  drew(ms: number) {
    if (ms <= 0) return;
    this.gaps.push(ms);
    if (this.gaps.length > MANY) this.gaps.shift();
    this.run = ms < FAST ? this.run + 1 : 0;
    if (this.run >= 60) this.ran = true;
  }
  /** It was fast with nothing to draw, and never since: what slows it down is the picture. */
  get heavy(): boolean {
    return this.idle >= 20 && !this.ran;
  }
  /** Held at 30 a second by the phone itself. */
  get held(): boolean {
    if (this.gaps.length < MANY) return false;
    // (The clock is read after the picture is drawn, so a gap comes out a few milliseconds off. The one in the middle doesn't.)
    const mid = [...this.gaps].sort((a, b) => a - b)[MANY >> 1]!, even = mid > 31.5 && mid < 35.5 && this.gaps.filter((g) => g > LOW && g < HIGH).length >= MANY * 0.8;
    return even && !this.heavy;
  }
}
