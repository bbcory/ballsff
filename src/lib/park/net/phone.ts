/**
 * Park online: one phone's end of a game shared by up to six (docs/park-online.md).
 *
 * One phone is host: it runs the game and sends pictures of it. The others draw a copy and send their thumbs. Every
 * phone is in a fixed line to be host: when the host goes quiet the next one loads the newest save and carries on.
 * A seat that goes quiet is played by the computer until its phone is heard again.
 *
 * Two phones that both think they are host (one of them was cut off for a while and didn't know) settle it by who
 * has more phones following: the cut-off one gives way, so one bad connection never takes the game from the rest.
 *
 * Nothing here is assumed to arrive. Pictures are complete, so a lost one costs nothing. A press is sent again with
 * every message until a picture confirms it, and counts once. Saves and one-time events are confirmed the same way.
 *
 * Channels: `park-<room>` is heard by every phone (pictures, saves, a claim to be host). `park-<room>-u<seat>` carries
 * one seat's thumbs and is heard by the host only, so nobody else is charged for them.
 *
 * Pure: no timers and no clock of its own. Call `tick(now)` every frame.
 */
import { LinkTally, tallyFor, tallyOver } from "./link-tally";
import type { LinkCopy, LinkGame, LinkKit, Press, Wire } from "./types";

/** Milliseconds, unless it says otherwise. */
export const PARK_NET = {
  /** No picture for this long and the next phone in line takes over. Each phone further back waits `lineGap` longer. */
  hostQuiet: 2500,
  /** The same before this phone has had one picture of the game at all: the first host may still be loading it, which can hold its page still for many seconds. */
  firstQuiet: 20000,
  /** And in the first seconds after that first picture: the host's page can still stand still while its court and players load. */
  earlyQuiet: 8000,
  earlyFor: 8000,
  /** No tick for this long means the page was asleep. */
  slept: 1500,
  lineGap: 1500,
  /** A seat silent this long is played by the computer. */
  seatQuiet: 2000,
  /** A word a phone sent before its goodbye can arrive after it (the line is uneven). For this long after a goodbye such a word doesn't bring him back. */
  byeHolds: 1500,
  /** After saying "I'm host now": how long to wait for a newer save from the others before starting. */
  claimWait: 400,
  /** A save at least this often (and at every basket, at once). */
  saveEvery: 5000,
  /** A slow picture this much overdue was lost: the far phone asks for one. */
  late: 150,
  /** A save or a claim that hasn't been confirmed is sent again this often. */
  again: 600,
  /** A press nobody confirmed in this long is dropped: a jump that comes two seconds late is worse than none. */
  pressLife: 1500,
  /** A press not confirmed after this long is sent again. */
  pressAgain: 250,
  /** Nothing to say: say "still here" this often. */
  beat: 1000,
  /** The stick goes five times a second while it moves, and at once (like a button) when it turns sharply, starts or lets go. */
  stick: 200,
  button: 60,
  /** Steps between pictures (60 a second / 7 = 8.6 a second). */
  every: 7,
  /** No phone sends more than this many messages in any second. */
  perSecond: 9,
  /** A press is believed to have been made at most this many steps ago. */
  maxLate: 20,
  /** A new host swaps to a newer save somebody still had for this long after starting. */
  swapFor: 3000,
  /** A host counts as talking, and a phone as following it, if heard within this long. */
  alive: 1500,
  /** Going back to an earlier host: only after hearing it twice, this far apart (its last words can arrive late). */
  twice: 500,
} as const;

type SaveId = [number, number];
interface Saved {
  /** [the round it was made in, its number in that round]. */
  id: SaveId;
  d: unknown;
}
const newer = (a: SaveId | null | undefined, b: SaveId | null | undefined) =>
  !!a && (!b || a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]));
const isId = (x: unknown): x is SaveId =>
  Array.isArray(x) && x.length === 2 && Number.isInteger(x[0]) && Number.isInteger(x[1]);
const int = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x);
const STEP = 1 / 60;
const MOST_SEATS = 6;

export interface PhoneOptions {
  room: string;
  /** This phone's seat. */
  seat: number;
  /** The seats people sit in, in the order they are in line to host. The first one hosts first. */
  line: number[];
  kit: LinkKit;
  wire: Wire;
  /** The game hasn't begun yet: the first in line starts it at once. Leave out for a phone coming back to a game. */
  begin?: boolean;
  /** The newest save this phone kept from before it was closed. */
  kept?: Saved | null;
  /** Called with every newer save, so the app can keep it somewhere that survives closing. */
  keep?: (save: Saved) => void;
  /** People against people: the host's own thumbs wait this many steps, as the far phones' do. */
  hold?: number;
  every?: number;
  maxLate?: number;
}

