/**
 * Park online: football's TWO ON TWO with a friend on two phones, the first version: the two friends are the two receivers of one
 * side, the computer's quarterback throws to whichever of them he sees open, the computer's two corners cover. One drive, as alone
 * (lib/park/football/two/drive.ts), and it is their drive together.
 *
 * WHO RUNS THE DOWN: the phone of the one who made the game (seat 0), every down. It tells the other phone, step by step, what both
 * thumbs did, and that phone plays exactly those steps back from the same line-up and the same luck (as ONE ON ONE for two does,
 * one-two.ts: the same messages, the same numbers `TWO`). The friend's press counts on the step his own screen showed. So the
 * friend's phone decides nothing; what the line costs, it costs the friend. Nothing here is stored and nothing goes anywhere but
 * from phone to phone over the line it is given (types.ts `Wire`).
 */
import { freshSeed, makeRng } from "@/lib/games/rng";
import type { Lineup } from "@/lib/rebuild/depth";
import { LATE, press as airPress, type LeapKind, type Man } from "@/lib/rebuild/play/air";
import type { AirEnd, AirPractice } from "@/lib/rebuild/play/air-practice";
import type { Play } from "@/lib/rebuild/play/design";
import type { Feel } from "@/lib/rebuild/play/feel";
import { TwoOnTwo, WAYS } from "@/lib/rebuild/play/two-on-two";
import { DRIVE, driveAfter, levelOf, newDrive, type DownSeen, type Drive } from "@/lib/park/football/two/drive";
import { TWO as NET, type Jump, type Row } from "./one-two";
import { DarkWait } from "./dark";
import type { Wire } from "./types";

/** One down: its number in the game (-1: the line-up they wait in), where the drive stands as it is snapped, and the number its luck is drawn from. */
export interface MateSpec {
  k: number;
  n: number;
  down: number;
  toGo: number;
  tds: number;
  seed: number;
}
/** What a phone says, both ways, complete every time. */
export interface MateWord {
  seat: 0 | 1;
  /** The drive, and how often it has changed: a late message never brings an old one back. Only seat 0's counts. */
  d: Drive;
  dv: number;
  /** From the phone that runs the down: which down, the steps from `a` on, where the friend's presses count, the newest comparison, the message's number. */
  s?: MateSpec;
  a?: number;
  r?: Row[];
  c?: number[];
  pp?: Jump[];
  wn?: number;
  /** From the friend's phone: for which down, his stick, how many steps he has, his presses (number, what, the step he pressed on), and the drive he asks another one after. */
  key?: number;
  st?: [number, number];
  have?: number;
  p?: [number, number, number][];
  ag?: number;
  /** From either: this phone's person has left the game for good. */
  bye?: true;
  /** The maker was gone and joins the friend's game: the two change places. */
  j?: true;
  /** With `bye`: not gone home, only done waiting. That phone plays on with the computer. (An older one reads the goodbye.) */
  on?: true;
  /** With `on`, from the maker: its drive is over, and this is how. (An older phone reads the goodbye.) */
  end?: true;
  /** From either: this phone's field is still loading. Nothing is played that he can't see. (An older phone never says it.) */
  dk?: true;
}
/** How long the other phone is not heard before it is taken to be gone for good (ms), and how often a goodbye is said. */
export const MATES = { gone: 20_000, byes: 3, never: 60_000 };
const q = (v: number) => Math.round(v * 100) / 100;
const NO_END: AirEnd = { kind: "missed", bobbled: false, timed: null, perfect: false, off: 0, over: false };
const driveOf = (s: MateSpec): Drive => ({ down: s.down, toGo: s.toGo, over: null, tds: s.tds, n: s.n });

/**
 * One down on one phone. `host`: this phone runs it. `copy`: this phone plays the other one's steps back. `idle`: nobody has
 * snapped anything yet, the men stand at the line. `second`: this phone's person is the second receiver (the engine's "mate").
 */
