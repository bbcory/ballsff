/**
 * Park online: football's ONE ON ONE with a friend on two phones, the smallest version (the page: one-on-one-two-phones-football.md in
 * the shared notes). One is the receiver, one the corner on him, the computer's passer throws; four balls, then they swap, four more;
 * only the receiver scores, as in ONE ON ONE alone (lib/park/football/one/go.ts).
 *
 * WHO RUNS THE BALL: the receiver's phone, every ball of its own half. It tells the other phone, step by step, what both thumbs did,
 * and that phone plays exactly those steps back from the same line-up and the same luck. So the corner's phone decides nothing, and
 * its score is only what it is told. At half time the phones change jobs with the men: whatever the line costs, it costs both the same.
 *
 * Nothing here is stored and nothing goes anywhere but from phone to phone over the line it is given (types.ts `Wire`).
 */
import { freshSeed, makeRng } from "@/lib/games/rng";
import type { Lineup } from "@/lib/rebuild/depth";
import { LATE, press as airPress, type LeapKind, type Man } from "@/lib/rebuild/play/air";
import { AirPractice, ONE as LOT, YOU, type AirEnd, type AirMode, type Throw } from "@/lib/rebuild/play/air-practice";
import { FIELD_W, type Play } from "@/lib/rebuild/play/design";
import type { Feel } from "@/lib/rebuild/play/feel";
import { factsOf, type BallSeen } from "@/lib/park/football/one/facts";
import { goAfter, goOver, goScore, newGo, nextBall, type BallFacts, type Go } from "@/lib/park/football/one/go";
import type { Wire } from "./types";

export const TWO = {
  /** How they both run: one feel for both phones, or the two would play different balls. */
  feel: "B" as const,
  /** A message every so many milliseconds. */
  every: 50,
  /** Steps the corner's phone keeps in hand before it starts a ball, and how many it may be behind before it plays two at a time. */
  hold: 3,
  most: 9,
  /** Steps at most in one message. */
  rows: 90,
  /** Every so many steps the men and the ball are compared. */
  check: 30,
  /** Nothing heard for this long (ms): the game stands. */
  quiet: 2000,
  /** And for this long: the screen says the friend has gone, with a way out. */
  gone: 20_000,
  /** How long the receiver's phone waits for the other to have caught up before the next ball (ms), and how near is near enough (steps). */
  waits: 1500,
  near: 30,
  /** The breath at half time (ms). */
  swap: 2500,
  /** A press is said in this many messages. */
  says: 4,
  /**
   * The corner's press counts on the step his own screen showed when he made it: the receiver's phone goes back that far and plays
   * the ball again with it, at most this many steps (0.4 s). What is older still is made good by the rules as far as they do
   * (air.ts LATE). 0: never go back, a press counts as it arrives.
   */
  back: 24,
};

/** One ball: which half, which of the four, what is thrown, to which side, and the number its luck is drawn from. */
export interface Spec {
  half: 0 | 1;
  k: number;
  kind: Throw;
  side: 1 | -1;
  seed: number;
}
const keyOf = (s: Spec) => s.seed * 100 + s.half * 10 + s.k;
/** One step as the receiver's phone played it: his thumb (right, up, on the picture), the corner's stick (on the field), then three numbers for each press of the receiver's made before it: 0, what (0 jump, 1 dive), 0. */
export type Row = number[];
/** One press of the corner's: its number, the step it is done before, what (0 jump, 1 dive), and how many steps old the rules count it there. */
export type Jump = [number, number, number, number];
/** What a phone says, both ways, complete every time. */
export interface Word {
  seat: 0 | 1;
  /** The balls of the half in which this phone is the receiver, and what the rules said of each. */
  g: BallFacts[];
  /** How often `g` has changed: a late message never brings an old count back. */
  gv: number;
  /** From the phone that runs the ball: which ball, the steps from `a` on, where the corner's presses count, the newest comparison (the step it is of, then the numbers), and the message's number. */
  s?: Spec;
  a?: number;
  r?: Row[];
  c?: number[];
  pp?: Jump[];
  wn?: number;
  /** From the corner's phone: for which ball, his stick, how many steps he has, and his presses (number, what, the step he pressed on). */
  key?: number;
  st?: [number, number];
  have?: number;
  p?: [number, number, number][];
}
const q = (v: number) => Math.round(v * 100) / 100;
const NO_END: AirEnd = { kind: "missed", bobbled: false, timed: null, perfect: false, off: 0, over: false };

