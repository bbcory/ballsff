/**
 * A tackler who misses is not drawn through the man he misses, and nobody stands in him: only where the OTHER man is DRAWN. The lunge of a miss carries its
 * body a yard past the spot the game has him on, straight at the runner; and two the game has a foot apart are pushed apart too slowly when they close at a
 * run. So the other man is moved off the line between their ways, sideways, quickly, and drifts back when there is room. The ball man is never moved.
 * Picture only, pure. Yards, seconds.
 */
export const GIVES = { /** Hips to hips, at least. */ room: 0.76, /** All the way out of the way this near along the runner's line, not at all this far. */ near: 0.9, far: 2, most: 1.1, quick: 28, past: 14, slow: 6 } as const;
export interface Spot {
  x: number;
  y: number;
}
export class GivesWay {
  x = 0;
  y = 0;
  private vx = 0;
  private vy = 0;
  private side = 0;
  private was: Spot | null = null;
  private meWas: Spot | null = null;
  private who = "";
  /** Who he gets out of the way of: somebody new has not run here from where the last one was. */
  of(id: string): void {
    if (id !== this.who) this.was = this.meWas = null;
    this.who = id;
  }
  /** `me`: his hips as drawn without this; `h`: the ball man's (null: nobody to get out of the way of). How the ball man goes is seen from the picture before. */
  step(me: Spot, h: Spot | null, dt: number, snap: boolean, /** A tackle has him: back to where the move wants him at once. */ taken = false, /** Both are going somewhere (the ball is in the air): the line between their ways is seen from each other, and he slides past, softly. */ both = false): void {
    let gx = 0, gy = 0;
    const was = this.was;
    this.was = h && !snap ? { x: h.x, y: h.y } : null;
    const mine = this.meWas;
    this.meWas = h && both && !snap ? { x: me.x, y: me.y } : null;
    if (h) {
      const dx = me.x - h.x, dy = me.y - h.y;
      let vx = was && dt > 0 ? (h.x - was.x) / dt : 0, vy = was && dt > 0 ? (h.y - was.y) / dt : 0;
      // (A man set down somewhere new has not run there.)
      if (Math.hypot(vx, vy) > 30) vx = vy = 0;
      if (mine && dt > 0 && Math.hypot(me.x - mine.x, me.y - mine.y) / dt <= 30) (vx -= (me.x - mine.x) / dt), (vy -= (me.y - mine.y) / dt);
      const v = Math.hypot(vx, vy);
      if (v > 1) {
        // (Off the line the ball man runs on, and no other way: along it he would only be in front of him longer.)
        const ux = -vy / v, uy = vx / v, over = dx * ux + dy * uy, along = Math.abs(dx * vx + dy * vy) / v;
        const w = Math.min(1, Math.max(0, (GIVES.far - along) / (GIVES.far - GIVES.near)));
        if (w > 0) {
          if (!this.side || over * this.side < -GIVES.room) this.side = over >= 0 ? 1 : -1;
          const by = Math.min(GIVES.most, Math.max(0, GIVES.room - over * this.side)) * w;
          [gx, gy] = [ux * this.side * by, uy * this.side * by];
        }
      } else {
        const near = Math.hypot(dx, dy), by = Math.max(0, GIVES.room - near);
        if (by) [gx, gy] = [((near > 0.01 ? dx / near : 1)) * by, (near > 0.01 ? dy / near : 0) * by];
      }
    }
    if (!gx && !gy && Math.hypot(this.x, this.y) < 0.02) this.side = 0;
    if (snap) {
      [this.x, this.y, this.vx, this.vy, this.side] = [0, 0, 0, 0, 0];
      return;
    }
    // (Quickly out of the way, slowly back, on a spring that never overshoots.)
    const q = Math.hypot(gx, gy) > Math.hypot(this.x, this.y) || taken ? (both && !taken ? GIVES.past : GIVES.quick) : GIVES.slow, e = Math.exp(-q * dt);
    const ax = this.x - gx, bx = this.vx + q * ax, ay = this.y - gy, by = this.vy + q * ay;
    this.x = gx + (ax + bx * dt) * e;
    this.y = gy + (ay + by * dt) * e;
    this.vx = (this.vx - q * bx * dt) * e;
    this.vy = (this.vy - q * by * dt) * e;
  }
}

/**
 * Which way the lunge of a miss goes: not at the man but past him, on the side the tackler is on already, so that his body never crosses the other's line.
 * `runs` = the way the ball man faces; angles as the field has them (0 = up the field, more = to its right).
 */
export function lungeBeside(him: Spot, man: Spot, runs: number, by = 0.85): number {
  const ux = Math.cos(runs), uy = -Math.sin(runs);
  const side = (him.x - man.x) * ux + (him.y - man.y) * uy >= 0 ? 1 : -1;
  return Math.atan2(man.x + ux * side * by - him.x, man.y + uy * side * by - him.y);
}