export class MateDown extends TwoOnTwo {
  /** Two phones: no beat after a play (air-practice.ts). */
  protected override get shows() {
    return false;
  }
  /** Host: every step it played. Copy: the steps it has been told, from the first. */
  rows: Row[] = [];
  /** Copy: how many of them it has played. */
  done = 0;
  /** The friend's presses, the same list on both phones: each is done before the step it names. */
  cp: Jump[] = [];
  /** The friend's stick, on the field. */
  far: [number, number] = [0, 0];
  /** This phone's thumb, on the picture. */
  pad: [number, number] = [0, 0];
  /** Copy: the comparisons it has been told, by step; how many were off, and by how much at most (yards). */
  checks = new Map<number, number[]>();
  wrong = 0;
  off = 0;
  /** Host: the newest comparison. */
  check: number[] | null = null;
  /** Host: how old each of the friend's presses was (steps), and how many were older than going back and the rules together make good. */
  ages: number[] = [];
  old = 0;
  /** How often this phone played the down again from its first step, and how often that changed an end its screen had shown. */
  replays = 0;
  undone = 0;
  /** Host: true while the other phone is not heard: the game stands. */
  halts: () => boolean = () => false;
  /** Host: an end that had been shown is not the end any more. */
  undo: () => void = () => undefined;
  /** Copy: this phone's own press, to be said; it answers with the press's number. */
  says: (kind: LeapKind, seen: number) => number = () => 0;
  /** Copy: his press is done here at once, on the step he made it, before the other phone has said where it counts. */
  local = false;
  /** The friend is gone for good: the computer plays the second receiver, as it does for one phone alone. */
  alone = false;
  /** Copy: the other phone has gone on, this down is over here whatever it shows; and it was left before its end had been shown here. */
  left = false;
  unseen = false;
  /** The two receivers, whoever the picture is for: the first one's (the phone that runs it) and the friend's. */
  readonly you: Man;
  readonly pal: Man;
  private readonly w0: { you: [number, number][]; mate: [number, number][] };
  private pend: number[] = [];
  private going = false;
  private fixed = false;
  readonly key: number;