/**
 * One ball on one phone. `host`: this phone runs it (its person is the receiver). `copy`: this phone plays the other one's steps
 * back (its person is the corner). `idle`: nobody has snapped anything yet, the men stand at the line.
 */
export class TwoBall extends AirPractice {
  /** Two phones: no beat after a play (air-practice.ts). */
  protected override get shows() {
    return false;
  }
  /** Host: every step it played. Copy: the steps it has been told, from the first. */
  rows: Row[] = [];
  /** Copy: how many of them it has played. */
  done = 0;
  /** The corner's presses, the same list on both phones: each is done before the step it names. */
  cp: Jump[] = [];
  /** The corner's stick, on the field. */
  far: [number, number] = [0, 0];
  /** This phone's thumb, on the picture. */
  pad: [number, number] = [0, 0];
  /** Copy: the comparisons it has been told, by step; how many were off, and by how much at most (yards). */
  checks = new Map<number, number[]>();
  wrong = 0;
  off = 0;
  /** Host: the newest comparison. */
  check: number[] | null = null;
  /** Host: how old each of the corner's presses was (steps), and how many were older than going back and the rules together make good. */
  ages: number[] = [];
  old = 0;
  /** Host: each of them: the step it arrived before, what, and the step he pressed on. */
  log: [number, number, number][] = [];
  /** How often this phone played the ball again from its first step, and how often that changed an end its screen had shown. */
  replays = 0;
  undone = 0;
  /** Host: true while the other phone is not heard: the game stands. */
  stands: () => boolean = () => false;
  /** Host: an end that had been shown is not the end any more. */
  undo: () => void = () => undefined;
  /** Copy: this phone's own press, to be said; it answers with the press's number. */
  says: (kind: LeapKind, seen: number) => number = () => 0;
  /** Copy, on the corner's own phone: his press is done here at once, on the step he made it, before the other phone has said where it counts. */
  local = false;
  /** Copy: the other phone has gone on, this ball is over here whatever it shows; and it was left before its end had been shown here. */
  left = false;
  unseen = false;
  private pend: number[] = [];
  private going = false;
  private fixed = false;
  readonly key: number;

