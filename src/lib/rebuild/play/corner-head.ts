/**
 * What a corner makes of what his man does (open-one.ts, and two-on-two.ts for the man on the person). He sees it a moment late. A cut he goes for with all he has: a plain cut he is
 * nearly on again, a fake has sent him the wrong way, and he stumbles on past. Or he doesn't believe the first step, sits on it for a moment and sees what comes of it. And he remembers
 * the last ball: the same fake again he believes half as often, a cut that was just a cut he believes at once.
 *
 * Nothing in it knows what the thumb does: only how the man runs.
 */
import type { Man } from "./air";

export const HEAD = {
  /** A cut is this much of a turn (radians), or this much of his speed gone; he goes for it so long, to where the man would be so much later. */
  cut: { turn: 0.7, slows: 0.5, stands: 0.07, /** (And so much longer with the slower legs.) */ turns: 0.12, /** Two of them this near each other (seconds) were a fake. */ one: 1, bites: [0.5, 0.3] as const, ahead: 0.45, /** So long he still sees where the cut is going; after that he has made up his mind. */ makes: 0.2, /** One who stops: how hard he comes up on him and for how much of that time, the worst and the best. */ comes: [1, 0.35] as const },
  /** He sits on one for so long; the same again he believes so many times as often (and once more the third time, no further). */
  sits: 0.3, again: 0.5, /** After a plain cut he sees the next one in this share of the time. */ waiting: 0.4,
  /** His feet go from under him when a fake had him: this long, and so much, he is slower. */
  slips: { long: 0.85, pace: 0.5, /** So long he goes on the way he had bitten, on past his man and out of his way: there it is seen. */ on: 0.45 },
} as const;
const between = (a: readonly [number, number], k: number) => a[0] + (a[1] - a[0]) * k;

/** What he keeps of the last ball: the first thing he saw, whether something else came right after it, and how often in a row. */
export interface Seen {
  first: "in" | "out" | "stop" | null;
  fake: boolean;
  row: number;
}
export const NOTHING: Seen = { first: null, fake: false, row: 0 };
/** How it stands just now. `inside`: which way the middle of the field is from him. `weight`: where his weight is going. `believes`: his luck of this ball and how often he believes a first step; null: always. */
export interface Stands {
  t: number;
  level: number;
  react: number;
  quick: boolean;
  way: 1 | -1;
  inside: 1 | -1;
  weight: readonly [number, number];
  believes: { dice: number; often: number } | null;
  /** How hard he goes for a cut (a share of his full speed; not said: all of it). */
  goes?: number;
}

export class CornerHead {
  /** The last ball, and this one so far. */
  last: Seen = NOTHING;
  private now: { first: Seen["first"]; at: number; fake: boolean } = { first: null, at: 0, fake: false };
  /** How the man he covers was going, as he last made it out; and until when he goes for the cut he saw, and where to. */
  private going: [number, number] | null = null;
  private bite: { at: number; stops: boolean; x: number; y: number } | null = null;
  /** He sits on it: since when, and to which side it was (0: he stopped). */
  private sits: { at: number; side: number } | null = null;
  private slowFrom: number | null = null;
  private sat = false;
  private slipped = -9;
  /** The way he had bitten, as he stumbles on. */
  private on9: [number, number] = [0, 0];
  /** A fake had him, this ball. */
  fooled = false;