export interface PhoneState {
  role: "host" | "guest";
  /** Which round of hosting this is (goes up by one each time somebody takes over), and whose phone hosts. */
  round: number;
  host: number;
  /** Seats whose phones are being heard. */
  here: boolean[];
  /** Seats that are not here because their phone said so itself (the app put away, the game paused or left): not a lost line. */
  away: boolean[];
  /**
   * Seats whose phone has been heard at least once in this game. One that hasn't (its page is still putting the court
   * up) may be "not here" for a moment with the computer on its man: that is not a phone that dropped.
   */
  met: boolean[];
  /** Nothing is arriving from the host, or this phone is about to take over. */
  waiting: boolean;
  /**
   * The game has only just begun on the host's phone (its page may still be putting the court up): this phone gives it
   * longer before it takes over, so a pause now is not yet "no word from his phone".
   */
  early: boolean;
  over: boolean;
  score: [number, number];
  /** The score went backwards without the host changing: nothing should count. */
  disputed: boolean;
  /** This phone's presses the host never confirmed. */
  ignored: number;
  /** The newest picture's step number. */
  k: number;
}

export class ParkPhone {
  readonly seat: number;
  private readonly line: number[];
  private readonly kit: LinkKit;
  private readonly wire: Wire;
  private readonly main: string;
  private readonly up: (seat: number) => string;
  private readonly every: number;
  private readonly maxLate: number;
  private readonly hold: number;
  private readonly keep: ((save: Saved) => void) | undefined;

  role: "host" | "guest" = "guest";
  round = 0;
  host = -1;
  /** The game (host) and the copy (everybody: a host that hands over goes straight back to drawing it). */
  game: LinkGame | null = null;
  readonly copy: LinkCopy;

  private now = 0;
  private started = false;
  private begin: boolean;
  private closed = false;
  private readonly sends: number[] = [];

  // ── as a guest ─────────────────────────────────────────────────────────────
  private lastK = -1;
  private heardHost = 0;
  /** When this phone had its first picture of the game, or -1. */
  private firstPicture = -1;
  /** Presses the host hasn't confirmed: [number, code, a, b, the picture he saw, when]. */
  private pend: [number, number, number, number, number, number][] = [];
  private pressNo = 0;
  private lag = -1;
  /** How the line did, for the Phone report (link-tally.ts). */
  readonly tally = new LinkTally();
  private pressed: [number, number] = [-1, -1e9];
  private stickNow: [number, number] = [0, 0];
  private stickSent = "0,0";
  private lastUp = -1e9;
  private button = false;
  private lastEv = -1;
  private who = (1 << MOST_SEATS) - 1;
  /** One bit a seat: its phone said goodbye itself. The host keeps it and says it in every picture. */
  private byes = 0;
  /** This phone's words to the host are numbered, so that the host can tell one sent before a goodbye from one sent after it. */
  private upNo = 0;
  /** Host: the number of each seat's goodbye, and when it came. */
  private byeNo: number[] = [];
  private byeAt: number[] = [];
  /** The seats whose phone has been heard at least once in this game (a page still loading the court has not). */
  private met = 0;
  private held: Saved | null;
  private offers = 0;
  private offerAt = -1e9;
  private claimAt: number | null = null;
  private claimSaid = 0;
  private claimSaidAt = -1e9;
  private wasHost = -1;
  /** How many phones the host being followed says it has (itself included). */
  private hostHas = 1;
  private rival: { t: number; h: number; at: number } | null = null;

  // ── as the host ────────────────────────────────────────────────────────────
  private acc = 0;
  private last = 0;
  private got: number[] = [];
  private heard: number[] = [];
  private followAt: number[] = [];
  private present: boolean[] = [];
  private evAck: number[] = [];
  private svAck: (SaveId | null)[] = [];
  private newest: number[] = [];
  private behind: number[][] = [];
  private saveNo = 0;
  private savedAt = -1e9;
  private saveSentAt = -1e9;
  private saveDue = false;
  private current: Saved | null = null;
  private base: SaveId | null = null;
  private evBase = 0;
  private since = 0;
  private picDue = false;
  /** The picture just sent was a slow one (nothing much going on), and the same as the far phone last heard it. */
  private slowPic = false;
  private slowHeard = false;
  /** When the far phone last asked for a picture that should have come by now. */
  private askedAt = -1e9;
  private picAt = -1e9;
  private points = -1;
  private own: { n: number; p: Press | null; x: number; y: number }[] = [];
  private finalSaved = false;
  private saveOut = false;
  private picN = -99;
  private woke = -99;
  /** The app is in the background: this phone says nothing until it is back. */
  private hidden = false;
  /**
   * The phone that made the game, while its own game is the one that counts: it runs it and has not stopped since somebody
   * could last have taken it. Put away or frozen it stops being that, until another phone is heard following it again.
   */
  private steady = false;
  /** A later round another phone claimed while this one is steady: answered at the next tick, after the clock has been looked at. */
  private claimedBy = 0;
  /** The host said it was leaving, and when. */
  private leftAt: number | null = null;

  // ── how it came out ────────────────────────────────────────────────────────
  private isOver = false;
  private score: [number, number] = [0, 0];
  private top: [number, number] = [0, 0];
  private disputed = false;
  private ignored = 0;