  private static lineUp(o: { off: Lineup; def: Lineup; play: Play }, s: MateSpec): ConstructorParameters<typeof TwoOnTwo> {
    // (As lib/park/football/two/drive.ts `twoOnTwo` lines one up; it makes a plain TwoOnTwo, and this has to be one of these.)
    const d = driveOf(s), los = DRIVE.goal - d.toGo, k = d.n * 4 + d.down - 1;
    return [{ ...o, los, rng: makeRng(s.seed) }, (k * 5 + d.n) % WAYS.length, k % 2 ? 1 : -1, levelOf(d), DRIVE.goal + DRIVE.deep - los];
  }
  constructor(private o0: { off: Lineup; def: Lineup; play: Play }, readonly spec: MateSpec, readonly part: "host" | "copy" | "idle", readonly second = part === "copy", alone = false) {
    super(...MateDown.lineUp(o0, spec));
    this.alone = alone;
    this.key = spec.k;
    this.feel = NET.feel;
    this.fixed = true;
    this.breath = spec.k <= 0 ? DRIVE.first : DRIVE.breath;
    this.you = this.me;
    this.pal = this.mate;
    this.w0 = { you: this.ways.you, mate: this.ways.mate };
    this.steers();
    this.looks(true);
  }
  /** The second receiver is a person's: nobody steers him but his friend's stick, wherever the ball goes. */
  private steers() {
    // (Alone: the rules' own second receiver again.)
    if (this.alone) return void ["mateWay", "mateGets", "mateRuns", "helps"].forEach((k) => delete (this as unknown as Record<string, unknown>)[k]);
    const put = (m: Man) => void (m.stick = [this.far[0], this.far[1]]);
    Object.assign(this as unknown as Record<string, unknown>, { mateWay: () => put(this.pal), mateGets: () => put(this.pal), mateRuns: () => put(this.pal), helps: (m: Man) => m === this.pal && put(m) });
  }
  /**
   * The rules always play it with the first receiver as the thumb's man: that is what both phones must work out alike. Only for
   * the picture (whom the camera is behind, whose way is drawn, whose ring is lit) the friend's phone says his man is the one.
   */
  private looks(shown: boolean) {
    const s = this as unknown as { me: Man; mate: Man; ways: { you: [number, number][]; mate: [number, number][] } }, his = shown && this.second;
    [s.me, s.mate] = his ? [this.pal, this.you] : [this.you, this.pal];
    [s.ways.you, s.ways.mate] = his ? [this.w0.mate, this.w0.you] : [this.w0.you, this.w0.mate];
  }
  /** One feel for both phones: the button on the screen changes nothing here. */
  override get feel(): Feel {
    return super.feel;
  }
  override set feel(f: Feel) {
    if (!this.fixed) super.feel = f;
  }
  override takes(was: AirPractice) {
    if (was instanceof MateDown) this.pad = was.pad;
  }
  override thumb(right: number, up: number) {
    this.pad = [q(right), q(up)];
  }
  /** The friend's thumb as his stick on the field. */
  get stick(): [number, number] {
    const h = this.heading, [x, y] = this.pad;
    return [q(x * Math.cos(h) + y * Math.sin(h)), q(y * Math.cos(h) - x * Math.sin(h))];
  }
  override snap() {
    if (this.part !== "idle") super.snap();
  }
  override get ready() {
    return this.left || (this.part !== "idle" && super.ready);
  }
  /** The friend has left for good in the middle of this down: from this step on the computer plays his man. */
  goesAlone() {
    this.alone = true;
    this.far = [0, 0];
    this.halts = () => false;
    this.steers();
  }
  /** The other phone has gone on to another down. */
  leave() {
    this.left = true;
    if (!this.end) this.unseen = true;
    this.end ??= NO_END;
  }
  private does(who: number, kind: number, ago: number) {
    return this.phase === "live" && airPress(this.free, who ? this.pal : this.you, kind ? "dive" : "jump", ago);
  }
  /** This phone's own button. */
  override press(kind: LeapKind): boolean {
    if (this.phase !== "live") return false;
    const k = kind === "dive" ? 1 : 0;
    if (this.part === "copy") {
      const id = this.says(kind, this.done);
      // His own jump begins on his own screen with the next step. What was compared before doesn't know of it.
      if (this.local) (this.cp = [...this.cp, [id, this.done, k, 0]]), this.checks.clear();
      return true;
    }
    if (this.part !== "host") return false;
    this.pend.push(0, k, 0);
    this.looks(false);
    const did = this.does(0, k, 0);
    this.looks(true);
    return did;
  }
  /**
   * Host: the friend's button, pressed on the picture of step `seen`. It counts on that step: the down is played again from there
   * (TWO.back steps at most), and what is older still the rules make good as far as they do.
   */
  farPress(id: number, kind: number, seen: number) {
    if (this.part !== "host" || this.phase !== "live") return;
    const at = this.rows.length, age = Math.max(0, at - seen), back = Math.min(age, NET.back), ago = Math.min(LATE, age - back);
    this.ages.push(age);
    if (age - back > LATE) this.old++;
    this.cp = [...this.cp, [id, at - back, kind, ago]];
    this.check = null;
    this.replay(at);
  }
  /** Copy: where the friend's presses count, as the phone that runs the down says. This phone's own that it hasn't said yet stay as they were made, for a while. */
  confirm(pp: Jump[]) {
    const next = [...pp, ...this.cp.filter((l) => !pp.some((x) => x[0] === l[0]) && this.local && this.done - l[1] < 90)];
    const [a, b] = [next.map((x) => x.join()), this.cp.map((x) => x.join())];
    if (a.join("|") === b.join("|")) return;
    const first = Math.min(...[...next.filter((x) => !b.includes(x.join())), ...this.cp.filter((x) => !a.includes(x.join()))].map((x) => x[1]));
    this.cp = next;
    this.checks.clear();
    // (A press that counts somewhere else than this phone showed it: the down as it really went, from its first step.)
    if (first < this.done) this.replay(this.done);
  }
  /** The down once more from its first step, as the steps and the presses say now; this world is that one from here on. */
  private replay(steps: number) {
    const b = new MateDown(this.o0, this.spec, "copy", false), was = this.end;
    const mine = { alone: this.alone, part: this.part, second: this.second, local: this.local, rows: this.rows, cp: this.cp, halts: this.halts, says: this.says, undo: this.undo, pad: this.pad, pend: this.pend, ages: this.ages, old: this.old, replays: this.replays + 1, undone: this.undone, checks: this.checks, wrong: this.wrong, off: this.off, left: this.left, unseen: this.unseen, going: this.going };
    const far = this.far;
    [b.rows, b.cp] = [this.rows, this.cp];
    b.snap();
    while (b.done < steps) b.playsRow(1 / 60);
    b.looks(false);
    Object.assign(this, b, mine, { check: null });
    if (this.part === "host") this.far = far;
    this.steers();
    // (The first one's own presses since the last step were done in the old world.)
    for (let i = 0; i + 2 < this.pend.length; i += 3) this.does(this.pend[i]!, this.pend[i + 1]!, this.pend[i + 2]!);
    this.looks(true);
    if (was && this.end?.kind !== was.kind) this.undone++, this.undo();
  }
  private sum(): number[] {
    const w = this.free, b = w.ball, [r, m, c, d] = [this.you, this.pal, this.cb1, this.cb2];
    return [r.x, r.y, r.vx, r.vy, m.x, m.y, m.vx, m.vy, c.x, c.y, d.x, d.y, b?.x ?? 0, b?.y ?? 0, b?.z ?? 0, w.held ? 1 : 0];
  }
  override step(dt = 1 / 60) {
    if (this.phase === "pre" || this.part === "idle") return;
    if (this.part === "host") {
      if (this.halts()) return;
      this.looks(false);
      super.thumb(this.pad[0], this.pad[1]);
      this.rows.push([this.pad[0], this.pad[1], this.far[0], this.far[1], ...this.pend]);
      this.pend = [];
      for (const p of this.cp) if (p[1] === this.rows.length - 1) this.does(1, p[2], p[3]);
      super.step(dt);
      this.looks(true);
      if (this.rows.length % NET.check === 0) this.check = [this.rows.length, ...this.sum()];
      return;
    }
    const have = this.rows.length - this.done;
    if (have <= 0 || (!this.going && have < NET.hold)) return void (have <= 0 && (this.going = false));
    this.going = true;
    this.playsRow(dt);
    if (this.rows.length - this.done > NET.most) this.playsRow(dt);
    // (Far behind, after a break: faster still, so it is back with the other phone in a second or two.)
    for (let i = 0; i < 6 && this.rows.length - this.done > NET.rows; i++) this.playsRow(dt);
  }
  /** The next step, exactly as it was played: the first one's presses, then the friend's, then the thumbs. */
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
        const [r, m, c, d] = [this.you, this.pal, this.cb1, this.cb2];
        [r.x, r.y, r.vx, r.vy, m.x, m.y, m.vx, m.vy, c.x, c.y, d.x, d.y] = told as [number, number, number, number, number, number, number, number, number, number, number, number];
      }
    }
    this.looks(true);
  }
}