  constructor(private o0: { off: Lineup; def: Lineup; play: Play }, readonly spec: Spec, readonly part: "host" | "copy" | "idle", /** This phone's person is the corner. */ readonly corner = part === "copy") {
    super({ ...o0, los: LOT.los, rng: makeRng(spec.seed) }, "covered", spec.kind, spec.side, 0.5, { left: 0, right: FIELD_W, far: LOT.far });
    this.key = keyOf(spec);
    this.feel = TWO.feel;
    this.fixed = true;
    if (spec.kind !== "short") this.sooner(LOT.sooner[TWO.feel] + (spec.kind === "deep" || spec.kind === "shoulder" ? 0.35 : 0));
    // The corner is a person's: his hands are a person's corner's (air-practice.ts YOU), and nobody steers him but his own stick.
    const c = this.cb!;
    c.plain = false;
    delete c.edge;
    Object.assign(c, { slaps: { ...YOU.slaps, deep: YOU.reach[TWO.feel].deep }, fights: YOU.fights, hands: YOU.reach[TWO.feel].hands });
    this.steers();
    this.looks(true);
  }
  private steers() {
    (this as unknown as { covers: (m: Man) => void }).covers = (m) => {
      m.stick = [this.far[0], this.far[1]];
      m.asks = Math.hypot(this.far[0], this.far[1]);
    };
  }
  /**
   * The rules always play it as "a receiver, covered" with the receiver as the thumb's man: that is what both phones must work out
   * alike. Only for the picture (the camera, the side that is lit) the corner's phone says it is the corner's ball.
   */
  private looks(shown: boolean) {
    const s = this as unknown as { me: Man; mode: AirMode };
    s.me = shown && this.corner ? this.cb! : this.wr;
    s.mode = shown && this.corner ? "corner" : "covered";
  }
  /** One feel for both phones: the button on the screen changes nothing here. */
  override get feel(): Feel {
    return super.feel;
  }
  override set feel(f: Feel) {
    if (!this.fixed) super.feel = f;
  }
  override takes(was: AirPractice) {
    if (was instanceof TwoBall) this.pad = was.pad;
  }
  override thumb(right: number, up: number) {
    this.pad = [q(right), q(up)];
  }
  /** The corner's thumb as his stick on the field: his picture looks the other way. */
  get stick(): [number, number] {
    const h = this.heading + Math.PI, [x, y] = this.pad;
    return [q(x * Math.cos(h) + y * Math.sin(h)), q(y * Math.cos(h) - x * Math.sin(h))];
  }
  override snap() {
    if (this.part !== "idle") super.snap();
  }
  override get ready() {
    return this.left || (this.part !== "idle" && super.ready);
  }
  /** The other phone has gone on to another ball. */
  leave() {
    this.left = true;
    if (!this.end) this.unseen = true;
    this.end ??= NO_END;
  }
  private does(who: number, kind: number, ago: number) {
    return this.phase === "live" && airPress(this.free, who ? this.cb! : this.wr, kind ? "dive" : "jump", ago);
  }
  /** This phone's own button. */
  override press(kind: LeapKind): boolean {
    if (this.phase !== "live") return false;
    const k = kind === "dive" ? 1 : 0;
    if (this.part === "copy") {
      const id = this.says(kind, this.done);
      // His own jump begins on his own screen with the next step. What was compared before doesn't know of it.
      if (this.local) this.cp = [...this.cp, [id, this.done, k, 0]], this.checks.clear();
      return true;
    }
    if (this.part !== "host") return false;
    this.pend.push(0, k, 0);
    return this.does(0, k, 0);
  }
  /**
   * Host: the corner's button, pressed on the picture of step `seen`. It counts on that step: the ball is played again from there
   * (TWO.back steps at most), and what is older still the rules make good as far as they do.
   */
  farPress(id: number, kind: number, seen: number) {
    if (this.part !== "host" || this.phase !== "live") return;
    const at = this.rows.length, age = Math.max(0, at - seen), back = Math.min(age, TWO.back), ago = Math.min(LATE, age - back);
    this.ages.push(age);
    this.log.push([at, kind, seen]);
    if (age - back > LATE) this.old++;
    this.cp = [...this.cp, [id, at - back, kind, ago]];
    this.check = null;
    this.replay(at);
  }
  /** Copy: where the corner's presses count, as the phone that runs the ball says. This phone's own that it hasn't said yet stay as they were made, for a while. */
  confirm(pp: Jump[]) {
    const next = [...pp, ...this.cp.filter((l) => !pp.some((x) => x[0] === l[0]) && this.local && this.done - l[1] < 90)];
    const [a, b] = [next.map((x) => x.join()), this.cp.map((x) => x.join())];
    if (a.join("|") === b.join("|")) return;
    const first = Math.min(...[...next.filter((x) => !b.includes(x.join())), ...this.cp.filter((x) => !a.includes(x.join()))].map((x) => x[1]));
    this.cp = next;
    this.checks.clear();
    // (A press that counts somewhere else than this phone showed it: the ball as it really went, from its first step.)
    if (first < this.done) this.replay(this.done);
  }
  /** The ball once more from its first step, as the steps and the presses say now; this world is that one from here on. */
  private replay(steps: number) {
    const b = new TwoBall(this.o0, this.spec, "copy", false), was = this.end;
    const mine = { part: this.part, corner: this.corner, local: this.local, rows: this.rows, cp: this.cp, stands: this.stands, says: this.says, undo: this.undo, pad: this.pad, pend: this.pend, ages: this.ages, old: this.old, log: this.log, replays: this.replays + 1, undone: this.undone, checks: this.checks, wrong: this.wrong, off: this.off, going: this.going };
    const far = this.far;
    [b.rows, b.cp] = [this.rows, this.cp];
    b.snap();
    while (b.done < steps) b.playsRow(1 / 60);
    Object.assign(this, b, mine, { check: null });
    if (this.part === "host") this.far = far;
    this.steers();
    this.looks(true);
    // (The receiver's own presses since the last step were done in the old world.)
    for (let i = 0; i + 2 < this.pend.length; i += 3) this.does(this.pend[i]!, this.pend[i + 1]!, this.pend[i + 2]!);
    if (was && this.end?.kind !== was.kind) this.undone++, this.undo();
  }
  private sum(): number[] {
    const w = this.free, b = w.ball, r = this.wr, c = this.cb!;
    return [r.x, r.y, r.vx, r.vy, c.x, c.y, c.vx, c.vy, b?.x ?? 0, b?.y ?? 0, b?.z ?? 0, w.held ? 1 : 0];
  }
  override step(dt = 1 / 60) {
    if (this.phase === "pre" || this.part === "idle") return;
    if (this.part === "host") {
      if (this.stands()) return;
      super.thumb(this.pad[0], this.pad[1]);
      this.rows.push([this.pad[0], this.pad[1], this.far[0], this.far[1], ...this.pend]);
      this.pend = [];
      for (const p of this.cp) if (p[1] === this.rows.length - 1) this.does(1, p[2], p[3]);
      super.step(dt);
      if (this.rows.length % TWO.check === 0) this.check = [this.rows.length, ...this.sum()];
      return;
    }
    const have = this.rows.length - this.done;
    if (have <= 0 || (!this.going && have < TWO.hold)) return void (have <= 0 && (this.going = false));
    this.going = true;
    this.playsRow(dt);
    if (this.rows.length - this.done > TWO.most) this.playsRow(dt);
    // (Far behind, after a break: faster still, so it is back with the other phone in a second or two.)
    for (let i = 0; i < 6 && this.rows.length - this.done > TWO.rows; i++) this.playsRow(dt);
  }
  /** The next step, exactly as it was played: the receiver's presses, then the corner's, then the thumbs. */
  private playsRow(dt: number) {
    const at = this.done++, row = this.rows[at]!;
    this.looks(false);
    for (let i = 4; i + 2 < row.length; i += 3) this.does(row[i]!, row[i + 1]!, row[i + 2]!);
    for (const p of this.cp) if (p[1] === at) this.does(1, p[2], p[3]);
    super.thumb(row[0]!, row[1]!);
    this.far = [row[2]!, row[3]!];
    super.step(dt);
    const told = this.checks.get(this.done);
    if (told) {
      const mine = this.sum(), off = Math.max(...mine.map((v, i) => Math.abs(v - told[i]!)));
      this.checks.delete(this.done);
      if (off > 1e-9) {
        // Two phones that add up differently: the men are put where the phone that runs it has them. (The ball has its own flight; it meets them there.)
        this.wrong++;
        this.off = Math.max(this.off, off);
        const [r, c] = [this.wr, this.cb!];
        [r.x, r.y, r.vx, r.vy, c.x, c.y, c.vx, c.vy] = told as [number, number, number, number, number, number, number, number];
      }
    }
    this.looks(true);
  }
}