  constructor(o: PhoneOptions) {
    this.seat = o.seat;
    this.line = o.line.slice();
    this.kit = o.kit;
    this.wire = o.wire;
    this.main = `park-${o.room}`;
    this.up = (seat) => `park-${o.room}-u${seat}`;
    this.every = o.every ?? PARK_NET.every;
    this.maxLate = o.maxLate ?? PARK_NET.maxLate;
    this.hold = Math.max(0, Math.round(o.hold ?? 0));
    this.keep = o.keep;
    this.held = o.kept ?? null;
    this.begin = o.begin === true && this.line[0] === this.seat;
    this.copy = this.kit.copy();
    if (this.line.length > 1) tallyFor(this.tally);
    this.wire.join(this.main, (m) => this.hearMain(m));
    this.wire.join(this.up(this.seat), () => undefined);
  }

  /** Leaving for good (the screen closed). */
  close() {
    if (this.closed) return;
    this.closed = true;
    tallyOver(this.tally);
    this.wire.leave(this.main);
    for (const s of this.line) this.wire.leave(this.up(s));
  }

  /**
   * The app is going to the background (a call, the phone locked, another app). Say so now rather than leave the others
   * to notice the silence: a host hands the game to the next in line at once, a player's man goes to the computer at once.
   */
  away() {
    if (this.closed || this.hidden || this.isOver) return;
    if (this.role === "host" && this.game) {
      // Alone in the game: nobody to hand it to. It waits here.
      if (this.following() > 1) {
        this.current = { id: [this.round, ++this.saveNo], d: this.game.save() };
        this.held = this.current;
        this.keep?.(this.current);
        // Twice, in case one is lost: there may be no later.
        this.sayPicture(true);
        this.sayPicture(true);
        this.role = "guest";
        this.game = null;
        for (const s of this.line) if (s !== this.seat) this.wire.leave(this.up(s));
        this.own = [];
        this.wasHost = this.seat;
        this.host = -1;
        this.lastK = -1;
        this.heardHost = this.now;
        this.copy.reset?.();
      }
    } else if (this.claimAt === null) {
      // Three times, in case one is lost: there is no later, the page stands still from here on. (One alone was lost in one game of ten on a line that loses a tenth.)
      for (let k = 0; k < 3; k++)
        this.send(this.up(this.seat), {
          y: "U",
          t: this.round,
          s: this.seat,
          n: ++this.upNo,
          k: this.lastK,
          st: [0, 0],
          b: [],
          e: this.lastEv,
          sv: this.held?.id ?? null,
          bye: 1,
        });
      this.pend = [];
    }
    this.hidden = true;
    this.steady = false;
  }
  /** The app is in front again. */
  back() {
    if (!this.hidden) return;
    this.hidden = false;
    this.heardHost = this.now;
    this.lastUp = -1e9;
  }

  state(): PhoneState {
    const here = Array.from({ length: MOST_SEATS }, (_, s) =>
      this.role === "host"
        ? s === this.seat || this.present[s] === true
        : this.line.includes(s) && (this.who & (1 << s)) !== 0,
    );
    return {
      role: this.role,
      round: this.round,
      host: this.host,
      here,
      away: Array.from({ length: MOST_SEATS }, (_, s) => (this.byes & (1 << s)) !== 0),
      met: Array.from(
        { length: MOST_SEATS },
        (_, s) => s === this.seat || s === this.host || (this.met & (1 << s)) !== 0,
      ),
      waiting:
        !this.isOver &&
        (this.claimAt !== null || (this.role === "guest" && this.now - this.heardHost > 700)),
      early:
        this.role === "guest" &&
        this.leftAt === null &&
        (this.firstPicture < 0 || this.heardHost - this.firstPicture < PARK_NET.earlyFor),
      over: this.isOver,
      score: [this.score[0], this.score[1]],
      disputed: this.disputed,
      ignored: this.ignored,
      k: this.role === "host" && this.game ? this.game.n : this.lastK,
    };
  }

  // ── this phone's own thumbs ────────────────────────────────────────────────

  stick(dx: number, dy: number) {
    const m = Math.hypot(dx, dy);
    const k = m > 1 ? 1 / m : 1;
    const x = Math.round(dx * k * 127);
    const y = Math.round(dy * k * 127);
    if (x === this.stickNow[0] && y === this.stickNow[1]) return;
    this.stickNow = [x, y];
    this.copy.point?.(x / 127, y / 127);
    // Its own man can start moving on its own screen without waiting for the host.
    if (this.role !== "host") this.copy.steer?.(x / 127, y / 127);
    if (this.role === "host" && this.game)
      this.own.push({ n: this.game.n + this.hold, p: null, x, y });
  }

  press(p: Press) {
    if (this.isOver || !p.every(Number.isFinite)) return;
    // The same button again within a tenth of a second is one press (no thumb is that fast; a stuck one would flood the line).
    if (p[0] === this.pressed[0] && this.now - this.pressed[1] < 100) return;
    this.pressed = [p[0], this.now];
    if (this.role === "host" && this.game)
      this.own.push({ n: this.game.n + this.hold, p: [p[0], p[1], p[2]], x: 0, y: 0 });
    else if (this.claimAt === null) {
      this.pend.push([++this.pressNo, p[0], p[1], p[2], this.lastK, this.now]);
      this.button = true;
      this.copy.pressed?.(p);
    }
  }

