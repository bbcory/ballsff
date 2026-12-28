/**
 * ONE ON ONE, he catches, and getting open counts. In air-practice.ts the ball leaves a third of a second after the snap and hangs so long that the corner is under it again
 * whatever he ran. Here:
 *
 *  HE RUNS FIRST. The passer watches the two of them, a moment late as a person would. The moment his man is getting away from the corner the ball comes, to where he is running,
 *  and no longer in the air than it needs. Nobody open for a while: he puts one up all the same, high, and it is a jump ball.
 *  THE CORNER BITES. He sees a cut late, and then he goes for it with all he has: a plain cut he is nearly on again, a fake has sent him the wrong way. What he was doing he has to
 *  stop first. The worse he is, the later he sees it and the longer he goes for it.
 *  A STEP WON STAYS WON. He sees the ball late too, and then he runs to it no faster than a man runs.
 *
 * Nothing in it knows what the thumb does: only where the two men are. The jump, the catch and the run after it are air.ts's and air-practice.ts's, unchanged.
 */
import type { Rng } from "@/lib/games/rng";
import { type Man, throwBall, topOf } from "./air";
import { AirPractice, COVER, ONE, TALL, type Throw } from "./air-practice";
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
  leads: 0.9, chases: 0.92,
  /** The corner: how late he sees a cut and how long his weight takes to come round, the worst and the best; and how late he sees the ball. */
  late: [0.32, 0.08] as const, weight: [0.36, 0.12] as const, /** With legs that take longer to come round (feel.ts B) the corner is this much later too. */ legs: 0.09, ball: [0.42, 0.3] as const,
  /** A cut is this much of a turn (radians), or this much of his speed gone; he goes for it so long, to where the man would be so much later. */
  cut: { turn: 0.7, slows: 0.5, bites: [0.5, 0.3] as const, ahead: 0.45, /** So long he still sees where the cut is going; after that he has made up his mind. */ makes: 0.2, /** One who stops: how hard he comes up on him and for how much of that time, the worst and the best. */ comes: [1, 0.35] as const },
} as const;
const between = (a: readonly [number, number], k: number) => a[0] + (a[1] - a[0]) * k;

export class OpenOne extends AirPractice {
  /** When it leaves the passer's hand: null until he has made up his mind. And whether he saw his man open. */
  private leaves9: number | null = null;
  sawOpen: boolean | null = null;
  private readonly was: { t: number; m: number[]; c: number[] }[] = [];
  /** How the man he covers was going, as he last made it out; and until when he goes for the cut he saw, and where to. */
  private going: [number, number] | null = null;
  private bite: { at: number; stops: boolean; x: number; y: number } | null = null;
  /** Where the corner's weight is going. */
  private weight: [number, number] = [0, 0];
  private snapped = -1;
  private openSince: number | null = null;
  private flight9 = true;

  constructor(o: Omit<PlayOptions, "look" | "play"> & { play: Play }, kind: Throw, side: -1 | 1, level: number) {
    super(o, "covered", kind, side, level, { left: 0, right: FIELD_W, far: ONE.far });
  }
  /** When the ball goes, for the drawing: he winds up for it. Not yet made up his mind: he only looks. */
  get throwsAt(): number {
    return this.leaves9 ?? Infinity;
  }
  /** Seconds since the snap. */
  private get since() {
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
    return Math.hypot(cx + cvx * late - p.x, cy + cvy * late - p.y) - top * OPEN.chases * Math.max(0, p.air - late);
  }
  override step(dt?: number) {
    if (this.phase !== "pre" && this.snapped < 0) (this.snapped = this.t), (this.throwAt0 = this.t + OPEN.from + OPEN.arm);
    if (this.gone < 0) this.react = between(OPEN.late, this.level) + (this.feel === "C" ? 0 : OPEN.legs);
    if (this.snapped >= 0 && this.gone < 0 && this.cb) {
      const [m, c] = [this.wr, this.cb];
      this.was.push({ t: this.t, m: [m.x, m.y, m.vx, m.vy], c: [c.x, c.y, c.vx, c.vy] });
      if (this.was.length > 40) this.was.shift();
      if (this.leaves9 === null && this.since >= OPEN.from) {
        if (this.short() <= OPEN.room) this.openSince = null;
        else this.openSince ??= this.t;
        const open = this.openSince !== null && this.t - this.openSince >= OPEN.sure;
        if (open || this.since >= OPEN.waits) [this.sawOpen, this.leaves9] = [open, this.t + OPEN.arm];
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
    if (this.sawOpen && this.cb) this.cb.rush = OPEN.chases;
    this.qb.pose = "throw";
    this.events.push("throw:touch");
  }
  /** He sees a cut: he goes for it. */
  private bites(m: Man) {
    const was = this.past.find((p) => p.t >= this.t - this.react);
    if (!was) return;
    const v = Math.hypot(was.vx, was.vy), g = this.going, gv = g ? Math.hypot(...g) : 0;
    if (this.bite && this.t >= this.bite.at + between(OPEN.cut.bites, this.level) * (this.bite.stops ? between(OPEN.cut.comes, this.level) : 1)) this.bite = null;
    if (!g || gv < 3) {
      if (v > 3) this.going = [was.vx, was.vy];
    } else {
      const turn = v > 2 ? Math.abs(Math.atan2(was.vx * g[1] - was.vy * g[0], was.vx * g[0] + was.vy * g[1])) : 0, slows = v < gv * OPEN.cut.slows;
      if (turn > OPEN.cut.turn || slows) {
        // (One who stops: he comes up on him.)
        this.bite = { at: this.t, stops: slows, x: was.x, y: was.y };
        this.going = v > 3 ? [was.vx, was.vy] : null;
      } else if (v > gv) this.going = [g[0] + (was.vx - g[0]) * 0.1, g[1] + (was.vy - g[1]) * 0.1];
    }
    if (this.bite) {
      if (this.t < this.bite.at + OPEN.cut.makes) {
        const far = this.bite.stops ? 0 : this.react + OPEN.cut.ahead;
        [this.bite.x, this.bite.y] = [was.x + was.vx * far, was.y + was.vy * far];
      }
      const dx = this.bite.x - m.x, dy = this.bite.y - m.y, d = Math.hypot(dx, dy);
      const hard = this.bite.stops ? between(OPEN.cut.comes, this.level) : 1;
      m.stick = d < 0.3 ? [0, 0] : [(dx / d) * hard, (dy / d) * hard];
    }
  }
  protected override covers(m: Man) {
    super.covers(m);
    if (this.end && this.flight9) (this.flight9 = false), !this.carry && delete m.rush;
    if (this.end) return void (this.weight = [m.stick[0], m.stick[1]]);
    if (this.gone < 0) this.bites(m);
    // His weight comes round, it isn't round.
    const k = 1 - Math.exp(-1 / 60 / (between(OPEN.weight, this.level) / 2.2)), [x, y] = m.stick;
    this.weight = [this.weight[0] + (x - this.weight[0]) * k, this.weight[1] + (y - this.weight[1]) * k];
    m.stick = [this.weight[0], this.weight[1]];
  }
}

/** One ball of it, lined up: air-practice.ts's `oneOnOne`, with a passer who watches. */
export function openOne(o: { off: PlayOptions["off"]; def: PlayOptions["def"]; play: Play; rng: Rng }, kind: Throw, side: -1 | 1, level: number, feel: Feel): OpenOne {
  const s = new OpenOne({ ...o, los: ONE.los }, kind, side, level);
  s.feel = feel;
  return s;
}
