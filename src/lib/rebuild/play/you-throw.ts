/**
 * TWO ON TWO, the person is the quarterback (Cory, Dec 26: "the person can be the receiver, and in a second step the quarterback"). Everything else is TWO ON TWO's (two-on-two.ts).
 *
 *  UNTIL THE BALL IS GONE the thumb moves him, and two buttons throw: to the man on the left, to the man on the right; a tap is hard and flat, held it goes up high.
 *  A RUSHER comes after a count. He throws himself at him once he is near: stepped aside in that moment, he goes past. Caught, the try is over where he stands.
 *  AS THE BALL LEAVES HIS HAND the person is the man it goes to: that one runs under it by himself until the thumb is let go and pushed again; JUMP, the catch and the run after it are his.
 *  OVER THE LINE with the ball he can't throw any more: he runs with it himself.
 */
import { ballIn, LEAP, leap, legs, PULL, setFeel, type Man } from "./air";
import { faces, manOf, TALL, toward } from "./air-practice";
import { FIELD_W, type Play } from "./design";
import type { Feel } from "./feel";
import type { Ent, PlayOptions } from "./sim";
import { TWO, type Throws, TwoOnTwo } from "./two-on-two";

export const YOURS = {
  /** From the button to the ball leaving his hand (seconds). */
  winds: 0.28,
  /** A tap and a held one: yards a second, seconds more, at least and at most in the air. */
  hard: { pace: 27, more: 0.06, air: [0.5, 1.3] },
  high: { pace: 20, more: 0.5, air: [0.95, 2] },
  /** On the run his throw is so many times as far off at full speed; hit as he throws, so many times. */
  running: 2.2, hit: 4,
  /** A corner who saw it coming: so late he goes, so much the better claim to it, and so much farther from the top of his jump he still beats a man who is at his. */
  /** Until so long after the snap the corners sit on the quick ball: whoever isn't gold then is jumped (seconds). */
  quick: 1.5,
  jumps: { react: 0.02, fights: 0.4, edge: 0.06, /** And comes so many times as fast. */ burst: 1.2, /** He steps before the man, so far toward the passer (yards), and is there for a flat one; and for a high one so much sooner (seconds). */ before: 0.8, sooner: 0.05, /** He holds his man up on the way to a high one while he is this near (yards), until so long before it comes. */ beside: 2.2, lets: 0.3, /** So many times as far his hands get to it: else throwing at once, or holding the button every time, always won. */ reach: { flat: 2, high: 4.5 } },
  /** So long after it has left his hand the picture stays with him (seconds). */
  sees2: 0.18, /** Gold so short a time ago is still gold (seconds). */ just: 0.4, /** And if he was hit as he threw: he goes down so long after it, and it stays longer. */ falls: 0.1, seesHit: 0.4,
  /** The mate's corner sees his way as soon as the other one does. */
  sees: 0.9,
  /** The rusher: where he waits, after how long he comes, how fast (a share of his own full speed), how late he sees where he goes. */
  rush: { at: 2.4, count: 1, runs: 0.92, late: 0.24 },
  /** From this near he winds up: so long he sinks, at this share of his speed, and where he goes is settled as he begins. Then he throws himself there, for so long, so many times as
   *  fast, and has him this near. A step aside in time and he goes past; then he needs so long to come again. */
  dives: { from: 3.2, tells: [0.34, 0.28, 0.24], sinks: 0.35, lasts: 0.4, times: 1.45, has: 1, lost: 0.75 },
} as const;

/**
 * How hard they make it: kind until his first touchdown (0), then a step for every touchdown in a row; stopped once, it is the first step again. What beats him is always something he
 * did, and it is to be seen before it happens: he stood there while the rusher came, or he threw to a man who wasn't gold.
 *  `count`, `runs`, `tells`: when the rusher comes, how fast, and how long he sinks before he throws himself at him (times YOURS.dives.tells).
 *  `starts`, `over`, `late`: the corners (two-on-two.ts `Corners`): how near they line up and stay, how late they see a cut. `good`: how good they are at all (0 to 1).
 *  `reads`: thrown to somebody less open than this (yards) who wasn't gold just before: his corner was off with the wind-up. `takes`: less open than this, and he holds on to it.
 */
