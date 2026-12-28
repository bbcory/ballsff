/**
 * Football with a friend, on the phone that JOINED: its own man is DRAWN ahead of the game. His thumb reaches the other phone and
 * comes back a fifth to two thirds of a second later; drawn, he goes from the thumb at once, with his real speed and turning.
 *
 * ONLY THE PICTURE. The game on both phones is exactly as it was: `put` moves him for one drawing and the answer puts him back, in
 * the same breath, before anything steps. Near a tackle, a catch, a block, or anything else the game is about to decide, he is drawn
 * where the game has him.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";

/** The one switch. On for the arcade look only (the site admin). Off: every man is drawn where the game has him. */
const ON = true;
export const ownLeadOn = (): boolean => ON && arcadeOn();

export const LEAD = {
  /** How much faster than he runs the drawn man may move to get where he should be (yards a second). */
  catchUp: 5,
  /** The most he is ever ahead by (seconds), and what is assumed before the line has been timed. */
  most: 0.7,
  first: 0.2,
  /** A step the game takes him that the picture did not expect is taken up over this long (seconds, each a third off). */
  ease: 0.07,
  /** Farther than this from where he should be drawn (yards: 4 ft) he is simply put there. */
  snap: 4 / 3,
  /**
   * How long going over to the game's man, or away from him, takes (seconds). Ten feet ahead, 0.15 s of it moved him more than
   * a foot a picture, which is seen as a jump; so it takes twice that, and starts so much sooner.
   */
  over: 0.3,
} as const;

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: number;
}
/** One man's legs for `dt` with the stick so (field, length 0 to 1). Changes the body it is given. */
export type Legs = (body: Body, x: number, y: number, dt: number) => void;

export class OwnLead {
  /** How long the thumb takes to show in the game on this phone (seconds), as last timed. */
  lag: number = LEAD.first;
  private said: { t: number; x: number; y: number }[] = [];
  /** The last stick the game played, and when the thumb had said it. */
  private played = "";
  private upTo = -1;
  private was: Body | null = null;
  private err: [number, number] = [0, 0];
  private much = 0;
  /** The thumb has steered him in this down. */
  touched = false;
  private down: object | null = null;
  private man: unknown = null;
  /** Where he was drawn the picture before. */
  private drawn: [number, number] | null = null;