  get learnt(): Seen {
    const { first, fake } = this.now;
    return first === null ? NOTHING : { first, fake, row: first === this.last.first && fake === this.last.fake ? this.last.row + 1 : 1 };
  }
  /** The last one was a cut and nothing but a cut: he waits for it. */
  get waits(): boolean {
    return this.last.first !== null && !this.last.fake;
  }
  /** Does he go for the first thing he sees? */
  private believes(first: Seen["first"], s: Stands): boolean {
    if (!s.believes) return true;
    const l = this.last, same = l.first === first;
    // (Last time it was what it looked like: he goes at once.)
    if (same && !l.fake) return true;
    return s.believes.dice < s.believes.often * (same ? HEAD.again ** Math.min(2, l.row) : 1);
  }
  /** It was a fake, and he had gone for it: his feet go on the way he was going. */
  private fakes(m: Man, s: Stands): boolean {
    this.now.fake = true;
    // (He had sat on it: nothing lost.)
    if (this.sat) return false;
    this.fooled = true;
    this.slipped = s.t;
    const v = Math.hypot(...s.weight) || 1;
    this.on9 = [s.weight[0] / v, s.weight[1] / v];
    m.slow = Math.max(m.slow, HEAD.slips.long);
    return true;
  }
  /** The man as he sees him, a moment ago. Moves his stick where it means something to him; true: a fake has just had him. */
  sees(m: Man, was: { x: number; y: number; vx: number; vy: number }, s: Stands): boolean {
    const v = Math.hypot(was.vx, was.vy), g = this.going, gv = g ? Math.hypot(...g) : 0;
    let had = false;
    if (this.bite && s.t >= this.bite.at + between(HEAD.cut.bites, s.level) * (this.bite.stops ? between(HEAD.cut.comes, s.level) : 1)) this.bite = null;
    if (!g || gv < 3) {
      if (v > 3) {
        this.going = [was.vx, was.vy];
        if (this.now.first === "stop" && was.vy * s.way > 0 && !this.now.fake && s.t - this.now.at < HEAD.cut.one) had = this.fakes(m, s);
      }
    } else {
      const turn = v > 2 ? Math.abs(Math.atan2(was.vx * g[1] - was.vy * g[0], was.vx * g[0] + was.vy * g[1])) : 0, slow = v < gv * HEAD.cut.slows;
      // (Turning right round he is slow for a moment too: that isn't stopping.)
      this.slowFrom = slow ? (this.slowFrom ?? s.t) : null;
      const slows = this.slowFrom !== null && s.t - this.slowFrom > HEAD.cut.stands + (s.quick ? 0 : HEAD.cut.turns);
      // (Straight back is a stop as well.)
      const stops = slows || (was.vy * s.way < 0 && Math.abs(was.vx) < Math.abs(was.vy)), side = stops ? 0 : Math.sign(was.vx);
      if (turn > HEAD.cut.turn || slows) {
        const first = this.now.first === null;
        if (first) this.now = { first: stops ? "stop" : side === s.inside ? "in" : "out", at: s.t, fake: false };
        else if (!slows && !this.now.fake && !this.sits && s.t - this.now.at < HEAD.cut.one) had = this.fakes(m, s);
        // (He sits on the first one, or until it turns out to be another.)
        if (first && !this.believes(this.now.first, s)) (this.sits = { at: s.t, side }), (this.sat = true);
        else if (!this.sits || side !== this.sits.side || s.t - this.sits.at > HEAD.sits) {
          if (this.sits && side !== this.sits.side) this.now.fake = true;
          this.sits = null;
          // (One who stops: he comes up on him.)
          this.bite = { at: s.t, stops, x: was.x, y: was.y };
          this.going = v > 3 ? [was.vx, was.vy] : null;
        }
      } else {
        // (It was nothing: he goes on as he did.)
        if (this.sits) (this.sits = null), (this.now.fake = true);
        if (v > gv) this.going = [g[0] + (was.vx - g[0]) * 0.1, g[1] + (was.vy - g[1]) * 0.1];
      }
    }
    if (this.sits) {
      const k = Math.min(1, gv / m.top);
      if (g) m.stick = [(g[0] / (gv || 1)) * k, (g[1] / (gv || 1)) * k];
    } else if (this.bite) {
      if (s.t < this.bite.at + HEAD.cut.makes) {
        const far = this.bite.stops ? 0 : s.react + HEAD.cut.ahead;
        [this.bite.x, this.bite.y] = [was.x + was.vx * far, was.y + was.vy * far];
      }
      const dx = this.bite.x - m.x, dy = this.bite.y - m.y, d = Math.hypot(dx, dy), hard = this.bite.stops ? between(HEAD.cut.comes, s.level) : (s.goes ?? 1);
      m.stick = d < 0.3 ? [0, 0] : [(dx / d) * hard, (dy / d) * hard];
    }
    return had;
  }
  /** His feet still go on the way he had bitten: slower, out of his man's way (nobody gets stuck on a man he has shaken), and seen. */
  stumbles(m: Man, t: number) {
    const since = t - this.slipped;
    if (since < HEAD.slips.long) m.rush = HEAD.slips.pace;
    else delete m.rush;
    m.yields = since < HEAD.slips.long;
    if (since < HEAD.slips.on) m.stick = [this.on9[0], this.on9[1]];
  }
}
