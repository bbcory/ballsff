/**
 * Park online: football Park as the link sees it. One person a side, each on his own phone: the link's seat 0 is the
 * door's seat 0, the link's seat 3 (the first of the other team) is the door's seat 1.
 *
 * The game is the football door without a screen (lib/park/football/lot/door.ts): this file only carries thumbs in and
 * pictures out, and never looks inside the game. A save is the door's own, the game at the top of a down: a phone that
 * takes over plays that down again with every point kept.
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
  /** A button during a play: this plus its place in FOOT_BUTTONS. */
  button: 10,
  /** What was sent ahead of a button is forgotten after this many steps. */
  keep: 45,
  /** The cast rides along for this many steps into a play, and always between plays. */
  castFor: 45,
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
  "dive",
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
  "jump",
  "shed",
  "rushMove",
  "igniteD",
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
/** A short number for a cast, so a phone knows whether the names it has are this down's. */
function castMark(cast: readonly FootCast[]): number {
  let h = 2166136261;
  for (const c of cast)
    for (let i = 0; i < c.id.length; i++) h = Math.imul(h ^ c.id.charCodeAt(i), 16777619);
  return (h >>> 0) % 1_000_000;
}

/** What travels: the door's picture, which cast it belongs to, and the cast itself when there is time for it. */
export interface FootSent<P extends FootPic = FootPic> {
  p: P;
  h: number;
  c?: readonly FootCast[];
  /**
   * Between plays only: the door's own save, the game at the top of the down about to be played. A phone that only
   * draws can line the same ten men up from it (a door that shows and never plays) before the snap.
   */
  d?: unknown;
}
interface FootSave {
  v: 1;
  d: unknown;
  n: number;
}

export class FootGame<P extends FootPic = FootPic> implements LinkGame {
  n = 0;
  readonly events: unknown[] = [];
  readonly door: FootDoor<P>;
  private pic: P | null = null;
  private stage: string;
  private sent = "";
  private playing = 0;
  private mark = 0;
  /** What was sent ahead of a button, a seat: [third, fourth, fifth, when]. */
  private ahead: ([number, number, number, number] | null)[] = [null, null];

  constructor(make: (save: unknown | null) => FootDoor<P>, save: unknown | null) {
    const s = save as FootSave | null;
    const ok = !!s && s.v === 1 && Number.isInteger(s.n);
    this.door = make(ok ? s.d : null);
    if (ok) this.n = s.n;
    // (Nobody is there until the link says so: a seat's phone is heard first.)
    this.door.seat(0, false);
    this.door.seat(1, false);
    this.stage = this.now().stage;
  }
  private now(): P {
    return (this.pic ??= this.door.picture());
  }
  step() {
    this.door.step();
    this.n++;
    this.pic = null;
    const { stage } = this.now();
    if (stage === "play") this.playing++;
    else this.playing = 0;
    if (stage !== this.stage) {
      this.stage = stage;
      this.mark = castMark(this.door.cast());
      // Once, for a sound or a word: the stage that began (and what the down came to, when one ended).
      this.events.push([
        stage,
        stage === "after" ? ((this.now() as { line?: unknown }).line ?? null) : null,
      ]);
    }
  }
  over() {
    return this.door.over() !== null;
  }
  score(): [number, number] {
    const [a, b] = this.now().score;
    return [a, b];
  }
  stick(seat: number, dx: number, dy: number) {
    const k = doorSeat(seat);
    if (k >= 0) this.door.stick(k, dx, dy);
  }
  press(seat: number, [code, a, b]: Press) {
    const k = doorSeat(seat);
    if (k < 0) return;
    this.pic = null;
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
  seat(seat: number, person: boolean) {
    const k = doorSeat(seat);
    if (k >= 0) this.door.seat(k, person);
  }
  picture(): FootSent<P> {
    const p = this.now();
    this.sent = p.stage;
    // The names take room, so they go when little else does: between plays and as a play begins.
    const names = p.stage !== "play" || this.playing <= FOOT.castFor;
    return {
      p,
      h: this.mark,
      ...(names ? { c: this.door.cast() } : {}),
      ...(p.stage !== "play" ? { d: this.door.save() } : {}),
    };
  }
  look(): FootSent<P> {
    return { p: this.now(), h: this.mark, c: this.door.cast() };
  }
  /** A new stage (a snap, a whistle, a choice to make) is seen at once. */
  urgent() {
    return this.now().stage !== this.sent;
  }
  calm() {
    return this.now().stage !== "play";
  }
  save(): FootSave {
    return { v: 1, d: this.door.save(), n: this.n };
  }
}

/** How fast a drawn man closes on where the last picture put him: most of the way in a tenth of a second. */
const GLIDE = 16;

/** What a phone draws from: the last picture, with the men and the ball gliding between pictures. */
export class FootCopy<P extends FootPic = FootPic> implements LinkCopy {
  /** The newest picture, as the door made it. Null until the first arrives. */
  pic: P | null = null;
  /** Who is on the field. Empty when this phone hasn't been told this down's names yet (the men are drawn all the same). */
  cast: readonly FootCast[] = [];
  /** The men and the ball as drawn now. */
  men: number[][] = [];
  ball: number[] | null = null;
  /** What happened lately, newest last: [stage, the last down's line or null]. */
  heard: unknown[] = [];
  /** The game at the top of the down being chosen, lined up or just played, as the door saved it. Null until one came. */
  top: unknown | null = null;
  private names: readonly FootCast[] = [];
  private mark = -1;