/** What the screen shows of the game. */
export interface MatesView {
  drive: Drive;
  /** The friend is not heard. */
  waiting: boolean;
  /** This phone runs the downs. */
  runs: boolean;
  /** The friend has left for good: this phone plays on with the computer as the second receiver. */
  alone: boolean;
  /** Not one word from the friend's phone for a long while: this person may go on without them. */
  never: boolean;
  /** The friend stopped waiting before this phone was heard, and plays on with the computer. */
  passed: boolean;
}

/** The whole game on one phone: the drive, who runs which down, what is said to the other phone and what is made of its words. */
export class MateDrive {
  drive: Drive = newDrive();
  ball: MateDown | null = null;
  /** The down the other phone runs, as far as it has been told. */
  private inbox: { spec: MateSpec; rows: Row[]; checks: Map<number, number[]>; at: number } | null = null;
  private heard = -1e9;
  private farHave = 0;
  private did = new Set<number>();
  /** The down the drive was last counted after, and the drive as it stood before it. */
  private told: number | null = null;
  private before: Drive | null = null;
  private dv = 0;
  private farDv = -1;
  private wn = 0;
  private farWn = 0;
  private asked: number | null = null;
  private presses: { p: [number, number, number]; left: number }[] = [];
  private n = 0;
  private k = 0;
  private last = -1e9;
  private more: number | null = null;
  /** The friend has left for good (he said so, or was not heard for MATES.gone): this phone runs every down itself from here on. */
  alone = false;
  private since: number | null = null;
  /** Since when this phone has been waiting for a first word. */
  private asking: number | null = null;
  /** This phone's person stopped waiting; and the other one's did. */
  private carried = false;
  private passed = false;
  private toldAt = -1e9;
  private endSaid = -1e9;
  /** This phone's person stops waiting for a friend who never came: the computer is the second receiver. */
  carryOn() {
    if (this.alone) return;
    this.carried = true;
    this.tellOn();
    this.left();
  }
  private tellOn() {
    this.toldAt = this.now();
    for (let i = 0; i < MATES.byes; i++) this.wire.send(this.channel, { seat: this.seat, d: this.drive, dv: this.dv, bye: true, on: true } satisfies MateWord);
  }
  /** This phone's person leaves the game: said a few times, the line may lose one. After it this phone says nothing more. */
  bye() {
    if (this.alone) return;
    for (let i = 0; i < MATES.byes; i++) this.wire.send(this.channel, { seat: this.seat, d: this.drive, dv: this.dv, bye: true } satisfies MateWord);
    this.alone = true;
  }
  private left() {
    if (this.alone) return;
    this.alone = true;
    const cur = this.ball;
    // (The down it ran goes on with the computer's man. A down it only played back is played again from its snap, by this phone.)
    if (cur?.part === "host") cur.goesAlone();
    else if (cur?.part === "copy") cur.leave();
  }
  // THE MAKER'S GAME COUNTS WHILE THE MAKER IS THERE; a maker who was really gone (put away or frozen as long as it takes to
  // be taken for gone) joins the friend's. The two change places: the friend's phone runs the downs from the next one, the
  // maker's man is the second receiver. A line that was merely lost changes nothing.
  private ticked: number | null = null;
  private awayAt: number | null = null;
  private wasGone = false;
  /** This phone's maker has joined the friend's and waits to be answered. */
  private joining = false;
  /** The screen is to take a new ball, whatever this one shows. */
  private anew = false;
  /** The down that ran with the computer's man when the maker joined: not shown to him. */
  private unshared: MateDown | null = null;
  private looks() {
    const t = this.now();
    if (this.ticked !== null && t - this.ticked >= MATES.gone) this.wasGone = true;
    this.ticked = t;
    if (this.away) this.awayAt ??= t;
    else if (this.awayAt !== null) (this.wasGone ||= t - this.awayAt >= MATES.gone), (this.awayAt = null);
  }
  private changePlaces(seat: 0 | 1) {
    this.seat = seat;
    [this.alone, this.carried, this.passed, this.since, this.asked, this.more, this.inbox, this.told, this.before] = [false, false, false, null, null, null, null, null, null];
    [this.farDv, this.farWn, this.farHave, this.presses] = [-1, 0, 0, []];
    this.did.clear();
    this.heard = this.now();
  }
  /** This phone is put away: it says nothing and hears nothing until it is back (the other one shows that it waits). */
  away = false;
  /** This phone's field is still loading (the screen says so); and the other one's, a minute in all at the most (dark.ts). */
  dark = false;
  private readonly far = new DarkWait(NET.quiet);

