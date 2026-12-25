/**
 * Arcade football, the ball carrier's right thumb: what a touch means. Pure (screen pixels and milliseconds in, a word out), so it
 * can be tested on thousands of thumb paths (swipe.test.ts).
 *
 *   left, right   juke that way        down   hit the brakes        up   over the top
 *   spin          a circle, either way round                        tap  power
 *
 * It speaks as soon as the direction is clear, not when the thumb lifts. A circle starts out looking like a swipe, so what tells
 * them apart is the bend: a thumb going somewhere is close to straight over its first centimeter, a circle is not. A bent start waits
 * a little longer. A circle so big that it began straight is still caught once it has come round (`spin` after the swipe).
 */
export type Swipe = "left" | "right" | "up" | "down" | "spin" | "tap";

/** Pixels. `slack`: a thumb rolls as it lands, so the first few say nothing. */
export const SWIPE = { slack: 3.5, tap: 10, tapMs: 320, step: 7, spin: 200, after: 250 };
/** How bent (degrees between its two halves) a path of each length may be and still be a swipe; longer than the last, it is one unless it's coming round. */
const BEND: [length: number, bend: number][] = [[24, 5], [31, 7.5], [44, 11], [60, 17]];

/**
 * Arcade football, a defender held up by a blocker: the swipe is the way he goes. Straight ahead (or a tap) = through him, BULL (0);
 * toward the ball = across his face, INSIDE (1); away from it = around him, SPEED (2). `inward` = which way the ball is on the screen.
 */
export const rushFor = (w: Swipe, inward: -1 | 1): 0 | 1 | 2 | null => (w === "up" || w === "tap" ? 0 : w === "left" || w === "right" ? ((w === "right") === (inward === 1) ? 1 : 2) : null);

interface P {
  x: number;
  y: number;
}
const angle = (a: P, b: P) => Math.atan2(b.y - a.y, b.x - a.x);
/** The turn from one heading to another, −180 to 180 degrees. */
const turnOf = (a: number, b: number) => {
  let d = ((b - a) * 180) / Math.PI;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
};
const dirOf = (dx: number, dy: number): Swipe => (Math.abs(dx) > Math.abs(dy) * 0.95 ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down");

/** One touch, from the thumb landing to it lifting. Every call may hand back one word; most hand back null. */
export class SwipeReader {
  /** Where the path starts counting, once the thumb has stopped rolling. */
  private from: P | null = null;
  private last: P;
  private path: P[] = [];
  /** Length so far, how far each point is along it. */
  private along: number[] = [];
  private len = 0;
  /** Headings, one every few pixels, and how far it has come round in all. */
  private knot: P | null = null;
  private heading: number | null = null;
  private turned = 0;
  private said: Swipe | null = null;
  private far = 0;

  constructor(
    private readonly t0: number,
    private readonly x0: number,
    private readonly y0: number,
  ) {
    this.last = { x: x0, y: y0 };
  }

  move(x: number, y: number): Swipe | null {
    const p = { x, y };
    this.far = Math.max(this.far, Math.hypot(x - this.x0, y - this.y0));
    if (!this.from) {
      if (this.far < SWIPE.slack) return null;
      // (A fast thumb can cover a lot between two readings: then the landing spot is as good a start as any.)
      const quick = Math.hypot(x - this.last.x, y - this.last.y) > SWIPE.slack * 2;
      this.from = quick ? { ...this.last } : p;
      this.path = [this.from];
      this.along = [0];
      this.knot = this.from;
      this.last = this.from;
      if (!quick) return null;
    }
    this.len += Math.hypot(x - this.last.x, y - this.last.y);
    this.last = p;
    this.path.push(p);
    this.along.push(this.len);
    const k = this.knot as P;
    if (Math.hypot(x - k.x, y - k.y) >= SWIPE.step) {
      const h = angle(k, p);
      if (this.heading !== null) this.turned += turnOf(this.heading, h);
      this.heading = h;
      this.knot = p;
    }
    if (this.said === "spin") return null;
    if (this.said) return Math.abs(this.turned) >= SWIPE.after ? this.say("spin") : null;
    if (Math.abs(this.turned) >= SWIPE.spin) return this.say("spin");
    const need = BEND.find(([l], i) => this.len >= l && this.len < (BEND[i + 1]?.[0] ?? Infinity));
    return need && this.bend() <= need[1] ? this.say(this.way()) : null;
  }

  up(t: number, x: number, y: number): Swipe | null {
    const now = this.move(x, y);
    if (now || this.said) return now;
    if (this.far < SWIPE.tap) return t - this.t0 <= SWIPE.tapMs ? this.say("tap") : null;
    // Lifted before it was clear: mostly round is a spin, anything else is the way it went.
    const net = this.from ? Math.hypot(x - this.from.x, y - this.from.y) : this.far;
    return this.say(Math.abs(this.turned) > 130 && net < this.len * 0.62 ? "spin" : this.way());
  }

  private say(w: Swipe): Swipe {
    this.said = w;
    return w;
  }
  private way(): Swipe {
    const a = this.from ?? { x: this.x0, y: this.y0 };
    // (A flick shorter than the slack plus a little is read from where the thumb landed.)
    const b = this.len < 10 ? { x: this.x0, y: this.y0 } : a;
    return dirOf(this.last.x - b.x, this.last.y - b.y);
  }
  /** Degrees between the first half of the path and the second. */
  private bend(): number {
    const half = this.len / 2;
    let i = this.along.findIndex((d) => d >= half);
    if (i <= 0) i = 1;
    // The exact middle, between the two readings around it: at speed there may be only three of them.
    const [a, b] = [this.path[i - 1] as P, this.path[i] as P];
    const [da, db] = [this.along[i - 1] as number, this.along[i] as number];
    const k = db > da ? (half - da) / (db - da) : 0;
    const mid = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    return Math.abs(turnOf(angle(this.path[0] as P, mid), angle(mid, this.last)));
  }
}