  apply(picture: unknown) {
    const s = picture as FootSent<P> | null;
    if (!s || typeof s !== "object" || !s.p || !Array.isArray(s.p.men)) return;
    if (s.c) [this.names, this.mark] = [s.c, s.h];
    // (Kept through the play: a save taken in the middle of a down is the same one, the game as that down began.)
    if (s.d !== undefined && (s.p.stage === "call" || s.p.stage === "try" || s.p.stage === "line"))
      this.top = s.d;
    this.cast = s.h === this.mark ? this.names : [];
    // A new down, or men this phone hasn't drawn yet: they stand where they are, no gliding in from the last play.
    const jump = !this.pic || this.pic.stage !== s.p.stage || this.men.length !== s.p.men.length;
    this.pic = s.p;
    if (jump) {
      this.men = s.p.men.map((m) => [...m]);
      this.ball = s.p.ball ? [...s.p.ball] : null;
    } else if (!s.p.ball) this.ball = null;
    else if (!this.ball) this.ball = [...s.p.ball];
  }
  ease(dt: number) {
    const p = this.pic;
    if (!p) return;
    const t = Math.min(1, Math.max(0, dt) * GLIDE);
    p.men.forEach((to, i) => {
      const m = this.men[i];
      if (!m) return;
      m[0] = m[0]! + (to[0]! - m[0]!) * t;
      m[1] = m[1]! + (to[1]! - m[1]!) * t;
      // (Which way he faces and what he is doing are taken as they come.)
      for (let k = 2; k < to.length; k++) m[k] = to[k]!;
    });
    if (p.ball && this.ball) {
      for (let k = 0; k < 3; k++) this.ball[k] = this.ball[k]! + (p.ball[k]! - this.ball[k]!) * t;
      this.ball[3] = p.ball[3]!;
    }
  }
  happened(event: unknown) {
    this.heard.push(event);
    if (this.heard.length > 24) this.heard.shift();
  }
  reset() {
    this.mark = -1;
  }
}

/** `make`: a new door, or the one a save was taken from (null: a new game). */
export function footKit<P extends FootPic>(make: (save: unknown | null) => FootDoor<P>): LinkKit {
  return { game: (save) => new FootGame(make, save), copy: () => new FootCopy<P>() };
}