  constructor(public seat: 0 | 1, private wire: Pick<Wire, "send">, private channel: string, private o: { off: Lineup; def: Lineup; play: Play }, private now: () => number = () => performance.now(), private seed: () => number = freshSeed) {}

  /** The other phone is heard. */
  get met() {
    return this.now() - this.heard < NET.quiet;
  }
  /** And he can see the field: the game stands until then. */
  get there() {
    return this.met && !this.far.waits(this.now());
  }
  view(): MatesView {
    return { drive: this.drive, waiting: !this.alone && (this.passed || !this.there), runs: this.alone || this.seat === 0, alone: this.alone, never: !this.alone && (this.passed || (this.heard < 0 && this.asking !== null && this.now() - this.asking >= MATES.never)), passed: !this.alone && this.passed };
  }
  private build(spec: MateSpec, o: { off: Lineup; def: Lineup; play: Play }): MateDown {
    const role = spec.k < 0 ? "idle" : this.alone || this.seat === 0 ? "host" : "copy", inb = this.inbox;
    const b = new MateDown(o, spec, role, !this.alone && this.seat === 1, this.alone);
    if (role === "host") {
      b.halts = () => !this.alone && !this.there;
      b.undo = () => {
        // The end that was counted is not the end any more: the drive is where it was until the new end is told.
        if (this.told !== spec.k || !this.before) return;
        [this.drive, this.told] = [this.before, null];
        this.dv++;
      };
    }
    if (role === "copy" && inb && inb.spec.k === spec.k) {
      [b.rows, b.checks, b.local] = [inb.rows, inb.checks, NET.back > 0];
      b.says = (kind, seen) => {
        this.presses.push({ p: [++this.n, kind === "dive" ? 1 : 0, seen], left: NET.says });
        this.send();
        return this.n;
      };
    }
    return (this.ball = b);
  }
  /** The practice's screen asks for the next down (null: none yet). The first answer is the line-up they wait in. */
  makes(o: { off: Lineup; def: Lineup; play: Play } = this.o): MateDown | null {
    if (this.anew) (this.ball = null), (this.anew = false);
    const cur = this.ball, t = this.now(), d = this.drive;
    if (!cur) return this.build({ k: -1, n: 0, down: 1, toGo: DRIVE.toGo, tds: 0, seed: 1 }, o);
    if (this.alone) {
      // Alone it runs every down itself: the next one once this one is counted; one it only played back, again from its snap.
      if (d.over || (cur.part === "host" && (!cur.end || this.told !== cur.key))) return null;
      this.k = Math.max(this.k, cur.key) + 1;
      return this.build({ k: this.k, n: d.n, down: d.down, toGo: d.toGo, tds: d.tds, seed: this.seed() }, o);
    }
    if (this.seat === 0) {
      // It runs the down. Not before the other phone is there, the last one is counted and the friend has seen it out.
      if (d.over || !this.there) return null;
      if (cur.part === "host" && (!cur.end || this.told !== cur.key || (this.farHave < cur.rows.length - NET.near && t - (this.asked ??= t) < NET.waits))) return null;
      this.asked = null;
      // (The last steps of the down before, once more: after this the messages are the new down's.)
      if (cur.part === "host") this.send();
      this.farHave = 0;
      return this.build({ k: ++this.k, n: d.n, down: d.down, toGo: d.toGo, tds: d.tds, seed: this.seed() }, o);
    }
    const inb = this.inbox;
    if (!inb || inb.spec.k === cur.key) return null;
    if (cur.part === "copy" && cur.done < cur.rows.length && t - inb.at < NET.waits) return null;
    return this.build(inb.spec, o);
  }
  /** Asked in every picture: the next down now, whatever this one shows. */
  wants(s: unknown): boolean {
    const cur = this.ball, inb = this.inbox, t = this.now();
    if (this.anew) return true;
    if (!cur || s !== cur) return false;
    if (this.alone) return cur.part !== "host" && !this.drive.over;
    if (cur.part === "idle") return this.seat === 0 ? this.there && !this.drive.over : !!inb;
    if (cur.part !== "copy" || !inb || inb.spec.k === cur.key) return false;
    // The other phone has gone on, and this down has been played out here, or is stuck.
    if (cur.done < cur.rows.length && t - inb.at <= NET.waits) return false;
    if (!cur.end || !cur.ready) cur.leave();
    return true;
  }
  /** Told in every picture from a down's end on. Only the phone that runs the down counts it. */
  ended(s: unknown) {
    const cur = this.ball;
    if (!cur || cur.part !== "host" || s !== cur || this.told === cur.key) return;
    const d = driveAfter(this.drive, cur as unknown as DownSeen);
    if (!d) return;
    [this.before, this.drive, this.told] = [this.drive, d, cur.key];
    this.dv++;
    this.send();
  }
  /** Another drive, from either phone, once this one is over. */
  again() {
    if (!this.drive.over) return;
    if (this.seat === 1 && !this.alone) return void ((this.more = this.drive.n), this.send());
    this.drive = newDrive(this.drive);
    this.dv++;
    this.send();
  }
  /** Call it often (the screen does): a message every TWO.every. */
  tick() {
    // (Heard once and then not for a long while: they are gone. Who never came is waited for until this person says.)
    const t = this.now();
    this.looks();
    if (this.away || this.heard >= 0) this.asking = null;
    else this.asking ??= t;
    if (this.met || this.heard < 0 || this.away || this.passed) this.since = null;
    else if (t - (this.since ??= t) >= MATES.gone - NET.quiet) {
      // (They may only have locked the phone: told when they turn up, or each would finish a drive of their own without a word.)
      this.carried = true;
      this.left();
    }
    // The two went on alone, each with a drive of its own. The maker's counts: once it is over it is said now and then,
    // for the friend's phone to take when the line is back. (A maker who was really gone joins the friend's instead.)
    if (this.seat === 0 && this.alone && this.carried && !this.wasGone && !this.away && this.drive.over && t - this.endSaid >= 1000) {
      this.endSaid = t;
      this.wire.send(this.channel, { seat: 0, d: this.drive, dv: this.dv, bye: true, on: true, end: true } satisfies MateWord);
    }
    if (t - this.last >= NET.every) this.send();
  }
  send() {
    if (this.away || this.alone) return;
    const cur = this.ball, w: MateWord = { seat: this.seat, d: this.drive, dv: this.dv };
    this.last = this.now();
    // (Said as the maker still, until the friend's phone has answered in its new place.)
    if (this.joining) return void this.wire.send(this.channel, { seat: 0, d: this.drive, dv: this.dv, j: true } satisfies MateWord);
    if (cur?.part === "host" && cur !== this.unshared) {
      // (From the first step the other phone lacks, a message's worth at a time: a window of only the newest ones left a hole
      // after a break of a second and a half, and its picture stood still until the next one.)
      const a = Math.min(cur.rows.length, this.farHave);
      Object.assign(w, { s: cur.spec, a, r: cur.rows.slice(a, a + NET.rows), pp: cur.cp, wn: ++this.wn });
      if (cur.check) w.c = cur.check;
    } else if (cur?.part === "copy") {
      Object.assign(w, { key: cur.key, st: cur.stick, have: cur.rows.length, p: this.presses.map((x) => x.p) });
      this.presses = this.presses.filter((x) => --x.left > 0);
    }
    if (this.dark) w.dk = true;
    if (this.seat === 1 && this.more !== null && this.more === this.drive.n && this.drive.over) w.ag = this.more;
    this.wire.send(this.channel, w);
  }
  hear(m: unknown) {
    const w = m as MateWord, cur = this.ball, other = this.seat ? 0 : 1;
    if (this.away || !w || typeof w !== "object" || typeof w.dv !== "number") return;
    this.looks();
    // The friend's phone, which went on alone, is told that the maker is back and joins it.
    if (w.j === true) {
      if (this.seat !== 1 || w.seat !== 0 || !this.alone || !this.carried) return;
      this.changePlaces(0);
      this.unshared = cur;
      this.farHave = 1e9;
      return this.send();
    }
    if (w.seat !== other) return;
    // The maker was really gone and the friend has gone on: his is the game now.
    if (this.seat === 0 && this.wasGone && w.bye === true && w.on && w.d && typeof w.d === "object") {
      this.changePlaces(1);
      [this.drive, this.farDv, this.wasGone, this.joining, this.anew] = [w.d, w.dv, false, true, true];
      return this.send();
    }
    this.joining = false;
    if (w.end === true && this.alone) {
      // (The same drive only: one this person has started since is their own.)
      if (this.seat === 1 && this.carried && w.d && w.d.over && w.d.n === this.drive.n && JSON.stringify(w.d) !== JSON.stringify(this.drive)) [this.drive, this.dv] = [w.d, this.dv + 1];
      return;
    }
    if (this.alone) {
      // Somebody who turns up after this phone stopped waiting is told at once.
      if (this.carried && !w.bye && this.now() - this.toldAt >= 500) this.tellOn();
      return;
    }
    if (w.bye === true) return void (w.on ? (this.passed = true) : this.left());
    this.heard = this.now();
    this.far.heard(this.now(), w.dk === true);
    if (this.seat === 1) {
      // The drive is the other phone's to count: only ever a newer one.
      if (w.dv > this.farDv && w.d && typeof w.d === "object") (this.farDv = w.dv), (this.drive = w.d);
      if (w.s && Array.isArray(w.r) && typeof w.a === "number" && typeof w.s.k === "number") {
        if (!this.inbox || this.inbox.spec.k !== w.s.k) {
          // (An old down's late message is not a new down.)
          if (this.inbox && w.s.k <= this.inbox.spec.k) return;
          this.inbox = { spec: w.s, rows: [], checks: new Map(), at: this.now() };
        }
        const inb = this.inbox;
        for (let i = Math.max(0, inb.rows.length - w.a); i < w.r.length; i++) if (w.a + i === inb.rows.length) inb.rows.push(w.r[i]!);
        // (The newest message only: an older one's presses and comparison are of a down that isn't played like that any more.)
        if (typeof w.wn === "number" && w.wn > this.farWn && cur?.part === "copy" && cur.key === w.s.k) {
          this.farWn = w.wn;
          if (Array.isArray(w.pp)) cur.confirm(w.pp);
          if (w.c && w.c[0]! > cur.done && cur.cp.map((x) => x.join()).join("|") === (w.pp ?? []).map((x) => x.join()).join("|")) inb.checks.set(w.c[0]!, w.c.slice(1));
        }
      }
      return;
    }
    if (typeof w.ag === "number" && w.ag === this.drive.n) this.again();
    if (cur?.part === "host" && w.key === cur.key) {
      if (w.st) cur.far = [q(Math.max(-1, Math.min(1, w.st[0]))), q(Math.max(-1, Math.min(1, w.st[1])))];
      if (typeof w.have === "number") this.farHave = Math.max(this.farHave, w.have);
      for (const [id, kind, seen] of w.p ?? []) if (!this.did.has(id)) this.did.add(id), cur.farPress(id, kind ? 1 : 0, seen);
    }
  }
}