export interface Hard { count: number; runs: number; tells: number; starts: number; over: number; late: number; good: number; reads: number; takes: number }
export const HARD: readonly Hard[] = [
  { count: 1, runs: 0.92, tells: 1, starts: 3.6, over: 1.3, late: 1, good: 0.5, reads: -9, takes: -9 },
  { count: 0.9, runs: 0.96, tells: 1, starts: 3, over: 1.15, late: 0.8, good: 0.8, reads: 1.4, takes: 0.1 },
  { count: 0.74, runs: 0.98, tells: 0.97, starts: 2.8, over: 1.08, late: 0.72, good: 0.87, reads: 1.4, takes: 0.1 },
  { count: 0.58, runs: 1.01, tells: 0.93, starts: 2.6, over: 1.02, late: 0.63, good: 0.93, reads: 1.4, takes: 0.1 },
  { count: 0.42, runs: 1.03, tells: 0.9, starts: 2.4, over: 0.95, late: 0.55, good: 1, reads: 1.4, takes: 0.1 },
];

export class YouThrow extends TwoOnTwo {
  private hard: Hard = HARD[0]!;
  /** Before the snap: how hard (0 is kind). */
  harder(step: number) {
    this.hard = HARD[Math.max(0, Math.min(HARD.length - 1, step))]!;
    const { starts, over, late } = this.hard;
    this.against({ ...this.how, starts, over, late }, false);
  }
  /** Himself, as long as he has it; the man who rushes; and the receiver the base calls the person's. */
  readonly you: Man;
  readonly rushMan: Man;
  private readonly one: Man;
  private leg = 0;
  /** The thumb since the throw: let go, and pushed again. */
  private free1 = false;
  private taken = false;
  private trail: { t: number; x: number; y: number; vx: number; vy: number }[] = [];
  private dives = 0;
  private dive: { at: number; way: [number, number] } | null = null;
  private lostTill = 0;
  private hurried = false;
  /** He ran with it, or was brought down with it: nobody has caught anything. */
  kept = false;
  /** When each of his two was gold last; and whether this ball was thrown to one who wasn't. */
  private readonly goldAt: Record<string, number> = {};
  private blind = false;
  private tight = false;
  /** The man whose button is held. */
  holds: string | null = null;