/** What the screen shows of the game. */
export interface TwoView {
  /** Which half is on, and whether this phone's person is the receiver in it. */
  half: 0 | 1;
  catches: boolean;
  /** The balls of each half, by who was the receiver: [this phone's person, the friend]. */
  goes: [Go, Go];
  score: [number, number];
  /** The friend is not heard. */
  waiting: boolean;
  /** And has not been for so long that they are not coming back. */
  gone: boolean;
  /** Half time: they swap. */
  swap: boolean;
  over: boolean;
}

/** The whole game on one phone: eight balls, who runs which, what is said to the other phone and what is made of its words. */
export class TwoDuel {
  /** The balls of each half, by half: in half 0 seat 0 is the receiver, in half 1 seat 1. */
  goes: [Go, Go] = [newGo(), newGo()];
  ball: TwoBall | null = null;
  private spec: Spec | null = null;
  /** The ball the other phone runs, as far as it has been told. */
  private inbox: { spec: Spec; key: number; rows: Row[]; checks: Map<number, number[]>; at: number } | null = null;
  private heard = -1e9;
  private farHave = 0;
  private done = new Set<number>();
  private told: unknown = null;
  private gv = 0;
  private wn = 0;
  private farWn = 0;
  private farGv = -1;
  private asked: number | null = null;
  private swapAt: number | null = null;
  private presses: { p: [number, number, number]; left: number }[] = [];
  private n = 0;
  private last = -1e9;
  /** The luck of the first half's balls, by ball. */
  private seeds: number[] = [];

  constructor(readonly seat: 0 | 1, private wire: Pick<Wire, "send">, private channel: string, private o: { off: Lineup; def: Lineup; play: Play }, private now: () => number = () => performance.now(), private seed: () => number = freshSeed) {}