  // ── every frame ────────────────────────────────────────────────────────────

  tick(now: number) {
    if (this.closed) return;
    this.now = now;
    if (!this.started) {
      this.started = true;
      this.last = now;
      this.heardHost = now;
      if (this.begin) {
        this.round = 1;
        this.host = this.seat;
        this.steady = true;
        this.becomeHost();
      }
    }
    // The page stood still (a phone freezes an app that was put away, and its clock with it): what it last heard is
    // old only because it wasn't listening. The host gets a fresh wait before this phone thinks of taking the game.
    if (now - this.last > PARK_NET.slept) (this.heardHost = now), (this.steady = false);
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    // Another phone took the game for itself while this one, which made it, never stopped: it stays this one's. A later
    // round, which the other follows. (Decided here: a phone that was frozen hears before it knows it was.)
    if (this.claimedBy) {
      if (this.steady && this.role === "host" && this.claimedBy >= this.round) {
        this.round = this.claimedBy + 1;
        this.picDue = true;
      }
      this.claimedBy = 0;
    }
    if (this.role === "host") {
      this.hostTick(dt);
      this.show(dt);
    } else this.guestTick(dt);
    if (this.line.length > 1 && !this.hidden && !this.isOver) this.count(dt);
  }

  private count(dt: number) {
    const host = this.role === "host";
    // (The host listens to every phone it has heard once and that didn't say goodbye, a guest to the host. The silence
    // that made this phone take over is one silence: the old host counts again once it is heard.)
    const silent = host
      ? Math.max(0, ...this.line.filter((s) => s !== this.seat && this.met & (1 << s) && !(this.byes & (1 << s)) && (s !== this.wasHost || this.heard[s]! > this.since)).map((s) => this.now - this.heard[s]!))
      : this.leftAt === null
        ? this.now - this.heardHost
        : 0;
    const stands = !host && (this.claimAt !== null || this.now - this.heardHost > 700);
    this.tally.tick({ silent, stood: stands ? dt : 0, moves: Math.max(0, this.round - 1), mended: (this.copy as { mended?: number }).mended ?? 0 });
  }

  /** May this phone send one more message right now? */
  private room(): boolean {
    while (this.sends.length && this.now - this.sends[0]! >= 1000) this.sends.shift();
    return this.sends.length < PARK_NET.perSecond;
  }
  private send(channel: string, message: unknown) {
    // One person against the computer: there is nobody to tell, so nothing is sent at all.
    if (this.line.length < 2) return;
    this.sends.push(this.now);
    this.wire.send(channel, message);
  }

  // ── guest ──────────────────────────────────────────────────────────────────

  /** People ahead of this phone in the line who are thought to be there (the silent host isn't one of them). */
  private ahead(): number {
    let n = 0;
    for (const s of this.line) {
      if (s === this.seat) break;
      if (s !== this.host && (this.who & (1 << s)) !== 0) n++;
    }
    return n;
  }

  private guestTick(dt: number) {
    this.copy.ease(dt);
    if (this.isOver) return this.sayUp(false);
    // In the background this phone takes over nothing and says nothing.
    if (this.hidden) return;
    const now = this.now;
    if (this.claimAt !== null) {
      // "I'm host now", said three times in case one is lost; then start from the newest save anybody had.
      if (this.claimSaid < 3 && now - this.claimSaidAt >= 130) this.sayClaim();
      if (now >= this.claimAt) this.becomeHost();
      return;
    }
    // A host that said goodbye is replaced at once (each phone further back in line a moment later); a silent one after the wait.
    if (
      this.leftAt !== null
        ? now - this.leftAt > 300 * this.ahead()
        : now - this.heardHost >
          (this.firstPicture < 0
            ? PARK_NET.firstQuiet
            : this.heardHost - this.firstPicture < PARK_NET.earlyFor
              ? PARK_NET.earlyQuiet
              : PARK_NET.hostQuiet) +
            PARK_NET.lineGap * this.ahead()
    ) {
      this.leftAt = null;
      this.wasHost = this.host;
      this.round += 1;
      this.host = this.seat;
      this.claimAt = now + PARK_NET.claimWait;
      this.claimSaid = 0;
      this.sayClaim();
      return;
    }
    // Presses nobody confirmed in time are let go.
    while (this.pend.length && now - this.pend[0]![5] > PARK_NET.pressLife) {
      this.pend.shift();
      this.ignored++;
    }
    this.sayUp(false);
  }

  private sayClaim() {
    if (!this.room()) return;
    this.claimSaid++;
    this.claimSaidAt = this.now;
    this.send(this.main, { y: "C", t: this.round, h: this.seat, f: 1, id: this.held?.id ?? null });
  }