  /**
   * How long going over takes on this line, and so how long before a catch or a tackle it has to start: longer than he is
   * ahead, or he would be drawn sliding backwards while he runs.
   */
  get over(): number {
    return Math.max(LEAD.over, Math.min(1.2, this.lag * 1.8));
  }
  /** The thumb, every time it is read (field way). `t` in seconds. */
  thumb(t: number, x: number, y: number) {
    if (Math.hypot(x, y) > 0.08) this.touched = true;
    const last = this.said.at(-1);
    if (last && last.x === x && last.y === y) return;
    this.said.push({ t, x, y });
    while (this.said.length > 2 && this.said[1]!.t < t - 2) this.said.shift();
  }
  /** The game on this phone has just played this stick as his: times the line. */
  seen(t: number, x: number, y: number) {
    const now = `${x},${y}`;
    if (now === this.played) return;
    this.played = now;
    // (The newest time the thumb said just this, after what was last found. A thumb never quite says the same twice; a stick
    // that only says it roughly is not timed by.)
    for (let i = this.said.length - 1; i >= 0; i--) {
      const s = this.said[i]!;
      if (s.t <= this.upTo || s.t < t - 1.2) return;
      if (s.t > t || Math.abs(s.x - x) > 0.005 || Math.abs(s.y - y) > 0.005 || (!x && !y)) continue;
      this.upTo = s.t;
      this.lag += (t - s.t - this.lag) * 0.2;
      return;
    }
  }
  private at(t: number): [number, number] {
    for (let i = this.said.length - 1; i >= 0; i--) if (this.said[i]!.t <= t) return [this.said[i]!.x, this.said[i]!.y];
    return [0, 0];
  }
  /**
   * Where to draw him now. `truth`: where the game on this phone has him. `free` false: the game is about to decide something about
   * him, and he goes over to where it has him.
   */
  draw(t: number, dt: number, truth: Body, legs: Legs, free: boolean): Body {
    const step = Math.min(0.05, Math.max(0, dt));
    // (A down's first picture is where the game has him, and he goes ahead from there: all of it at once was a jump of 19 feet.)
    this.much = !this.was ? 0 : Math.max(0, Math.min(1, this.much + (free ? step : -step) / this.over));
    const to: Body = { ...truth };
    const span = Math.min(LEAD.most, this.lag);
    // (From where the game has him, what his thumb has said since.)
    for (let left = span; left > 1e-4; left -= 1 / 60) {
      const h = Math.min(1 / 60, left), [x, y] = this.at(t - left + h);
      legs(to, x, y, h);
    }
    if (this.was) {
      this.err[0] -= to.x - (this.was.x + to.vx * step);
      this.err[1] -= to.y - (this.was.y + to.vy * step);
      const k = Math.exp(-step / LEAD.ease);
      this.err = [this.err[0] * k, this.err[1] * k];
    }
    if (Math.hypot(...this.err) > LEAD.snap) this.err = [0, 0];
    this.was = to;
    const w = this.much;
    let x = truth.x + (to.x + this.err[0] - truth.x) * w, y = truth.y + (to.y + this.err[1] - truth.y) * w;
    const vx = truth.vx + (to.vx - truth.vx) * w, vy = truth.vy + (to.vy - truth.vy) * w;
    // (Never slid backwards under his own running legs: he waits there for the game's man to come up to him.)
    const v = Math.hypot(vx, vy);
    if (this.drawn && v > 1) {
      const back = ((x - this.drawn[0]) * vx + (y - this.drawn[1]) * vy) / v;
      if (back < 0 && back > -LEAD.snap) (x -= (vx / v) * back), (y -= (vy / v) * back);
    }
    // (The last word, whatever the cause: never more in one picture than a man can run, and the rest on his legs after. Only another
    // down or another man puts him somewhere new: `of`.)
    if (this.drawn) {
      const far = Math.hypot(x - this.drawn[0], y - this.drawn[1]), most = (Math.max(v, Math.hypot(truth.vx, truth.vy)) + LEAD.catchUp) * step;
      if (far > most) (x = this.drawn[0] + ((x - this.drawn[0]) * most) / far), (y = this.drawn[1] + ((y - this.drawn[1]) * most) / far);
    }
    this.drawn = [x, y];
    return {
      x,
      y,
      vx,
      vy,
      dir: truth.dir + Math.atan2(Math.sin(to.dir - truth.dir), Math.cos(to.dir - truth.dir)) * w,
    };
  }
  /** Which down he is being drawn in, and which man: another of either starts from nothing. */
  of(down: object, man?: unknown) {
    if (down === this.down && man === this.man) return;
    this.reset();
    [this.down, this.man] = [down, man];
  }
  /** A new down: nothing carries over but how slow the line is. */
  reset() {
    this.was = this.drawn = null;
    this.err = [0, 0];
    this.much = 0;
    this.touched = false;
  }
}

/** Somebody else is close enough to him to matter before the game's word arrives. Yards, yards a second. */
export function near(me: Body, other: Body, over: number = LEAD.over): boolean {
  const dx = other.x - me.x, dy = other.y - me.y, d = Math.hypot(dx, dy) || 1e-6;
  const closing = Math.max(0, -((other.vx - me.vx) * dx + (other.vy - me.vy) * dy) / d);
  return d < 1.1 + closing * over;
}

/** Put the drawn man into the game's man for one drawing; the answer puts the game's man back, to the last bit. */
export function wear(man: Body, shown: Body): () => void {
  const { x, y, vx, vy, dir } = man;
  Object.assign(man, { x: shown.x, y: shown.y, vx: shown.vx, vy: shown.vy, dir: shown.dir });
  return () => void Object.assign(man, { x, y, vx, vy, dir });
}
