/**
 * Park online: football Park as the link sees it. One person a side, each on his own phone: the link's seat 0 is the
 * door's seat 0, the link's seat 3 (the first of the other team) is the door's seat 1.
 *
 * The game is the football door without a screen (lib/park/football/lot/door.ts), and BOTH phones run one: the door
 * is the same game from the same calls, so the phone that runs the game writes down every call it makes with its count
 * of steps (a press, a stick moved, a seat coming or going), and the phone that draws makes the same calls at the same
 * count on its own door, a moment behind and never further than it has been told about. The football screen then draws
 * a real game on both phones. Each time the game comes to a choice between plays the running phone sends the game as
 * it stands there; the drawing phone compares, and loads the sent one if its own differs in any letter.
 *
 * A save for the link is the door's own, the game at the top of a down: a phone that takes over plays that down again
 * with every point kept.
 *
 * Buttons travel as three numbers (types.ts, Press), so:
 *  - the choices between plays are codes of their own (FOOT.call, FOOT.snap, FOOT.tryFor);
 *  - a button during a play is its place in FOOT_BUTTONS;
 *  - a man travels as his place in the cast, a word ("bullet") as its place in FOOT_WORDS;
 *  - a button that needs more than two things (a throw) sends them first, as one or two small presses (FOOT.more,
 *    FOOT.last). `footPress` builds the list; send them in that order.
 */
import type { LinkCopy, LinkGame, LinkKit, Press } from "./types";

/** One man in the game: his place in this list is how pictures and presses name him. */
export interface FootCast {
  id: string;
  n: string;
  j: string;
  side: 0 | 1;
}
/** What this file reads of the door's picture. Everything else in it goes to the other phone untouched. */
export interface FootPic {
  stage: string;
  left: number;
  score: [number, number];
  won: 0 | 1 | null;
  men: readonly (readonly number[])[];
  ball: readonly number[] | null;
}
/** The football game's front door, as much of it as the link uses. `LotDoor` is one. */
export interface FootDoor<P extends FootPic = FootPic> {
  seat(k: number, on: boolean): void;
  call(k: number, play: never, mine: boolean): boolean;
  snap(k: number): boolean;
  tryFor(k: number, n: 1 | 2): boolean;
  stick(k: number, x: number, y: number): void;
  press(k: number, what: string, ...args: (number | string | undefined)[]): boolean;
  step(): void;
  cast(): readonly FootCast[];
  picture(): P;
  save(): unknown;
  over(): 0 | 1 | null;
}

export const FOOT = {
  call: 1,
  snap: 2,
  tryFor: 3,
  /** The third and fourth things a button needs, sent just before it. */
  more: 4,
  /** The fifth. */
  last: 5,
  /** A far phone that has no word yet of who plays asks for it (not a thumb: the game never sees it). */
  ask: 6,
  /** How many pictures in a row say who plays: at the start and when a phone arrives, and after an ask. */
  men: 8,
  asked: 3,
  /** A button during a play: this plus its place in FOOT_BUTTONS. */
  button: 10,
  /** What was sent ahead of a button is forgotten after this many steps. */
  keep: 45,
  /** The game as the down began rides along for this many steps into a play, and always between plays. */
  topFor: 45,
  /** A phone that has only just arrived can start from a picture whose list of thumbs since the down began is this short. */
  since: 40,
  /** A stick is told in sixteenths, and only when it has moved. */
  stick: 16,
  /** A phone that draws catches up this many extra steps a frame when it is behind. */
  hurry: 3,
} as const;
/** The plays, in the door's order. Only ever added to at the end. */
export const FOOT_PLAYS = ["cross", "deep", "flood", "pitch"] as const;
/** Every button of a play, by the engine's name for it. Only ever added to at the end: its place is what travels. */
export const FOOT_BUTTONS = [
  "throwTo",
  "throwAt",
  "throwAway",
  "look",
  "dodge",
  "steerRun",
  "juke",
  "spin",
  "truck",
  "hurdle",
  "plunge",
  "igniteO",
  "cut",
  "callBall",
  "grab",
  "block",
  "chop",
  "lunge",
  "wrap",
  "strip",
  "swat",
  "playBall",
  "jumpRoute",
  "shed",
  "rushMove",
  "igniteD",
  // The two buttons of the ball in the air (football/lot/door.ts AIR_PRESSES). The door drops them until a game's rules say otherwise.
  "leapUp",
  "leapOut",
] as const;
/** Words a button may carry. Only ever added to at the end. */
export const FOOT_WORDS = ["bullet", "touch", "lob"] as const;
const [MAN, WORD, NONE] = [1000, 2000, 3000];