  /** This phone's thumbs and what it has seen, to the host. */
  private sayUp(force: boolean) {
    const gap = this.now - this.lastUp;
    const stick = `${this.stickNow[0]},${this.stickNow[1]}`;
    const fresh = this.lastK < 0;
    // The pictures are far apart just now and the next one is overdue: it was lost. Ask for one at once, so the screen
    // doesn't stand until the one after it (with a slow one lost twice in a row that was 1.7 seconds).
    const ask =
      !fresh &&
      this.slowHeard &&
      !this.isOver &&
      this.now - this.heardHost > this.every * 4 * STEP * 1000 + PARK_NET.late &&
      this.now - this.askedAt > PARK_NET.late;
    if (ask) this.askedAt = this.now;
    const due =
      force ||
      ask ||
      (this.button && gap >= PARK_NET.button) ||
      (stick !== this.stickSent && gap >= (this.turned() ? PARK_NET.button : PARK_NET.stick)) ||
      // A press the host should have confirmed by now goes again (a lost message is rare on a real line).
      (this.pend.length > 0 && gap >= PARK_NET.pressAgain) ||
      // Not heard anything yet: ask for the floor a few times a second.
      (fresh && gap >= 300) ||
      gap >= PARK_NET.beat;
    if (!due || this.hidden || !this.room()) return;
    this.lastUp = this.now;
    this.button = false;
    this.stickSent = stick;
    this.send(this.up(this.seat), {
      y: "U",
      t: this.round,
      s: this.seat,
      n: ++this.upNo,
      k: this.lastK,
      st: this.stickNow,
      b: this.pend.slice(0, 12).map((p) => [p[0], p[1], p[2], p[3], p[4]]),
      e: this.lastEv,
      sv: this.held?.id ?? null,
      ...(ask ? { q: 1 } : {}),
    });
  }

  /** The stick has started, let go, or turned by more than a sixth of a circle since the host was last told. */
  private turned(): boolean {
    const [ax, ay] = this.stickSent.split(",").map(Number) as [number, number];
    const [bx, by] = this.stickNow;
    const a = Math.hypot(ax, ay);
    const b = Math.hypot(bx, by);
    if (a < 16 || b < 16) return a >= 16 || b >= 16;
    return (ax * bx + ay * by) / (a * b) < 0.5;
  }

  /** This phone and the phones that are following it right now. */
  private following(): number {
    let n = 1;
    if (this.role === "host")
      for (const s of this.line)
        if (s !== this.seat && this.now - (this.followAt[s] ?? -1e9) <= PARK_NET.alive) n++;
    return n;
  }

  /**
   * Should this phone leave the host it has (or stop hosting) for the one this message is from? A host nobody hears
   * any more loses to any later round. Between two that are both talking, the one more phones follow wins; equal,
   * the later round, then the one earlier in line.
   */
  private better(t: number, h: number, has: number): boolean {
    if (t === this.round && h === this.host) return false;
    const a = this.line.indexOf(h);
    const b = this.line.indexOf(this.host);
    const rank = t > this.round || (t === this.round && (b < 0 || a < b));
    const leading = this.role === "host" || this.claimAt !== null;
    if (!leading && this.now - this.heardHost > PARK_NET.alive) return rank;
    const mine = leading ? this.following() : this.hostHas;
    // Equally many on both sides: a phone that is with the maker stays there.
    if (!leading && has === mine && this.host === this.line[0]) return false;
    if (!(has !== mine ? has > mine : rank)) return false;
    if (t >= this.round) return true;
    if (this.rival && this.rival.t === t && this.rival.h === h)
      return this.now - this.rival.at >= PARK_NET.twice;
    this.rival = { t, h, at: this.now };
    return false;
  }

  private follow(t: number, h: number) {
    this.steady = false;
    if (this.role === "host") {
      // Somebody with a better claim is hosting: hand over and draw the copy again.
      this.role = "guest";
      this.game = null;
      for (const s of this.line) if (s !== this.seat) this.wire.leave(this.up(s));
      this.own = [];
    }
    this.claimAt = null;
    this.rival = null;
    this.leftAt = null;
    this.round = t;
    this.host = h;
    this.lastK = -1;
    this.top = [0, 0];
    this.offers = 0;
    // What he was looking at belongs to the old host's count.
    for (const p of this.pend) p[4] = -1;
    this.copy.reset?.();
  }

