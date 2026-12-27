/**
 * When the drawn ball meets the floor, for the sound. Asked once a picture with how high the ball is drawn (feet over lying on the floor), whatever
 * brought it there: a dribble of any kind, a bounce pass, a loose ball. It says so on the picture nearest the touch, once, and not again until the
 * ball has come up.
 *
 * Why here and not in each move: every move said it for itself, on its own idea of when, and some not at all.
 */
/** Come up this high and the next touch is a new one; a turn lower than this counts as a touch that fell between two pictures (feet). */
const UP = 0.45;
const NEAR = 0.6;
/** A ball that moves more than this in one picture has been put somewhere else, it has not fallen there (feet). */
const JUMPED = 2.5;

export class FloorTouch {
  private was: number | null = null;
  private fall = 0;
  private armed = false;
  private low = 0;
  /** How high it is drawn now (the ball's middle less its radius); 0 or more = the speed it came with (feet a picture), else null: no touch. */
  step(y: number): number | null {
    const was = this.was;
    this.was = y;
    if (was === null || Math.abs(was - y) > JUMPED || y < -1) {
      this.armed = false;
      this.fall = 0;
      return null;
    }
    const down = was - y;
    // (Up again: a new bounce. The last bit of the old fall is not this one's.)
    if (y > UP && !this.armed) {
      this.armed = true;
      this.fall = 0;
    }
    let hit: number | null = null;
    if (this.armed) {
      // Still falling, and the floor is nearer this picture than the next one.
      if (down > 0 && y <= down * 0.5 + 0.03) hit = down;
      // (Or it was never seen down there: it has turned, or suddenly falls much slower, so the touch was between the two pictures.)
      // (Turned inside 7 inches: seen as a touch. Higher, only if down and up again is no more than a picture of travel: else it turned in the air.)
      else if (
        this.fall > 0.02 &&
        down < this.fall * 0.5 &&
        this.low < NEAR + this.fall * 0.5 &&
        (this.low < NEAR || this.low + Math.max(0, y) <= this.fall * 1.2 + 0.2)
      )
        hit = this.fall;
      if (hit !== null) {
        this.armed = false;
        this.fall = 0;
        return hit;
      }
    }
    if (down > 0) ((this.fall = down), (this.low = y));
    else if (down < 0) this.fall = 0;
    return hit;
  }
}