type Arg = number | string | undefined;
const toNumber = (v: Arg, cast: readonly FootCast[]): number => {
  if (v === undefined) return NONE;
  if (typeof v === "number") return Number.isFinite(v) ? Math.max(-999, Math.min(999, v)) : 0;
  const man = cast.findIndex((c) => c.id === v);
  if (man >= 0) return MAN + man;
  const word = (FOOT_WORDS as readonly string[]).indexOf(v);
  return word >= 0 ? WORD + word : NONE;
};
const fromNumber = (v: number, cast: readonly FootCast[]): Arg =>
  v >= NONE
    ? undefined
    : v >= WORD
      ? FOOT_WORDS[Math.round(v) - WORD]
      : v >= MAN
        ? cast[Math.round(v) - MAN]?.id
        : v;

/** A button of a play, as the presses to send, in order. Empty if the engine has no such button. */
export function footPress(what: string, args: readonly Arg[], cast: readonly FootCast[]): Press[] {
  const at = (FOOT_BUTTONS as readonly string[]).indexOf(what);
  if (at < 0) return [];
  const n = args.map((a) => toNumber(a, cast));
  const out: Press[] = [];
  if (n.length > 2) out.push([FOOT.more, n[2] ?? NONE, n[3] ?? NONE]);
  if (n.length > 4) out.push([FOOT.last, n[4] ?? NONE, 0]);
  out.push([FOOT.button + at, n[0] ?? 0, n[1] ?? 0]);
  return out;
}
/** The play and who throws. */
export const footCall = (play: (typeof FOOT_PLAYS)[number], mine: boolean): Press => [
  FOOT.call,
  FOOT_PLAYS.indexOf(play),
  mine ? 1 : 0,
];
export const footSnap = (): Press => [FOOT.snap, 0, 0];
export const footTry = (n: 1 | 2): Press => [FOOT.tryFor, n, 0];

/** The link's seat as the door's: one person a side. */
const doorSeat = (seat: number) => (seat === 0 ? 0 : seat === 3 ? 1 : -1);
/** One call on the door, as it travels: [serial, step, kind, seat, a, b, c]. Kinds: 0 a press, 1 the stick, 2 the seat,
 * 3 the game stands still (a: 1) or goes on (0); its seat is 9, so that a phone from before that kind lets it pass. */
export type FootIn = [
  i: number,
  n: number,
  kind: 0 | 1 | 2 | 3,
  seat: number,
  a: number,
  b: number,
  c: number,
];
/**
 * The game as it stood when it last came to a choice: [step, the door's save, how many calls had been made, who is
 * seated (one bit a seat), where the two sticks are].
 */
export type FootTop = [n: number, save: unknown, i: number, on: number, sticks: number[]];
/** What travels with every picture. Where the men are is not in it: the other phone has that from its own door. */
export interface FootSent {
  n: number;
  /** Calls made so far. */
  i: number;
  stage: string;
  score: [number, number];
  won: 0 | 1 | null;
  t?: FootTop;
  /** Every call since `t`, when there are few: a phone that has only just arrived starts from here. */
  q?: FootIn[];
  /**
   * Who plays (whatever `footKit` was given: the two people's own players), in the first pictures of a game, whenever
   * a seat's phone arrives, and when a phone asks (FOOT.ask). The far phone builds its game from THESE, never from its
   * own idea of them: two phones with different men would be playing two different games.
   */
  m?: unknown;
}
interface FootSave {
  v: 1;
  d: unknown;
  n: number;
  /** Who plays, so that a phone taking the game over carries on with the same men. */
  m?: unknown;
}
type Make<D> = (save: unknown | null, men: unknown) => D;
const isTop = (stage: string) => stage === "call" || stage === "try" || stage === "over";