  private hearMain(raw: unknown) {
    if (this.closed || !raw || typeof raw !== "object") return;
    const m = raw as Record<string, unknown>;
    const t = m["t"];
    const h = m["h"];
    if (!int(t) || !int(h) || t < 1 || !this.line.includes(h) || h === this.seat) return;
    if (m["y"] === "S") return this.hearSave(t, h, m);
    if (m["y"] !== "P" && m["y"] !== "C") return;
    const has = int(m["f"]) ? m["f"] : 1;
    // Somebody took the game for himself while a line was gone. Equally many on both sides: the maker's game counts
    // (tick). Fewer than the maker's side lose by the rule below, and more keep theirs and the maker joins them.
    if (this.steady && this.role === "host" && t > this.round && has === this.following()) {
      this.claimedBy = t;
      return;
    }
    // Over, and over is over, with one thing still to hear: the two were apart and each game ran to its end. The maker's
    // end counts, said in a later round than this phone's own (the maker's is, once it has heard of the other game).
    if (this.isOver) {
      if (h !== this.line[0] || t <= this.round || m["o"] !== 1) return;
      this.follow(t, h);
      this.heardHost = this.now;
      this.hostHas = has;
      return this.hearPicture(m);
    }
    if (this.claimAt !== null && h === this.wasHost && t === this.round - 1) {
      // The host this phone was about to replace is talking after all.
      this.claimAt = null;
      this.round = t;
      this.host = h;
    } else if (this.better(t, h, has)) this.follow(t, h);
    else if (t !== this.round || h !== this.host) return;
    if (this.role === "host" || this.claimAt !== null) return;
    this.heardHost = this.now;
    this.hostHas = has;
    if (m["y"] === "C") {
      // He is about to start from the newest save he knows of. If this phone has a newer one, send it.
      const id = isId(m["id"]) ? m["id"] : null;
      if (this.held && newer(this.held.id, id)) this.offer();
      return;
    }
    this.hearPicture(m);
  }

  private offer() {
    if (!this.held || this.offers >= 6 || this.now - this.offerAt < 400 || !this.room()) return;
    this.offers++;
    this.offerAt = this.now;
    this.send(this.main, { y: "S", t: this.round, h: this.seat, id: this.held.id, d: this.held.d });
  }

  private hearSave(t: number, h: number, m: Record<string, unknown>) {
    const id = m["id"];
    if (!isId(id) || m["d"] === undefined) return;
    if (this.role === "host") {
      // A save from before this phone took over that is newer than the one it started from.
      if (
        this.game &&
        id[0] < this.round &&
        newer(id, this.base) &&
        this.now - this.since < PARK_NET.swapFor &&
        !this.game.over()
      ) {
        this.held = { id, d: m["d"] };
        this.load();
      }
      return;
    }
    if (t > this.round || id[0] > Math.max(t, this.round) || !newer(id, this.held?.id)) return;
    this.held = { id, d: m["d"] };
    this.keep?.(this.held);
  }

  private hearPicture(m: Record<string, unknown>) {
    const k = m["k"];
    if (!int(k)) return;
    // A save rides along with a picture.
    const sv = m["s"];
    if (sv && typeof sv === "object")
      this.hearSave(this.round, this.host, sv as Record<string, unknown>);
    if (m["bye"] === 1) {
      this.leftAt ??= this.now;
      this.byes |= 1 << this.host;
    }
    // What the host has confirmed counts even from a picture that arrived out of order.
    const a = Array.isArray(m["a"]) ? m["a"][this.seat] : undefined;
    if (int(a))
      while (this.pend.length && this.pend[0]![0] <= a) {
        // How long a press takes to come back confirmed: what this phone's own man is led by on its own screen.
        const took = this.now - this.pend.shift()![5];
        if (took < PARK_NET.pressLife) this.tally.pressed(took);
        if (took < PARK_NET.pressLife)
          this.copy.lag?.((this.lag = this.lag < 0 ? took : this.lag * 0.8 + took * 0.2));
      }
    if (int(m["w"])) this.who = m["w"];
    if (int(m["g"]) && m["bye"] !== 1) this.byes = m["g"];
    if (int(m["n"])) this.met |= m["n"];
    const base = isId(m["b"]) ? m["b"] : null;
    if (this.held && this.held.id[0] < this.round && newer(this.held.id, base)) this.offer();
    if (k <= this.lastK) return;
    if (m["bye"] !== 1) this.leftAt = null;
    this.lastK = k;
    this.slowHeard = m["c"] === 1;
    if (this.firstPicture < 0) this.firstPicture = this.now;
    this.copy.apply(m["p"]);
    const e0 = m["e0"];
    const ev = m["e"];
    if (int(e0) && Array.isArray(ev)) {
      // A phone that has only just arrived doesn't want the sounds of what it missed.
      if (this.lastEv < 0) this.lastEv = e0 + ev.length - 1;
      for (let i = 0; i < ev.length; i++) {
        if (e0 + i <= this.lastEv) continue;
        this.lastEv = e0 + i;
        this.copy.happened(ev[i]);
      }
    }
    const sc = m["sc"];
    if (Array.isArray(sc) && int(sc[0]) && int(sc[1])) {
      if (sc[0] < this.top[0] || sc[1] < this.top[1]) this.disputed = true;
      else this.top = [sc[0], sc[1]];
      this.score = [sc[0], sc[1]];
    }
    if (m["o"] === 1) this.isOver = true;
  }

  // ── host ───────────────────────────────────────────────────────────────────

