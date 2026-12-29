/**
 * ONE ON ONE, he catches, and getting open counts. In air-practice.ts the ball leaves a third of a second after the snap and hangs so long that the corner is under it again
 * whatever he ran. Here:
 *
 *  HE RUNS FIRST. The passer watches the two of them, a moment late as a person would. The moment his man is getting away from the corner the ball comes, to where he is running,
 *  and no longer in the air than it needs. Nobody open for a while: he puts one up all the same, high, and it is a jump ball.
 *  THE CORNER BITES. He sees a cut late, and then he goes for it with all he has: a plain cut he is nearly on again, a fake has sent him the wrong way. What he was doing he has to
 *  stop first. The worse he is, the later he sees it and the longer he goes for it.
 *  HE THINKS. The better he is, the less he believes a first step: he sits on it for a moment and sees what comes of it. And he remembers the last ball: the same fake again he believes half
 *  as often, a cut that was just a cut he believes at once. Something else in between, or straight on, and it is forgotten.
 *  A TIGHT ONE. Coming down on both of them it is a fight, and the better he is the oftener he gets in front of his man and goes up in time. He who comes to the ball himself is in front of him.
 *  A STEP WON STAYS WON. He sees the ball late too, and then he runs to it no faster than a man runs.
 *
 * Nothing in it knows what the thumb does: only where the two men are. The jump, the catch and the run after it are air.ts's and air-practice.ts's, unchanged.
 */
import type { Rng } from "@/lib/games/rng";
import { LEAP, leap, type Man, throwBall, topOf } from "./air";
import { AirPractice, COVER, ONE, TALL, type Throw } from "./air-practice";
import { CornerHead, HEAD, type Seen } from "./corner-head";
import { FIELD_W, type Play } from "./design";
import type { Feel } from "./feel";
import { LEGS } from "./feel";
import type { PlayOptions } from "./sim";

export const OPEN = {
  /** He looks from here on (seconds after the snap), sees what was so long ago, and waits no longer than this. */
  from: 0.8, sees: 0.12, waits: 1.8,
  /** Open: the corner would be this many yards short of the ball if he set off for it when he sees it. */
  room: 1.4, shut: 0.5,
  /** From making up his mind until it leaves his hand. */
  arm: 0.3,
  /** He has to see it for so long before he believes it: a fake is a fake to him too. */
  sure: 0.12,
  /** In the air: to somebody who is open, near and far (yards from him), and one that has to be fought for, which is held up a little: he has to stop under it (`holds`: this share of his way). */
  air: { near: 1.05, far: 1.75, yards: [8, 34] as const, fought: 1.6, least: 0.8 }, holds: 0.6,
  /** To somebody who is open: he has to keep going to have it (this share of his speed). And the corner who lost him looks for the ball as he runs, which costs him this. */
  leads: 0.9, chases: 0.86, /** What the passer reckons with: he would rather not. */ reckons: 0.93,
  /** The corner: how late he sees a cut and how long his weight takes to come round, the worst and the best; and how late he sees the ball. */
  late: [0.32, 0.08] as const, weight: [0.36, 0.12] as const, /** With legs that take longer to come round (feel.ts B) the corner is this much later too. */ legs: 0.05, ball: [0.42, 0.3] as const,
  /** How often he believes a first step (the worst and the best). What he makes of it: corner-head.ts. */
  believes: [1, 0.5] as const,
  /** A tight one: how often he gets in front of his man (the worst and the best), so many yards of the ball's way before it. */
  fronts: [0.1, 0.7] as const, /** (With the slower legs he gets there less often: he tries it oftener.) */ slower: 1.45, before: 1.4,
} as const;
const between = (a: readonly [number, number], k: number) => a[0] + (a[1] - a[0]) * k;

export class OpenOne extends AirPractice {
  /** When it leaves the passer's hand: null until he has made up his mind. And whether he saw his man open. */
  private leaves9: number | null = null;
  sawOpen: boolean | null = null;
  private readonly was: { t: number; m: number[]; c: number[] }[] = [];
  /** Where the corner's weight is going. */
  private weight: [number, number] = [0, 0];
  private readonly dice: { believes: number; fronts: number };
  /** What he makes of what his man does. */
  private readonly head = new CornerHead();
  /** For the counting and the film. */
  get fooled() {
    return this.head.fooled;
  }
  get inFront() {
    return this.dice.fronts < (this.gentle ? 0 : between(OPEN.fronts, this.level) * (this.feel === "C" ? 1 : OPEN.slower));
  }
  private snapped = -1;
  private openSince: number | null = null;
  private flight9 = true;