  constructor(o: Omit<PlayOptions, "play" | "look"> & { play: Play }, way: number, side: -1 | 1, level: number, far: number) {
    super(o, way, side, level, far);
// (One of the five, the big one if he is there. Whoever only fills a line-up up has an id that says so.)
    const free = this.everybody.filter((e) => e.side === "d" && !this.byId.has(e.id)), real = free.filter((e) => !e.id.startsWith("off-")), from = real.length ? real : free, rushE = [...from].sort((a, b) => b.p.wt - a.p.wt)[0]!;
    this.one = this.me;
    this.you = manOf(this.qb);
    this.rushMan = manOf(rushE);
    const put = (e: Ent, m: Man, x: number, y: number, dir: number) => (Object.assign(e, { x, y, sx: x, sy: y, dir, vx: 0, vy: 0, pose: "set" }), Object.assign(m, { x, y, dir, vx: 0, vy: 0 }));
    put(this.qb, this.you, this.qb.x, this.qb.y, 0);
    put(rushE, this.rushMan, this.qb.x + side * 1.2, YOURS.rush.at, Math.PI);
    const self = this as unknown as { ents: Ent[]; me: Man };
    self.ents = [...this.ents, rushE];
    this.byId.set(rushE.id, rushE);
    self.me = this.you;
    this.passer.slips = this.passer.hit = null;
  }
  override get feel(): Feel {
    return this.free.feel ?? "A";
  }
  override set feel(f: Feel) {
    setFeel(this.free, [this.one, this.mate, ...this.corners, this.you, this.rushMan], f);
  }
  /** The ball has only just left his hand: the picture is still his. */
  get justThrew() {
    return this.gone >= 0 && !this.kept && this.t - this.gone < (this.hurried ? YOURS.seesHit : YOURS.sees2);
  }
  /** Which of his two men stands on that side now (as the buttons lie). */
  man(side: "left" | "right"): Man {
    const [a, b] = this.one.x <= this.mate.x ? [this.one, this.mate] : [this.mate, this.one];
    return side === "left" ? a : b;
  }
  isOpen(m: Man) {
    return this.passer.open.includes(m.id);
  }
  /** (Each time a little shorter.) */
  private get sinksFor() {
    return (YOURS.dives.tells[Math.min(this.dives, YOURS.dives.tells.length) - 1] ?? YOURS.dives.tells[0]) * this.hard.tells;
  }
  /** He winds up: since when, for the ring at his feet. */
  get rushTells(): { t: number; tells: number } | null {
    return this.dive && this.t - this.dive.at < this.sinksFor + 0.1 ? { t: this.t - this.dive.at, tells: this.sinksFor } : null;
  }
  /** He still can throw. */
  get canThrow() {
    return this.phase === "live" && this.gone0 && !this.kept && this.t >= TWO.snap;
  }
  throwTo2(side: "left" | "right", high: boolean): boolean {
    const p = this.passer;
    if (!this.canThrow || p.throws) return false;
    const m = this.man(side);
    p.throws = { at: this.t + YOURS.winds, to: m.id, high };
    this.chose = { to: m.id, you: this.freeBy(this.one), mate: this.freeBy(this.mate) };
    this.blind = this.t - (this.goldAt[m.id] ?? -9) > YOURS.just && this.freeBy(m) < (this.hard.reads > 0 && this.t < YOURS.quick ? TWO.open : this.hard.reads);
    this.tight = this.freeBy(m) < this.hard.takes;
    return true;
  }
  protected override get slower() {
    return YOURS.sees;
  }
  override press(kind: "jump" | "dive", ago = 0) {
    return this.gone0 ? false : super.press(kind, ago);
  }
  override thumb(right: number, up: number) {
    super.thumb(right, up);
    this.feels(Math.hypot(right, up));
  }
  override run(dx: number, dy: number) {
    super.run(dx, dy);
    this.feels(Math.hypot(dx, dy));
  }
  private feels(len: number) {
    if (this.gone0) return;
    if (len < 0.1) this.free1 = true;
    else if (this.free1) this.taken = true;
  }
  protected override throwsLike(): Throws {
    const p = this.passer, k = p.throws!.high ? YOURS.high : YOURS.hard, v = Math.hypot(this.you.vx, this.you.vy) / this.you.top;
    return { open: TWO.open, last: 0, late: 9, first: 0, back: 0, pace: k.pace, flat: k.more, high: k.more, air: k.air, lobs: 0, wild: (1 + (YOURS.running - 1) * Math.min(1, v)) * (this.hurried ? YOURS.hit : 1) };
  }
  protected override toss() {
    // From here on the person is the man it goes to.
    const other = this.passer.throws!.to === this.one.id ? this.mate : this.one, m = other === this.one ? this.mate : this.one, [a, b] = m === this.one ? [this.cb1, this.cb2] : [this.cb2, this.cb1];
    (this as unknown as { me: Man }).me = m;
    if (m === this.mate) [this.mate, this.cb1, this.cb2] = [other, a, b];
    const high = this.passer.throws!.high, out = super.toss();
    // (Into cover, and he was not gold just before either: his corner was off with the wind-up.)
    if (this.blind) (this.react = YOURS.jumps.react), Object.assign(this.cb!, { reads: this.tight, ...(this.cb!.grabs ? { grabs: { ...this.cb!.grabs, snap: this.cb!.grabs.snap * YOURS.jumps.reach[high ? "high" : "flat"] } } : {}), fights: (this.cb!.fights ?? 0) + YOURS.jumps.fights, edge: (this.cb!.edge ?? -0.02) + YOURS.jumps.edge });
    return out;
  }
  protected override quarterback(dt: number) {
    const p = this.passer, t = this.t, y = this.you, e = this.qb, does = (d: typeof p.does) => p.does !== d && ((p.does = d), (p.since = t));
    if (this.kept) return;
    if (!this.gone0) return void (this.hurried && t - this.gone > YOURS.falls ? does("down") : p.does !== "down" && does("threw"));
    this.film.push({ you: this.freeBy(this.one), mate: this.freeBy(this.mate) });
    const f = this.film[Math.max(0, this.film.length - 6)]!;
    p.open = [...(f.you > TWO.open ? [this.one.id] : []), ...(f.mate > TWO.open ? [this.mate.id] : [])];
    for (const id of p.open) this.goldAt[id] = t;
    if (t < TWO.snap) return void does("snap");
    // His eyes: on whom he is about to throw to, else on the better of the two.
    const better = p.throws?.to ?? this.holds ?? (f.you >= f.mate ? this.one.id : this.mate.id);
    if (p.looks !== better && (p.throws || this.holds || t - p.looksSince > TWO.looks[0])) [p.looks, p.looksSince] = [better, t];
    const at = p.looks === this.mate.id ? this.mate : this.one;
    e.dir = y.dir = faces(e.dir, Math.atan2(at.x - y.x, at.y - y.y), dt * 0.9);
    does(p.throws ? "winds" : "stands");
    if (p.throws && t >= p.throws.at - 1e-6) return void this.toss();
    if (!p.throws && y.y > 0.2) this.keeps(this.cb1, false);
  }
  /** He has it himself: over the line, or brought down with it. */
  private keeps(foe: Man, down: boolean) {
    const w = this.free, m = this.you, p = this.passer, id = down ? this.rushMan : foe;
    this.kept = true;
    this.gone = this.t;
    w.ball = { x: m.x, y: m.y, z: TALL * 0.6, vx: 0, vy: 0, vz: 0, aim: { x: m.x, y: m.y, z: TALL * 0.6, t: w.t }, pull: PULL, loose: false };
    [w.held, w.dead] = [m.id, false];
    [this.wr, this.cb, w.men, this.past] = [m, id, [m, id], []];
    [this.legsOf[0], this.legsOf[1]] = [this.mate, this.cb2];
    this.end = { kind: "caught", bobbled: false, timed: null, perfect: false, off: 0, over: false };
    this.endAt = this.t;
    this.carry = { x: m.x, y: m.y, at: this.t, yards: 0, over: null, overAt: 0 };
    [p.does, p.since, p.throws] = [down ? "down" : "runs", this.t, null];
    if (!down) return;
    [this.carry.over, this.carry.overAt] = ["tackled", this.t];
    p.hit = { at: this.t, by: this.rushMan.id };
    w.events.push(`tackle:${m.id}:${this.rushMan.id}`, `ran:${m.id}:tackled`);
  }
  /** He saw it coming: he steps before his man, into the way of the ball. */
  protected override covers(m: Man) {
    const b = this.free.ball;
    if (!this.blind || m !== this.cb || this.gone0 || this.end || !b || b.loose || m.leap || m.down > 0) return super.covers(m);
    if (b.aim.z > m.tall * 0.86) {
      // (A high one: he is under it a moment before the man is, and up for it.)
      const J = YOURS.jumps, left = b.aim.t - this.free.t - J.sooner, p = ballIn(b, Math.max(0, left));
      m.stick = toward(m, p.x, p.y);
      // (Shoulder to shoulder on the way there: the man gets to it late.)
      const o = this.wr;
      if (left > J.lets && Math.hypot(o.x - m.x, o.y - m.y) < J.beside) o.slow = Math.max(o.slow, 0.12);
      if (left < LEAP.jump.peak + 0.01 && Math.hypot(p.x - m.x, p.y - m.y) < 3) leap(this.free, m, "jump");
      return;
    }
    const n = Math.hypot(b.aim.x - this.you.x, b.aim.y - this.you.y) || 1, d = YOURS.jumps.before;
    m.rush = YOURS.jumps.burst;
    m.stick = toward(m, b.aim.x - ((b.aim.x - this.you.x) / n) * d, b.aim.y - ((b.aim.y - this.you.y) / n) * d);
  }
  /** The one who rushes. */
  private comes() {
    const r = this.rushMan, y = this.you, R = YOURS.rush, D = YOURS.dives, p = this.passer, far = Math.hypot(y.x - r.x, y.y - r.y);
    this.trail.push({ t: this.t, x: y.x, y: y.y, vx: y.vx, vy: y.vy });
    if (!this.gone0 || this.kept) return void (this.wr === y && !this.carry?.over && this.cb !== r ? (r.stick = toward(r, y.x + y.vx * 0.3, y.y + y.vy * 0.3, 0.9)) : (r.stick = [0, 0]), delete r.rush);
    if (this.t < this.hard.count) return void (r.stick = [0, 0]);
    if (this.dive) {
      const since = this.t - this.dive.at;
      if (since < this.sinksFor) delete r.rush;
      else r.rush = D.times;
      r.stick = since < this.sinksFor ? [this.dive.way[0] * D.sinks, this.dive.way[1] * D.sinks] : this.dive.way;
      if (far < D.has) {
        // As he throws: it goes, wild. Else it is over here.
        if (p.throws && p.throws.at - this.t < 0.15) {
          this.hurried = true;
          p.throws = { ...p.throws, at: this.t };
          p.hit = { at: this.t, by: r.id };
          this.dive = null;
          return this.toss();
        }
        return this.keeps(r, true);
      }
      if (since < this.sinksFor + D.lasts) return;
      p.slips = { at: this.t, by: r.id, way: y.x > r.x ? 1 : -1, clean: far > 1.6 };
      this.dive = null;
      this.lostTill = this.t + D.lost;
      delete r.rush;
    }
    if (this.t < this.lostTill) return void (r.stick = [r.stick[0] * 0.9, r.stick[1] * 0.9]);
    const o = this.trail.find((q) => q.t >= this.t - R.late) ?? this.trail[0]!;
    r.stick = toward(r, o.x + o.vx * R.late, o.y + o.vy * R.late, this.hard.runs);
    if (far < D.from) {
      const n = Math.hypot(y.x - r.x, y.y - r.y) || 1;
      this.dives++;
      this.dive = { at: this.t, way: [(y.x + y.vx * 0.12 - r.x) / n, (y.y + y.vy * 0.12 - r.y) / n] };
      this.free.events.push(`lunge:${r.id}`);
    }
  }
  protected override others(dt: number) {
    const w = this.free, y = this.you;
    super.others(dt);
    this.comes();
    if (this.gone0) this.leg = this.goesWay(this.one, this.ways.you, this.leg, this.cb1);
    else if (this.kept) {
      // He runs himself: the first of his two holds up the man on him, as the other one does.
      const c = this.cb1;
      this.one.stick = this.carry?.over ? [0, 0] : toward(this.one, c.x + (y.x - c.x) * 0.3, c.y + (y.y - c.y) * 0.3 + 0.6);
    } else {
      // The ball is his: he runs under it by himself until the thumb says otherwise.
      if (!this.end && !this.taken && w.ball && !this.me.leap && !this.thrownAway) {
        const b = w.ball, m = this.me, left = Math.max(0.08, b.aim.t - w.t), dx = b.aim.x - m.x, dy = b.aim.y - 0.3 - m.y, d = Math.hypot(dx, dy), k = Math.min(1, d / left / m.top + 0.03);
        m.stick = d < 0.12 ? [0, 0] : [(dx / d) * k, (dy / d) * k];
      }
      y.stick = [0, 0];
    }
    for (const m of [y, this.rushMan, ...(this.kept ? [this.one] : [])]) if (!w.men.includes(m)) legs(w, m, dt);
    if (this.gone0) y.x = Math.max(1, Math.min(FIELD_W - 1, y.x));
  }
  override step(dt = 1 / 60) {
    super.step(dt);
    for (const m of [this.you, this.rushMan, this.one, this.mate]) {
      const e = this.byId.get(m.id)!, threw = m === this.you && this.gone >= 0 && !this.kept && this.t - this.gone < 0.55;
      Object.assign(e, { x: m.x, y: m.y, vx: m.vx, vy: m.vy, dir: m === this.you && this.gone0 ? e.dir : m.dir, pose: threw ? "throw" : m.down > 0 ? "down" : Math.hypot(m.vx, m.vy) > 0.8 ? "run" : "set" });
    }
    if (this.gone0 && this.phase !== "pre" && this.t >= TWO.snap) Object.assign(this.ball, { x: this.you.x + 0.2, y: this.you.y + 0.3 });
  }
}