/** A door and what the thumbs last said, stepped the same way on every phone. */
class FootCore<D extends FootDoor> {
  n: number;
  private sticks: [number, number][] = [
    [0, 0],
    [0, 0],
  ];
  /** The steps go on (the link counts by them), the game doesn't: somebody's field is still loading. */
  still = false;
  private ahead: ([number, number, number, number] | null)[] = [null, null];
  constructor(
    readonly door: D,
    n: number,
  ) {
    this.n = n;
  }
  stickOf(k: number): [number, number] {
    return this.sticks[k]!;
  }
  /** Who is seated and where the sticks are, as a top tells it. */
  set(on: number, sticks: readonly number[]) {
    for (const k of [0, 1]) {
      this.door.seat(k, (on & (1 << k)) !== 0);
      this.sticks[k] = [(sticks[k * 2] ?? 0) / FOOT.stick, (sticks[k * 2 + 1] ?? 0) / FOOT.stick];
    }
  }
  /** One call, exactly as it was written down. */
  take([, , kind, k, a, b, c]: FootIn) {
    if (kind === 3) return void (this.still = a === 1);
    if (k !== 0 && k !== 1) return;
    if (kind === 2) this.door.seat(k, a === 1);
    else if (kind === 1) this.sticks[k] = [a / FOOT.stick, b / FOOT.stick];
    else this.press(k, [a, b, c]);
  }
  private press(k: number, [code, a, b]: Press) {
    if (code === FOOT.call) {
      const play = FOOT_PLAYS[Math.round(a)];
      if (play) this.door.call(k, play as never, b === 1);
    } else if (code === FOOT.snap) this.door.snap(k);
    else if (code === FOOT.tryFor) this.door.tryFor(k, a === 2 ? 2 : 1);
    else if (code === FOOT.more) this.ahead[k] = [a, b, this.ahead[k]?.[2] ?? NONE, this.n];
    else if (code === FOOT.last)
      this.ahead[k] = [this.ahead[k]?.[0] ?? NONE, this.ahead[k]?.[1] ?? NONE, a, this.n];
    else {
      const what = FOOT_BUTTONS[Math.round(code) - FOOT.button];
      const more = this.ahead[k];
      this.ahead[k] = null;
      if (!what) return;
      const cast = this.door.cast();
      const rest = more && this.n - more[3] <= FOOT.keep ? more.slice(0, 3) : [];
      this.door.press(k, what, ...[a, b, ...rest].map((v) => fromNumber(v, cast)));
    }
  }
  step() {
    if (this.still) return void this.n++;
    for (const k of [0, 1]) this.door.stick(k, this.sticks[k]![0], this.sticks[k]![1]);
    this.door.step();
    this.n++;
  }
}

export class FootGame<D extends FootDoor = FootDoor> implements LinkGame {
  readonly events: unknown[] = [];
  private core: FootCore<D>;
  private pic: FootPic | null = null;
  private stage: string;
  private sent = -1;
  private playing = 0;
  private i = 0;
  private top: FootTop;
  /** Every call since `top`. */
  private since: FootIn[] = [];
  private told: [number, number][] = [
    [0, 0],
    [0, 0],
  ];
  private on = [false, false];
  /** Who plays, and how many more pictures say so. */
  private readonly men: unknown;
  private menFor: number = FOOT.men;