  constructor(o: Omit<PlayOptions, "look" | "play"> & { play: Play }, kind: Throw, side: -1 | 1, level: number, /** Somebody's very first balls: the corner believes everything and lets him have the tight ones. */ private readonly gentle = false) {
    super(o, "covered", kind, side, level, { left: 0, right: FIELD_W, far: ONE.far });
    this.dice = { believes: o.rng.next(), fronts: o.rng.next() };
  }
  /** The next ball: he remembers this one. */
  override takes(was: AirPractice) {
    super.takes(was);
    if (was instanceof OpenOne) this.head.last = was.learnt;
  }
  get learnt(): Seen {
    return this.head.learnt;
  }
  /** When the ball goes, for the drawing: he winds up for it. Not yet made up his mind: he only looks. */
  get throwsAt(): number {
    return this.leaves9 ?? Infinity;
  }
  /** Seconds since the snap. */
  get since() {
    return this.snapped < 0 ? 0 : this.t - this.snapped;
  }
  /** Where a ball thrown now would come down on his man, and how long it would take. */
  private spot(m: number[], fought: boolean): { x: number; y: number; air: number } {
    const [mx, my, vx, vy] = m as [number, number, number, number], a = OPEN.air, W = this.way;
    let air: number = fought ? a.fought : a.near, x = mx, y = my;
    for (let i = 0; i < 3; i++) {
      // (Not all of his way: he gets there with a step to spare. A man who stands gets it a little up the field of him.)
      const run = Math.hypot(vx, vy) > 2.5;
      const k = fought ? OPEN.holds : OPEN.leads;
      [x, y] = [mx + vx * air * k, my + (run ? vy * k : W * 2.5) * air];
      const wide = x;
      x = Math.max(this.room.left + 2.2, Math.min(this.room.right - 2.2, x));
      y = Math.max(this.free.near + 1.5, Math.min(this.room.far - 1.5, y));
      if (fought) break;
      // (The side of the field is near: it comes as he gets there, not after it.)
      if (Math.abs(wide - x) > 0.3 && Math.abs(vx) > 2.5) air = Math.min(air, Math.max(a.least, Math.abs(x - mx) / Math.abs(vx)));
      else {
        const far = Math.hypot(x - this.qb.x, y - this.qb.y), [n, f] = a.yards;
        air = a.near + (a.far - a.near) * Math.max(0, Math.min(1, (far - n) / (f - n)));
      }
    }
    return { x, y, air };
  }
  /** How far short of that ball the corner would be: he has to stop what he is doing first, and then he runs. */
  private short(): number {
    const s = this.was.find((q) => q.t >= this.t - OPEN.sees) ?? this.was[0];
    if (!s) return -9;
    const p = this.spot(s.m, false), [cx, cy, cvx, cvy] = s.c as [number, number, number, number], late = between(OPEN.weight, this.level), q = this.feel === "A" ? null : LEGS[this.feel], top = this.me.top * (q?.top ?? 1);
    return Math.hypot(cx + cvx * late - p.x, cy + cvy * late - p.y) - top * OPEN.reckons * Math.max(0, p.air - late);
  }
  override step(dt?: number) {
    if (this.phase !== "pre" && this.snapped < 0) (this.snapped = this.t), (this.throwAt0 = this.t + OPEN.from + OPEN.arm);
    if (this.gone < 0) this.react = (between(OPEN.late, this.level) + (this.feel === "C" ? 0 : OPEN.legs)) * (!this.gentle && this.head.waits ? HEAD.waiting : 1);
    if (this.snapped >= 0 && this.gone < 0 && this.cb) {
      const [m, c] = [this.wr, this.cb];
      this.was.push({ t: this.t, m: [m.x, m.y, m.vx, m.vy], c: [c.x, c.y, c.vx, c.vy] });
      if (this.was.length > 40) this.was.shift();
      if (this.leaves9 === null && this.since >= OPEN.from) {
        if (this.short() <= OPEN.room) this.openSince = null;
        else this.openSince ??= this.t;
        const open = this.openSince !== null && this.t - this.openSince >= OPEN.sure;
        if (open || this.since >= OPEN.waits) [this.sawOpen, this.leaves9] = [open || this.short() > OPEN.room, this.t + OPEN.arm];
      }
      // (His arm goes back, and there he is covered again: he keeps it, and looks on.)
      if (this.sawOpen && this.leaves9 !== null && this.short() < OPEN.shut) [this.sawOpen, this.leaves9, this.openSince] = [null, null, null];
      if (this.leaves9 !== null && this.t >= this.leaves9) this.toss();
    }
    return super.step(dt);
  }
  protected override toss() {
    // (He makes up his own mind when.)
    if (this.leaves9 === null || this.t < this.leaves9) return;
    const w = this.free, m = this.wr, fought = !this.sawOpen, p = this.spot([m.x, m.y, m.vx, m.vy], fought), out = m.x < (this.room.left + this.room.right) / 2 ? -1 : 1;
    // (Fought for: over both of them, to where only a jump gets it. Open: now and then one he takes on the run.)
    const run = !fought && (this.kind === "chest" || this.kind === "shoulder");
    this.gone = this.t;
    throwBall(w, { x: this.qb.x + 0.3, y: this.qb.y + 0.4 * this.way, z: TALL * 0.95 }, { x: Math.max(this.room.left + 2.2, Math.min(this.room.right - 2.2, p.x + (fought ? out * 0.8 : 0))), y: p.y, z: m.tall * (run ? 0.8 : topOf(m) + COVER.reach) }, p.air);
    w.ball!.needs = run ? "feet" : "jump";
    // (From here on he goes by the ball, and sees that late too.)
    this.react = between(OPEN.ball, this.level);
    if (this.cb) this.cb.yields = false;
    if (this.sawOpen && this.cb) this.cb.rush = OPEN.chases;
    this.qb.pose = "throw";
    this.events.push("throw:touch");
  }
  /** A tight one, and he gets in front of his man: on the ball's way before it is there, and up in time. */
  private fronts(m: Man) {
    const w = this.free, b = w.ball!, v = Math.hypot(b.vx, b.vy) || 1, left = b.aim.t - w.t, x = b.aim.x - (b.vx / v) * OPEN.before - m.x, y = b.aim.y - (b.vy / v) * OPEN.before - m.y, d = Math.hypot(x, y), k = Math.min(1, d / Math.max(0.12, left) / m.top + 0.04);
    m.stick = d < 0.12 ? [0, 0] : [(x / d) * k, (y / d) * k];
    if (!m.leap && m.down <= 0 && left <= LEAP.jump.peak && d < 2.5) leap(w, m, "jump");
  }
  protected override covers(m: Man) {
    const w = this.free, b = w.ball;
    if (!this.end && this.gone >= 0 && !this.sawOpen && this.inFront && b && !b.loose && this.t - this.gone > this.react) return void this.fronts(m);
    super.covers(m);
    if (this.end && this.flight9) (this.flight9 = false), !this.carry && delete m.rush;
    if (this.end) return void (this.weight = [m.stick[0], m.stick[1]]);
    if (this.gone < 0) {
      const was = this.past.find((p) => p.t >= this.t - this.react);
      if (was) this.head.sees(m, was, { t: this.t, level: this.level, react: this.react, quick: this.feel === "C", way: this.way, inside: m.x < this.mid ? 1 : -1, weight: this.weight, believes: this.gentle ? null : { dice: this.dice.believes, often: between(OPEN.believes, this.level) } }) && w.events.push(`cut:${this.wr.id}:${m.id}`);
      this.head.stumbles(m, this.t);
    }
    // His weight comes round, it isn't round.
    const k = 1 - Math.exp(-1 / 60 / (between(OPEN.weight, this.level) / 2.2)), [x, y] = m.stick;
    this.weight = [this.weight[0] + (x - this.weight[0]) * k, this.weight[1] + (y - this.weight[1]) * k];
    m.stick = [this.weight[0], this.weight[1]];
  }
}

/** One ball of it, lined up: air-practice.ts's `oneOnOne`, with a passer who watches. */
export function openOne(o: { off: PlayOptions["off"]; def: PlayOptions["def"]; play: Play; rng: Rng }, kind: Throw, side: -1 | 1, level: number, feel: Feel, gentle = false): OpenOne {
  const s = new OpenOne({ ...o, los: ONE.los }, kind, side, level, gentle);
  s.feel = feel;
  return s;
}