  get half(): 0 | 1 {
    return goOver(this.goes[0]) ? 1 : 0;
  }
  get over() {
    return goOver(this.goes[0]) && goOver(this.goes[1]);
  }
  /** The other phone is heard. */
  get met() {
    return this.now() - this.heard < TWO.quiet;
  }
  view(): TwoView {
    const mine = this.goes[this.seat], theirs = this.goes[this.seat ? 0 : 1], t = this.now();
    return { half: this.half, catches: this.half === this.seat, goes: [mine, theirs], score: [goScore(mine), goScore(theirs)], waiting: !this.met && !this.over, gone: !this.over && this.heard > 0 && t - this.heard >= TWO.gone, swap: this.swapAt !== null && t < this.swapAt + TWO.swap && !this.over, over: this.over };
  }
  private shape(s: Spec) {
    return { mode: "covered" as const, kind: s.kind, level: 0.5, side: s.side };
  }
  /** The practice's screen asks which ball comes (null: none yet). The first answer is the line-up they wait in. */
  next(): { mode: AirMode; kind: Throw; level: number; side: 1 | -1 } | null {
    const cur = this.ball, t = this.now();
    if (!cur) return this.shape((this.spec = { half: 0, k: -1, kind: "fade", side: this.seat ? 1 : -1, seed: 1 }));
    if (this.over) return null;
    if (this.half === this.seat) {
      // This phone's person catches: it runs the ball. Not before the other phone is there and has seen the last one out.
      if (this.swapAt === null && this.half === 1) this.swapAt = t;
      if (!this.met || (this.swapAt !== null && t < this.swapAt + TWO.swap)) return null;
      if (cur.part === "copy" && cur.done < cur.rows.length && t - (this.asked ??= t) < TWO.waits) return null;
      if (cur.part === "host" && (!cur.end || (this.farHave < cur.rows.length - TWO.near && t - (this.asked ??= t) < TWO.waits))) return null;
      this.asked = null;
      // (Both get the same four throws, each with the same luck: the second receiver's are the first one's again.)
      const go = this.goes[this.half], b = nextBall(go, 0);
      if (!b) return null;
      // (The last steps of the ball before, once more: after this the messages are the new ball's.)
      if (cur.part === "host") this.send();
      this.farHave = 0;
      return this.shape((this.spec = { half: this.half, k: go.balls.length, kind: b.kind, side: b.side, seed: this.half ? (this.seeds[go.balls.length] ?? this.seed()) : (this.seeds[go.balls.length] = this.seed()) }));
    }
    const inb = this.inbox;
    if (!inb || inb.key === cur.key) return null;
    if (cur.part === "copy" && cur.done < cur.rows.length && t - inb.at < TWO.waits) return null;
    return this.shape((this.spec = inb.spec));
  }
  /** The world for the ball `next` just named. */
  make(o: { off: Lineup; def: Lineup; play: Play } = this.o): TwoBall {
    const s = this.spec!, inb = this.inbox;
    const role = s.k < 0 ? "idle" : s.half === this.seat ? "host" : "copy";
    const b = new TwoBall(o, s, role, role === "idle" ? this.seat === 1 : role === "copy");
    if (role === "host") b.stands = () => !this.met || (this.over && b.ready);
    if (role === "host")
      b.undo = () => {
        // The end that was counted is not the end any more: the ball is open again until its new end is told.
        const h = s.half;
        if (this.goes[h].balls.length !== s.k + 1) return;
        this.goes[h] = { balls: this.goes[h].balls.slice(0, s.k) };
        this.gv++;
        this.told = null;
        if (h === 0) this.swapAt = null;
      };
    if (role === "copy" && inb && inb.key === b.key) {
      [b.rows, b.checks, b.local] = [inb.rows, inb.checks, TWO.back > 0];
      b.says = (kind, seen) => {
        this.presses.push({ p: [++this.n, kind === "dive" ? 1 : 0, seen], left: TWO.says });
        this.send();
        return this.n;
      };
    }
    return (this.ball = b);
  }
  /** Asked in every picture: the next ball now, whatever this one shows. */
  wants(s: unknown): boolean {
    const cur = this.ball, inb = this.inbox, t = this.now();
    if (!cur || s !== cur || this.over) return false;
    if (cur.part === "idle") return this.half === this.seat ? this.met : !!inb;
    if (cur.part !== "copy") return false;
    // The other phone has gone on (or it is this phone's turn to run one) and this ball has been played out here, or is stuck.
    const on = this.half === this.seat ? this.swapAt !== null && t >= this.swapAt + TWO.swap && this.met : !!inb && inb.key !== cur.key;
    if (!on) return false;
    const stuck = t - (this.half === this.seat ? this.swapAt! + TWO.swap : inb!.at) > TWO.waits;
    if (cur.done < cur.rows.length && !stuck) return false;
    if (!cur.end || !cur.ready) cur.leave();
    return true;
  }
  /** Told in every picture from a ball's end on. Only the phone that runs the ball counts it. */
  ended(s: BallSeen) {
    const cur = this.ball;
    if (!cur || cur.part !== "host" || (s as unknown) !== cur || this.told === s.end) return;
    const facts = factsOf(s);
    if (!facts) return;
    this.told = s.end;
    const h = cur.spec.half;
    if (this.goes[h].balls.length !== cur.spec.k) return;
    this.goes[h] = goAfter(this.goes[h], facts);
    this.gv++;
    if (h === 0 && goOver(this.goes[0])) this.swapAt = this.now();
    this.send();
  }
  /** Call it often (the screen does, every picture): a message every TWO.every. */
  tick() {
    if (this.now() - this.last >= TWO.every) this.send();
  }
  send() {
    const cur = this.ball, w: Word = { seat: this.seat, g: [...this.goes[this.seat].balls], gv: this.gv };
    this.last = this.now();
    if (cur?.part === "host") {
      // (From the first step the other phone lacks, a message's worth at a time: a window of only the newest ones left a hole
      // after a break of a second and a half, and its picture stood still until the next one.)
      const a = Math.min(cur.rows.length, this.farHave);
      Object.assign(w, { s: cur.spec, a, r: cur.rows.slice(a, a + TWO.rows), pp: cur.cp, wn: ++this.wn });
      if (cur.check) w.c = cur.check;
    } else if (cur?.part === "copy") {
      Object.assign(w, { key: cur.key, st: cur.stick, have: cur.rows.length, p: this.presses.map((x) => x.p) });
      this.presses = this.presses.filter((x) => --x.left > 0);
    }
    this.wire.send(this.channel, w);
  }
  hear(m: unknown) {
    const w = m as Word, cur = this.ball, other = this.seat ? 0 : 1;
    if (!w || typeof w !== "object" || w.seat !== other || !Array.isArray(w.g)) return;
    this.heard = this.now();
    // Its balls as the receiver: only ever more of them.
    if (typeof w.gv === "number" && w.gv > this.farGv && w.g.length <= 4) {
      this.farGv = w.gv;
      this.goes[other] = { balls: w.g };
      if (other === 0) this.swapAt = !goOver(this.goes[0]) ? null : (this.swapAt ?? this.now());
    }
    if (w.s && Array.isArray(w.r) && typeof w.a === "number" && w.s.half === other) {
      const key = keyOf(w.s);
      if (!this.inbox || this.inbox.key !== key) {
        // (An old ball's late message is not a new ball.)
        if (this.inbox && (w.s.half < this.inbox.spec.half || (w.s.half === this.inbox.spec.half && w.s.k <= this.inbox.spec.k))) return;
        this.inbox = { spec: w.s, key, rows: [], checks: new Map(), at: this.now() };
        if (w.s.half === 0) this.seeds[w.s.k] = w.s.seed;
      }
      const inb = this.inbox;
      for (let i = Math.max(0, inb.rows.length - w.a); i < w.r.length; i++) if (w.a + i === inb.rows.length) inb.rows.push(w.r[i]!);
      // (The newest message only: an older one's presses and comparison are of a ball that isn't played like that any more.)
      if (typeof w.wn === "number" && w.wn > this.farWn && cur?.part === "copy" && cur.key === key) {
        this.farWn = w.wn;
        if (Array.isArray(w.pp)) cur.confirm(w.pp);
        if (w.c && w.c[0]! > cur.done && cur.cp.map((x) => x.join()).join("|") === (w.pp ?? []).map((x) => x.join()).join("|")) inb.checks.set(w.c[0]!, w.c.slice(1));
      }
    }
    if (cur?.part === "host" && w.key === cur.key) {
      if (w.st) cur.far = [q(Math.max(-1, Math.min(1, w.st[0]))), q(Math.max(-1, Math.min(1, w.st[1])))];
      if (typeof w.have === "number") this.farHave = Math.max(this.farHave, w.have);
      for (const [id, kind, seen] of w.p ?? []) if (!this.done.has(id)) this.done.add(id), cur.farPress(id, kind ? 1 : 0, seen);
    }
  }
}