  private becomeHost() {
    this.role = "host";
    this.claimAt = null;
    this.since = this.now;
    this.pend = [];
    this.own = [];
    this.acc = 0;
    this.evBase = Math.max(0, this.lastEv);
    for (const s of this.line) {
      if (s === this.seat) continue;
      this.wire.join(this.up(s), (m) => this.hearUp(s, m));
      this.got[s] = 0;
      this.newest[s] = 0;
      this.behind[s] = [];
      this.evAck[s] = -1;
      this.svAck[s] = null;
      this.heard[s] = this.now;
      this.followAt[s] = -1e9;
      // Everybody is given the time it takes to notice the change, except the phone that just went quiet.
      this.present[s] = s !== this.wasHost;
    }
    this.load();
  }

  /** Start the game from the newest save this phone holds (or from the beginning). */
  private load() {
    this.game = this.kit.game(this.held?.d ?? null);
    this.base = this.held?.id ?? null;
    for (const s of this.line) this.game.seat(s, s === this.seat || this.present[s] === true);
    this.game.stick(this.seat, this.stickNow[0] / 127, this.stickNow[1] / 127);
    this.points = -1;
    this.finalSaved = false;
    this.saveDue = true;
    this.picDue = true;
    // This phone's own screen draws the copy too (types.ts `look`): it starts again with the new game.
    this.eyeEv = 0;
    this.copy.steer?.(0, 0);
    this.copy.reset?.();
    // Presses are numbered against the pictures of the game they were made on.
    for (const s of this.line) {
      this.newest[s] = 0;
      this.behind[s] = [];
    }
  }

  private eyeEv = 0;
  /** When this host's game ended, or -1. */
  private overAt = -1;
  /** The host's own screen: the same copy every other phone draws, fed straight from the game, with nothing in between. */
  private show(dt: number) {
    const game = this.game;
    if (!game?.look) return;
    this.copy.apply(game.look());
    for (; this.eyeEv < game.events.length; this.eyeEv++)
      this.copy.happened(game.events[this.eyeEv]);
    this.copy.ease(dt);
  }

  private hostTick(dt: number) {
    const game = this.game;
    if (!game) return;
    const now = this.now;
    this.acc += dt;
    let n = 0;
    while (this.acc >= STEP && n++ < 6) {
      this.acc -= STEP;
      if (game.over()) break;
      while (this.own.length && this.own[0]!.n <= game.n) {
        const o = this.own.shift()!;
        if (o.p) game.press(this.seat, o.p, this.hold);
        else game.stick(this.seat, o.x / 127, o.y / 127);
      }
      game.step();
      const slow = game.n - this.woke > 30 && game.calm?.() === true;
      this.slowPic = slow;
      // Something urgent goes at once only while there is room under the limit for the ones that follow. Sent past that,
      // it fills the second, and then nothing at all goes for up to half of it: a freeze on every other phone.
      const calmly =
        now - this.picAt >= 1000 / PARK_NET.perSecond ||
        this.sends.filter((t) => now - t < 1000).length < PARK_NET.perSecond - 3;
      if (game.n - this.picN >= (slow ? this.every * 4 : this.every) || (calmly && game.urgent?.()))
        this.picDue = true;
    }
    if (this.acc > STEP) this.acc = 0;

    const sc = game.score();
    this.score = sc;
    const over = game.over();
    this.isOver = over;
    // A basket is saved the moment it counts, and so is the end.
    if (sc[0] + sc[1] !== this.points) {
      this.points = sc[0] + sc[1];
      this.saveDue = true;
    }
    if (over && !this.finalSaved) {
      this.finalSaved = true;
      this.saveDue = true;
    }
    if (!over && now - this.savedAt >= PARK_NET.saveEvery) this.saveDue = true;

    // Who is still there.
    for (const s of this.line) {
      if (s === this.seat) continue;
      if (this.present[s] && now - this.heard[s]! > PARK_NET.seatQuiet) {
        this.present[s] = false;
        game.seat(s, false);
      }
    }

    // A save goes out inside the next picture, and again until every phone that is here has it.
    if (this.saveDue) {
      this.saveDue = false;
      this.savedAt = now;
      this.current = { id: [this.round, ++this.saveNo], d: game.save() };
      this.held = this.current;
      this.keep?.(this.current);
      this.saveOut = true;
    } else if (
      this.current &&
      now - this.saveSentAt >= PARK_NET.again &&
      this.line.some(
        (s) => s !== this.seat && this.present[s] && newer(this.current!.id, this.svAck[s]),
      )
    )
      this.saveOut = true;
    if (this.saveOut) this.picDue = true;

    // The end is said quickly at first (a lost one would leave the others looking at a still last play), then now and then.
    if (over && this.overAt < 0) this.overAt = now;
    if (over ? now - this.picAt >= (now - this.overAt < 1500 ? 120 : 500) : this.picDue)
      this.sayPicture();
  }