  constructor(make: Make<D>, save: unknown | null, men: unknown = null) {
    const s = save as FootSave | null;
    const ok = !!s && s.v === 1 && Number.isInteger(s.n);
    // (A game taken over from another phone goes on with the men that phone had.)
    this.men = ok && s.m !== undefined ? s.m : men;
    this.core = new FootCore(make(ok ? s.d : null, this.men), ok ? s.n : 0);
    // (Nobody is there until the link says so: a seat's phone is heard first.)
    this.core.door.seat(0, false);
    this.core.door.seat(1, false);
    this.stage = this.now().stage;
    this.top = this.mark();
    this.events.push(["t", ...this.top]);
  }
  private mark(): FootTop {
    const on = (this.on?.[0] ? 1 : 0) | (this.on?.[1] ? 2 : 0);
    return [this.core.n, this.core.door.save(), this.i, on, (this.told ?? []).flat()];
  }
  get door(): D {
    return this.core.door;
  }
  get n() {
    return this.core.n;
  }
  private now(): FootPic {
    return (this.pic ??= this.core.door.picture());
  }
  /** Write a call down, make it, and send it on. */
  private call(kind: 0 | 1 | 2 | 3, k: number, a: number, b: number, c: number) {
    const call: FootIn = [this.i++, this.core.n, kind, k, a, b, c];
    this.since.push(call);
    this.events.push(call);
    this.core.take(call);
    this.pic = null;
  }
  step() {
    this.core.step();
    this.pic = null;
    const { stage } = this.now();
    if (stage === "play") this.playing++;
    else this.playing = 0;
    if (stage === this.stage) return;
    this.stage = stage;
    if (!isTop(stage)) return;
    // A choice between plays: the game as it stands, for the other phone to check its own against.
    this.top = this.mark();
    this.since = [];
    this.events.push(["t", ...this.top]);
  }
  /** Over once the door has shown the last play and turned to its end: the link stops stepping a game that is over. */
  over() {
    return this.core.door.over() !== null && this.now().stage === "over";
  }
  score(): [number, number] {
    const [a, b] = this.now().score;
    return [a, b];
  }
  stick(seat: number, dx: number, dy: number) {
    const k = doorSeat(seat);
    if (k < 0) return;
    const q = (v: number) => Math.round(Math.max(-1, Math.min(1, v || 0)) * FOOT.stick);
    const [x, y] = [q(dx), q(dy)];
    if (x === this.told[k]![0] && y === this.told[k]![1]) return;
    this.told[k] = [x, y];
    this.call(1, k, x, y, 0);
  }
  press(seat: number, [code, a, b]: Press) {
    const k = doorSeat(seat);
    if (code === FOOT.ask) this.menFor = Math.max(this.menFor, FOOT.asked);
    else if (k >= 0) this.call(0, k, code, a, b);
  }
  seat(seat: number, person: boolean) {
    const k = doorSeat(seat);
    if (k < 0 || this.on[k] === person) return;
    this.on[k] = person;
    if (person) this.menFor = FOOT.men;
    this.call(2, k, person ? 1 : 0, 0, 0);
  }
  /** The game stands still, on both phones from the same step on, or goes on. */
  stands(still: boolean) {
    if (still !== this.core.still) this.call(3, 9, still ? 1 : 0, 0, 0);
  }
  picture(): FootSent {
    const p = this.now();
    this.sent = this.i;
    const top = p.stage !== "play" || this.playing <= FOOT.topFor;
    const men = this.menFor > 0;
    if (men) this.menFor--;
    return {
      n: this.core.n,
      i: this.i,
      stage: p.stage,
      score: [p.score[0], p.score[1]],
      won: p.won,
      ...(top ? { t: this.top } : {}),
      ...(top && this.since.length <= FOOT.since ? { q: this.since.slice() } : {}),
      ...(men ? { m: this.men } : {}),
    };
  }
  /** A call just made is told at once: the other phone can't play past it. */
  urgent() {
    return this.i !== this.sent;
  }
  calm() {
    return this.now().stage !== "play";
  }
  save(): FootSave {
    return { v: 1, d: this.core.door.save(), n: this.core.n, m: this.men };
  }
}

/** The phone that draws: its own door, played from the calls it is sent, never past what it has been told about. */
export class FootCopy<D extends FootDoor = FootDoor> implements LinkCopy {
  /** The newest word from the phone that runs the game. Null until the first arrives. */
  told: FootSent | null = null;
  /** How many times this phone's game was not the sent one at a choice between plays, and was put right. */
  mended = 0;
  private core: FootCore<D> | null = null;
  /** Calls by serial, not yet made. */
  private ins = new Map<number, FootIn>();
  private tops = new Map<number, FootTop>();
  private next = 0;
  private owed = 0;
  /** The step this phone's game was last started from: that choice needs no checking again. */
  private from = -1;
  /** Who plays, as the phone that runs the game said it. Not heard yet: no game can be built here. */
  private men: { m: unknown } | null = null;