  private sayPicture(bye = false) {
    const game = this.game!;
    if (!bye && !this.room()) return;
    this.picDue = false;
    this.picAt = this.now;
    this.picN = game.n;
    const save = this.saveOut || bye ? this.current : null;
    if (save) {
      this.saveOut = false;
      this.saveSentAt = this.now;
    }
    const last = this.evBase + game.events.length;
    // Everything a phone that is here hasn't confirmed, but never more than the last forty.
    let from = last;
    let w = 1 << this.seat;
    for (const s of this.line) {
      if (s === this.seat || !this.present[s]) continue;
      w |= 1 << s;
      if (this.evAck[s]! >= 0) from = Math.min(from, this.evAck[s]!);
    }
    from = Math.max(from, last - 40, this.evBase);
    const sc = game.score();
    this.send(this.main, {
      y: "P",
      t: this.round,
      h: this.seat,
      k: game.n,
      p: game.picture(),
      a: Array.from({ length: MOST_SEATS }, (_, s) => this.got[s] ?? 0),
      e0: from + 1,
      e: game.events.slice(from - this.evBase),
      b: this.base,
      w,
      g: this.byes & ~(1 << this.seat),
      n: this.met | (1 << this.seat),
      f: this.following(),
      sc,
      o: game.over() ? 1 : 0,
      ...(this.slowPic ? { c: 1 } : {}),
      ...(save ? { s: save } : {}),
      ...(bye ? { bye: 1 } : {}),
    });
  }

  /**
   * How late a press really is, from the picture he says he was looking at. A phone can't go back to an older picture
   * than one it has already answered, can't be ahead of the game, and can't suddenly be far further behind than it has
   * just been: a claim like that is cut down to what is possible, so the press still counts, for now and not for then.
   * (The same rule as today's two-phone game, kept per seat.)
   */
  private believe(seat: number, k: number): number {
    const n = this.game!.n;
    if (k < 0) return 0;
    const at = Math.min(n, Math.max(k, this.newest[seat] ?? 0));
    this.newest[seat] = at;
    const b = this.behind[seat]!;
    const usual = b.length ? Math.min(...b) : this.maxLate;
    const late = Math.min(n - at, usual + this.every + 10, this.maxLate);
    b.push(n - at);
    if (b.length > 12) b.shift();
    return late;
  }

  private hearUp(seat: number, raw: unknown) {
    const game = this.game;
    if (this.closed || this.role !== "host" || !game || !raw || typeof raw !== "object") return;
    const m = raw as Record<string, unknown>;
    if (m["y"] !== "U" || m["s"] !== seat || !int(m["t"]) || m["t"] > this.round) return;
    // A phone that has no picture of this game yet gets one now.
    // And so does one whose slow picture never came.
    if (m["t"] !== this.round || m["k"] === -1 || m["q"] === 1) this.picDue = true;
    // Still following an earlier host: not this game's player until it has seen this one.
    if (m["t"] !== this.round) return;
    // Somebody follows this phone's game: the maker's counts again.
    if (this.seat === this.line[0] && !this.hidden) this.steady = true;
    const no = int(m["n"]) ? m["n"] : null;
    if (m["bye"] === 1) {
      // His app went to the background: the computer has his man from now, not two seconds from now.
      if (no !== null) (this.byeNo[seat] = Math.max(this.byeNo[seat] ?? -1, no)), (this.byeAt[seat] = this.now);
      this.byes |= 1 << seat;
      this.followAt[seat] = -1e9;
      if (this.present[seat]) {
        this.present[seat] = false;
        game.seat(seat, false);
      }
      return;
    }
    // Sent before his goodbye and overtaken by it on the way: he is not back. (Only for a moment after it: a page that was loaded anew counts from one again.)
    if (no !== null && no <= (this.byeNo[seat] ?? -1) && this.now - (this.byeAt[seat] ?? -1e9) < PARK_NET.byeHolds) return;
    this.heard[seat] = this.now;
    this.met |= 1 << seat;
    this.byes &= ~(1 << seat);
    this.followAt[seat] = this.now;
    if (!this.present[seat]) {
      this.present[seat] = true;
      game.seat(seat, true);
    }
    if (int(m["e"])) this.evAck[seat] = Math.max(this.evAck[seat] ?? -1, m["e"]);
    if (isId(m["sv"]) && newer(m["sv"], this.svAck[seat])) this.svAck[seat] = m["sv"];
    if (game.over()) return;
    const st = m["st"];
    if (Array.isArray(st) && int(st[0]) && int(st[1]))
      game.stick(
        seat,
        Math.max(-1, Math.min(1, st[0] / 127)),
        Math.max(-1, Math.min(1, st[1] / 127)),
      );
    const b = m["b"];
    if (!Array.isArray(b)) return;
    for (const p of b.slice(0, 12)) {
      if (
        !Array.isArray(p) ||
        p.length !== 5 ||
        !p.every((x) => typeof x === "number" && Number.isFinite(x))
      )
        continue;
      const [id, code, a, c, k] = p as [number, number, number, number, number];
      if (!Number.isInteger(id) || id <= this.got[seat]!) continue;
      this.got[seat] = id;
      game.press(seat, [code, a, c], this.believe(seat, Math.round(k)));
      // He is waiting to see it count: no slow pictures now, even at a dead ball.
      this.woke = game.n;
    }
  }
}