  constructor(private readonly make: Make<D>) {}
  /** This phone has heard of the game but not who plays in it: the screen asks (press [FOOT.ask, 0, 0]). */
  get wants() {
    return !!this.told && !this.men;
  }
  /** The game to draw. Null until this phone has one. */
  get door(): D | null {
    return this.core?.door ?? null;
  }
  /** The stick this phone's game has for a seat (0, 1), as it has played it so far. */
  stickOf(k: number): [number, number] | null {
    return this.core?.stickOf(k) ?? null;
  }
  /** Steps this phone's game is behind the one it was last told about. */
  get behind() {
    return this.core && this.told ? Math.max(0, this.told.n - this.core.n) : 0;
  }
  private start([n, save, i, on, sticks]: FootTop) {
    this.core = new FootCore(this.make(save, this.men?.m ?? null), n);
    this.core.set(on, sticks);
    this.from = n;
    this.next = i;
    for (const k of this.ins.keys()) if (k < i) this.ins.delete(k);
    for (const k of this.tops.keys()) if (k <= n) this.tops.delete(k);
  }
  apply(picture: unknown) {
    const s = picture as FootSent | null;
    if (!s || typeof s !== "object" || !Number.isInteger(s.n) || !Number.isInteger(s.i)) return;
    this.told = s;
    if ("m" in s && !this.men) this.men = { m: s.m };
    if (s.t && s.t[0] > this.from && this.core) this.tops.set(s.t[0], s.t);
    if (!s.t || !s.q) return;
    for (const c of s.q) if (c[0] >= this.next || !this.core) this.ins.set(c[0], c);
    // No game here yet, or one that can't go on (a call it never got): start from the game as this down began.
    const whole = s.q.length === s.i - s.t[2];
    if (whole && this.men && (!this.core || this.stuck())) {
      this.start(s.t);
      this.calls();
    }
  }
  /** The next call hasn't come though the other phone has made it: this phone can't play on until it has. */
  private stuck() {
    return (
      !!this.told &&
      this.next < this.told.i &&
      !this.ins.has(this.next) &&
      this.core!.n < this.told.n
    );
  }
  happened(event: unknown) {
    if (!Array.isArray(event)) return;
    if (event[0] === "t") {
      if ((event[1] as number) > this.from)
        this.tops.set(event[1] as number, event.slice(1) as FootTop);
    } else if (typeof event[0] === "number" && event[0] >= this.next)
      this.ins.set(event[0], event as FootIn);
  }
  ease(dt: number) {
    const { core, told } = this;
    if (!core || !told) return;
    // As many steps as time has passed, a few more when behind, and never past what this phone has been told.
    this.owed = Math.min(this.owed + Math.max(0, dt) * 60, 30);
    let steps = Math.floor(this.owed);
    this.owed -= steps;
    // A picture is told every 7 steps: that much in hand keeps it even. More than that is only lag, so it is made up,
    // a step at a time (too little to see), or faster when this phone has fallen well behind.
    const spare = told.n - core.n - steps;
    if (spare > 12) steps += FOOT.hurry;
    else if (spare > 6) steps += 1;
    for (let s = 0; s < steps && this.core!.n < told.n; s++) {
      if (!this.calls()) return;
      this.core!.step();
    }
    // What was done at the step this phone has reached is done here as soon as it is known: a choice shows at once.
    this.calls();
  }
  /** Make the calls that were made at or before this step. False: one is missing, and this phone can't play on. */
  private calls() {
    let core = this.core!;
    // First, a choice between plays reached: is this the same game?
    const top = this.tops.get(core.n);
    if (top) {
      this.tops.delete(core.n);
      if (JSON.stringify(core.door.save()) !== JSON.stringify(top[1])) {
        this.mended++;
        this.start(top);
        core = this.core!;
      }
    }
    for (;;) {
      const call = this.ins.get(this.next);
      if (!call) return this.next >= this.told!.i;
      if (call[1] > core.n) return true;
      this.ins.delete(this.next++);
      core.take(call);
    }
  }
  reset() {
    // Another phone runs the game now, from the top of a down: this one starts again from what it sends. (Who plays
    // stays: it is the same game.)
    this.core = null;
    this.ins.clear();
    this.tops.clear();
    this.next = 0;
    this.from = -1;
    this.told = null;
  }
}

/**
 * `make`: a new door, or the one a save was taken from (null: a new game), with the men it is told. `men`: who plays
 * as THIS phone holds them; used only where this phone starts the game, and sent from there to the others.
 */
export function footKit<D extends FootDoor>(make: Make<D>, men: unknown = null): LinkKit {
  return { game: (save) => new FootGame(make, save, men), copy: () => new FootCopy(make) };
}
