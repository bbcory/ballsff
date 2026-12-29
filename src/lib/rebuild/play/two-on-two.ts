/**
 * TWO ON TWO at the Lot (BB Players/FREE-FOOTBALL.md, Cory's words at its end): a real quarterback, two receivers, two corners. One down of it.
 *
 *  GETTING OPEN earns the ball. He takes the snap, drops back, looks at one man and then at the other, and throws to whoever has shaken his corner. The person is one of the two;
 *  he may leave the way that was drawn for him from the first step. Nobody rushes, but he won't hold it for ever.
 *  THE BALL and THE RUN are the practice's (air.ts, air-practice.ts), whoever it goes to: the man it is for and his corner play it. The other one can get in the way of whoever
 *  is after the man with the ball.
 *
 * Later the person can be somebody else here: `me` is only the man on the thumb, and what the quarterback does is all in `passer`.
 */
import type { Rng } from "@/lib/games/rng";
import { LEAP, legs, leap, setFeel, throwBall, topOf, type Man } from "./air";
import { AirPractice, COVER, faces, manOf, RUNS, TALL, toward } from "./air-practice";
import { CornerHead, HEAD } from "./corner-head";
import { FIELD_W, type Play } from "./design";
import type { Feel } from "./feel";
import type { Ent, PlayOptions } from "./sim";

/** What the quarterback is doing: read by the pictures (the times in it are agreed with them). */
export interface Passer {
  who: string;
  does: "waits" | "snap" | "drop" | "stands" | "winds" | "threw" | "runs" | "down";
  /** `sim.t` as that began. */
  since: number;
  /** The man he has his eyes on, since when. */
  looks: string | null;
  looksSince: number;
  /** Set 0.45 s before the ball leaves his hand (`at`). Then it happens. */
  throws: { at: number; to: string; high: boolean } | null;
  fakes: { at: number; to: string } | null;
  /** The person throws (you-throw.ts): he slips a rusher, to which side of the field; he is hit, as he throws or with the ball. */
  slips?: { at: number; by: string; way: -1 | 1; clean: boolean } | null;
  hit?: { at: number; by: string } | null;
  /** Nobody is open: his arms out. */
  begs: boolean;
  /** The receivers who are open just now. */
  open: readonly string[];
}
export const TWO = {
  snap: 0.27, drop: 0.9, from: -5, to: -9, winds: 0.45,
  /** So long he looks at one man at least and at most before he goes to the other; his head needs `turns` to get there. */
  looks: [0.55, 0.8], turns: 0.25,
  /** The first throw may be on its way so long after the snap; with nobody open he gets rid of it at this time. */
  first: 1.35, late: 3.6,
  /** He sees what was so long ago (seconds). */
  sees: 0.15,
  /** Open for at least so long, not just as his corner blinked. */
  holds: 0.22,
  /** Open: so many yards between him and his corner, as they will be in a moment. Less than `tight`: covered. Later in the down he takes a little less. */
  open: 2.7, tight: 1.9, /** At the end of his patience he puts it up for a man with at least so much: a jump ball. */ last: 0.7, settles: 0.35,
  /** A ball's way: so many yards a second, and so long in the air at least and at most. */
  pace: 19, air: [0.75, 1.9],
  /** How far off his throws are (yards, and more for every yard). */
  wild: [0.22, 0.018],
  /** A corner whom the other receiver is in the way of: this near. */
  blocks: 1.55,
  /** And for no longer than this in one run (seconds). */
  blocked: 0.7,
  /** The corners (level 0 and 1): how late they see what their man does, how much of his running they read ahead, how fast they are beside him; and where they stay: so far up the field of him, so far inside. */
  corner: { late: [0.3, 0.18], read: [0.9, 1], runs: [0.97, 1.02], over: 1.3, inside: 0.5 },
  /** The corner the ball wasn't for is the last man: he falls back so far behind where it comes down, and then comes at him from the front. A hard cut this near to him leaves him standing for so long. */
  last2: { deep: 6, ahead: 2.5, cut: 3.4, loses: 0.6 },
  /** Behind the line or beside it nobody throws to him: so much less open. */
  short: { y: 3, less: 1.6 },
  /** Farther than this from the passer it has to be clearer, so much for every yard. */
  far: { from: 14, less: 0.09 },
  /** After the break they know him: from here on (seconds) they see it so much sooner. */
  knows: { from: 2, times: 0.4 },
  /** The mate's corner is a little slower to see it: his way is one he has run before. */
  mates: 1.6,
  /** Nor to one who isn't going anywhere (a share of his full speed), unless he is standing free and looks back. */
  idle: { under: 0.45, less: 0.9 },
} as const;

/**
 * How quick he is with it. Somebody covers against him: as TWO says, his eyes give him away. He throws TO somebody (Cory, Dec 27: "the qb was terrible so i didnt get good looks"): he sees an open man
 * within two tenths, out of the corner of his eye too, and turns to him as he winds up; covered, he goes to the other one sooner. `sure`: so much more than open (yards), so that he still is as the ball leaves. `knows`: the corners don't get quicker with him later in the down
 * (TWO.knows). `sooner`: his first ball may come so much earlier.
 */
const EYES = {
  read: { sees: TWO.sees, holds: TWO.holds, turns: TWO.turns, looks: TWO.looks as readonly [number, number], winds: TWO.winds, glance: false, sooner: 0, sure: 0, knows: TWO.knows.times as number },
  sharp: { sees: 0.07, holds: 0.08, turns: 0.18, looks: [0.4, 0.6] as readonly [number, number], winds: 0.28, glance: true, sooner: 0.25, sure: 0.9, knows: 1 },
} as const;
export const SHARP = EYES.sharp;
/**
 * What a pair of corners does, all of it to be seen from where he stands (who they are: lib/park/football/two/pairs.ts). Never his timing, never the throw. `starts`: how far off him
 * they line up. `over`: how far up the field of him they stay. `late`: how late they see a cut. `short`, `long`: how late they go for the ball, one that comes down within `SHORT` yards
 * of the line and any other. `deep`: how far behind the ball the second one waits. `blocked`: how long the mate holds one up. (`late`, `short`, `long`: 1 is as it always was.)
 */
export interface Corners {
  starts: number;
  over: number;
  late: number;
  short: number;
  long: number;
  deep: number;
  blocked: number;
  /** Against them the passer throws it to a man who is so much less open (yards): it is decided at the catch, not by never getting a ball. */
  trusts?: number;
  /** Once it is caught: a cut costs them so much of the usual time, and they come so many times as fast. */
  recovers?: number;
  chases?: number;
  /** How often the one on the person goes for the first step he sees (0 to 1): corner-head.ts, where it is switched on (park/football/two/bites.ts). */
  believes?: number;
  /** And how hard he goes for it (a share of his full speed): one who only half goes is beaten by a plain cut as well. */
  goes?: number;
  /** How often he looks to the person first (0 to 1; not said: as often as to the mate). */
  looks?: number;
}
const PLAIN: Corners = { starts: 3.6, over: 1.3, late: 1, short: 1, long: 1, deep: 6, blocked: 0.7 };
const SHORT = 12;
/** They walk in from so far up the field, so fast (yards, yards a second). */
const WALKS = { from: 15, pace: 7.5 };

/** Who throws. Each has his own way, to be felt at the first ball; none of them is the better one. */
export type Arm = "calm" | "loud" | "old" | "young";
export interface Throws {
  /** Open for him: so many yards. What he still tries at the end of his patience, and when that is (seconds). */
  open: number;
  last: number;
  late: number;
  /** The first ball leaves at the earliest (seconds after the snap), and how far back he is by then (0 to 1). */
  first: number;
  back: number;
  /** The ball: yards a second, seconds more for a flat and for a high one, the least and the most in the air. */
  pace: number;
  /** So much harder to a man who gets free where the field ends, with the corner who thinks (measured: the others are no better with it, the hard thrower worse). */
  fires?: number;
  flat: number;
  high: number;
  air: readonly [number, number];
  /** So many times as far off as Deuce's. */
  wild: number;
  /** High ones, to be jumped for: as it comes (0), always (1). */
  lobs: 0 | 1;
}
export const ARMS: Readonly<Record<Arm, Throws>> = {
  // Waits for the open man.
  calm: { open: TWO.open, last: TWO.last, late: TWO.late, first: TWO.first, back: 0.75, pace: TWO.pace, fires: 1.4, flat: 0.12, high: 0.42, air: [TWO.air[0], 1.7], wild: 1, lobs: 0 },
  // Hard and flat, there at once.
  loud: { open: 2.9, last: 0.7, late: 3.6, first: 1.35, back: 0.75, pace: 30, flat: 0.05, high: 0.12, air: [0.5, 1.15], wild: 1.4, lobs: 0 },
  // High and soft, it hangs; he takes his time.
  old: { open: 2.4, last: 0.5, late: 3.9, first: 1.65, back: 0.85, pace: 19, flat: 0.8, high: 0.8, air: [1.4, 2.3], wild: 0.5, lobs: 1 },
  // Gone before anybody has looked, covered or not.
  young: { open: 0.7, last: 0, late: 1.9, first: 1.1, back: 0.35, pace: 21, flat: 0.1, high: 0.36, air: [0.7, 1.8], wild: 2.2, lobs: 0 },
};

/** Where a receiver runs: yards to his own side line (minus: to the middle) and up the field from where he lined up. */
export type Way = readonly (readonly [number, number])[];
/** Two ways that make room for each other: the person's, and his mate's on the other side. */
export const WAYS: readonly { you: Way; mate: Way }[] = [
  { you: [[0, 7], [-9, 11], [-15, 14]], mate: [[0, 12], [2, 30]] },
  { you: [[0, 11], [7, 12]], mate: [[0, 9], [-6, 20], [-8, 30]] },
  { you: [[0, 10], [-7, 22], [-9, 32]], mate: [[0, 9], [6, 10]] },
  { you: [[0, 12], [1, 9]], mate: [[0, 13], [1, 30]] },
  { you: [[0, 13], [2, 32]], mate: [[0, 6], [-12, 8]] },
  { you: [[0, 4], [-14, 7]], mate: [[0, 10], [5, 22], [6, 30]] },
];
interface Seen { t: number; x: number; y: number; vx: number; vy: number }

export class TwoOnTwo extends AirPractice {
  mate: Man;
  cb1: Man;
  cb2: Man;
  readonly passer: Passer;
  /** What these two do. */
  protected how: Corners = PLAIN;
  private walks = false;
  /** Who throws. (May be said until the ball is gone.) */
  arm: Arm = "calm";
  /** How long this ball is in the air (seconds). */
  flew = 0;
  /** The ways of this down, on the field. The person's is only a suggestion. */
  readonly ways: { you: [number, number][]; mate: [number, number][] };
  /** Seconds the men stand there before the snap (the screen waits so long). */
  breath = 0.8;
  /** He throws it where nobody is. */
  thrownAway = false;
  /** As he made up his mind: how far each man was from his corner (yards, as he saw it). For the counting. */
  chose: { to: string; you: number; mate: number } | null = null;
  protected readonly legsOf: [Man, Man];
  private mateLeg = 0;
  protected film: { you: number; mate: number }[] = [];
  private paste: Seen[] = [];
  private readonly coin: number;
  private get first(): "you" | "mate" {
    return this.coin < (this.how.looks ?? 0.5) ? "you" : "mate";
  }
  private lookFor = 0;
  private mateCuts = -9;
  private mateTo = 1;
  /** Until when the last man stands there, beaten by a cut; and the move it was. */
  protected stands = -9;
  protected sawMove: unknown = null;
  private mateLeaps = Infinity;
  private readonly held2: Record<string, number> = {};
  private answered = 0;

  constructor(o: Omit<PlayOptions, "play" | "look"> & { play: Play }, way: number, side: -1 | 1, level: number, far: number) {
    super(o, "covered", "short", side, level, { left: 0, right: FIELD_W, far });
    const rng = this.o.rng!, me = this.me, cb = this.cb!, W = WAYS[((way % WAYS.length) + WAYS.length) % WAYS.length]!;
    const of = (role: string, s: "o" | "d", but: string[]) => this.everybody.find((e) => e.side === s && e.role === role && !but.includes(e.id)) ?? this.everybody.find((e) => e.side === s && !but.includes(e.id) && /^(WR|SLOT|TE|RB|CB|NB|S|FS|SS)/.test(e.role)) ?? this.everybody.find((e) => e.side === s && !but.includes(e.id))!;
    const mateE = of("WR2", "o", [this.qb.id, me.id]), cbE = of("CB2", "d", [cb.id]);
    this.mate = manOf(mateE);
    this.cb1 = cb;
    this.cb2 = manOf(cbE);
    this.cb2.plain = true;
    this.legsOf = [this.mate, this.cb2];
    this.corners.length = 0;
    this.corners.push(this.cb1, this.cb2);
    Object.assign(this.cb2, { edge: cb.edge, hands: cb.hands, fights: cb.fights });
    const put = (e: Ent, m: Man | null, x: number, y: number, dir: number) => {
      Object.assign(e, { x, y, sx: x, sy: y, dir, vx: 0, vy: 0, pose: "set" });
      if (m) Object.assign(m, { x, y, dir, vx: 0, vy: 0 });
    };
    const mid = FIELD_W / 2, x1 = mid + side * 11.5, x2 = mid - side * 11.5;
    put(this.qb, null, mid, TWO.from, 0);
    put(this.byId.get(me.id)!, me, x1, 0, 0), put(this.byId.get(cb.id)!, cb, x1 - side * 0.6, 3.6, Math.PI);
    put(mateE, this.mate, x2, 0, 0), put(cbE, this.cb2, x2 + side * 0.6, 3.6, Math.PI);
    const self = this as unknown as { ents: Ent[]; skill: Ent[]; targets: Ent[] }, all = [this.qb, this.byId.get(me.id)!, mateE, this.byId.get(cb.id)!, cbE];
    self.ents = all;
    self.skill = self.targets = [all[1]!, mateE];
    this.byId = new Map(all.map((e) => [e.id, e]));
    this.free.men = [me, cb];
    // (Near the end zone the ways are shorter, and never past its end.)
    const deep = this.goal + 7, k = Math.min(1, Math.max(0.45, deep / 30)), on = (w: Way, x: number, s: number): [number, number][] => [[x, 0], ...w.map(([a, b]) => [Math.max(2, Math.min(FIELD_W - 2, x + a * s)), Math.min(deep, b * k)] as [number, number])];
    this.ways = { you: on(W.you, x1, side), mate: on(W.mate, x2, -side) };
    this.coin = rng.next();
    this.throwAt0 = Infinity;
    this.passer = { who: this.qb.id, does: "waits", since: 0, looks: null, looksSince: 0, throws: null, fakes: null, begs: false, open: [] };
  }
  protected override get recovers() {
    return this.how.recovers ?? 1;
  }
  protected override get chasesBy() {
    return this.how.chases ?? 1;
  }
  override get feel(): Feel {
    return this.free.feel ?? "A";
  }
  override set feel(f: Feel) {
    setFeel(this.free, [this.me, this.first1, this.mate, ...this.corners], f);
  }
  /** Before the snap: against these. `walk`: they come in, the men before them have gone. */
  against(how: Corners, walk: boolean) {
    if (this.phase !== "pre") return;
    this.how = how;
    this.walks = walk;
    for (const c of this.corners) this.puts(c, how.starts + (walk ? WALKS.from : 0));
  }
  private puts(c: Man, y: number, vy = 0) {
    [c.y, c.vy] = [y, vy];
    Object.assign(this.byId.get(c.id)!, { y, sy: this.how.starts, vy, pose: vy ? "run" : "set" });
  }
  override snap() {
    if (this.phase === "pre" && this.walks) for (const c of this.corners) this.puts(c, this.how.starts);
    this.walks = false;
    super.snap();
  }
  /** He still has it (or it isn't snapped yet). */
  get gone0() {
    return this.gone < 0;
  }
  /** Whom the ball is for, from his wind-up on. */
  get forWhom(): Man {
    return this.gone < 0 ? (this.passer.throws?.to === this.mate.id ? this.mate : this.first1) : this.wr;
  }
  /** The passer would throw to him now: as HE sees it, so that what is shown of it never lies. */
  get seesMe() {
    return this.gone0 && this.passer.open.includes(this.me.id);
  }
  /** Any man of theirs runs on with it. */
  protected override runsWith(by: Man) {
    if (by.side !== "o" || this.feel === "A") return false;
    if (by !== this.wr) this.takes2(by);
    return true;
  }
  /** The receiver on the first side: the person, unless he is somebody else (you-cover.ts). */
  protected get first1(): Man {
    return this.me;
  }
  /** Whose ball it is from now on: he, and the corner nearest to him. */
  protected takes2(m: Man) {
    const was = this.past, c = m === this.mate ? this.cb2 : this.cb1;
    if (m === this.wr) return;
    this.past = this.paste;
    this.paste = was;
    this.wr = m;
    this.cb = c;
    this.free.men = [m, c];
    [this.legsOf[0], this.legsOf[1]] = m === this.mate ? [this.first1, this.cb1] : [this.mate, this.cb2];
  }
  /** How open a man is, as it will be in a moment: yards from his corner; less if that one is between him and the passer, or where he is going. */
  freeBy(m: Man): number {
    const c = m === this.mate ? this.cb2 : this.cb1, s = 0.35, dx = c.x + c.vx * s - m.x - m.vx * s, dy = c.y + c.vy * s - m.y - m.vy * s, now = Math.hypot(c.x - m.x, c.y - m.y), v = Math.hypot(m.vx, m.vy);
    const ahead = v > 2 ? ((c.x - m.x) * m.vx + (c.y - m.y) * m.vy) / v : c.y - m.y < 0 ? 0.6 : 0;
    const low = (m.y < TWO.short.y ? TWO.short.less : 0) + (v < TWO.idle.under * m.top ? TWO.idle.less : 0) + Math.max(0, m.y - this.qb.y - TWO.far.from) * TWO.far.less;
    return -low + Math.min(now + 0.6, now * 0.4 + Math.hypot(dx, dy) * 0.6) - Math.max(0, Math.min(1.2, ahead * 0.5));
  }
  protected quarterback(dt: number) {
    const p = this.passer, e = this.qb, t = this.t, does = (d: Passer["does"]) => p.does !== d && ((p.does = d), (p.since = t));
    this.film.push({ you: this.freeBy(this.first1), mate: this.freeBy(this.mate) });
    const E = this.me.side === "o" ? EYES.sharp : EYES.read;
    const look = (id: string) => p.looks !== id && ((p.looks = id), (p.looksSince = t), (this.lookFor = E.looks[0] + this.o.rng!.next() * (E.looks[1] - E.looks[0])));
    const till = Math.max(1, this.film.length - Math.round(E.sees * 60)), film = this.film.slice(Math.max(0, till - Math.round(E.holds * 60)), till), now9 = this.film[this.film.length - 1]!, was9 = this.film[Math.max(0, this.film.length - 9)]!,
      // (How open he will be as the ball leaves: he sees him getting free, and he sees a corner closing.)
      soon = (k: "you" | "mate") => { const a = Math.min(...film.map((q) => q[k])); return E.glance ? Math.min(now9[k], now9[k] + ((now9[k] - was9[k]) / 0.133) * E.winds * 0.8) - E.sure : a; },
      saw = { you: soon("you"), mate: soon("mate") }, A = ARMS[this.arm], trusts = this.how.trusts ?? 0, opens = Math.max(0.6, A.open - trusts), need = opens - Math.max(0, t - 2.4) * TWO.settles;
    p.open = [...(saw.you > opens ? [this.first1.id] : []), ...(saw.mate > opens ? [this.mate.id] : [])];
    // His feet: three steps back, then he stands and shuffles.
    const u = Math.max(0, Math.min(1, (t - TWO.snap) / TWO.drop)), back = TWO.from + (TWO.to - TWO.from) * (1 - (1 - u) ** 1.6), vy = (back - e.y) / dt;
    if (this.gone < 0) {
      [e.vx, e.vy, e.y] = [0, vy, back];
      const at = p.looks === this.mate.id ? this.mate : this.first1;
      if (p.looks) e.dir = faces(e.dir, Math.atan2(at.x - e.x, at.y - e.y), dt * 0.6);
      e.pose = u > 0 && u < 1 ? "run" : "set";
    } else {
      [e.vx, e.vy] = [0, 0];
      if (t - this.gone > 0.55) e.pose = "set";
      return void does("threw");
    }
    if (t < TWO.snap) return void does("snap");
    if (!p.throws) does(u < 1 ? "drop" : "stands");
    if (t > TWO.snap + 0.2) look(p.looks ?? (this.first === "you" ? this.first1.id : this.mate.id));
    if (p.throws) {
      does("winds");
      if (t >= p.throws.at - 1e-6) this.toss();
      return;
    }
    if (!p.looks) return;
    const you = p.looks === this.first1.id, his = you ? saw.you : saw.mate, other = you ? saw.mate : saw.you, since = t - p.looksSince;
    p.begs = t > A.late - 0.6 && Math.max(his, other) < need;
    const goes = (to: Man) => {
      p.throws = { at: t + E.winds, to: to.id, high: this.highFor(to) };
      p.begs = false;
      this.chose = { to: to.id, you: saw.you, mate: saw.mate };
      does("winds");
    };
    const last = this.film[this.film.length - 1]!, still = (one: boolean) => !E.glance || (one ? last.you : last.mate) > need - 0.5;
    // (`still`: not on a mere promise.)
    const may = t + E.winds >= A.first - E.sooner && u >= A.back;
    // (The one he isn't looking at is open and this one isn't: to him, at once; his head is there before his arm is.)
    if (E.glance && may && since >= 0.12 && his <= need && other > need && still(!you)) {
      const to = you ? this.mate : this.first1;
      look(to.id);
      return goes(to);
    }
    if (since >= E.turns && may) {
      // (Both open: whoever is more so, if that is clear; he has the other one in the corner of his eye.)
      if (his > need && still(you) && !(other > his + 2 && since < this.lookFor)) return goes(you ? this.first1 : this.mate);
      if (t > A.late) {
        // Nobody: to the one who has at least a chance, or away with it.
        const best = saw.you >= saw.mate ? this.first1 : this.mate, g = Math.max(saw.you, saw.mate);
        if (g > A.last - trusts) return best.id === p.looks ? goes(best) : since >= E.looks[0] ? look(best.id) : undefined;
        // (To the side he is looking at.)
        this.thrownAway = true;
        return goes(you ? this.first1 : this.mate);
      }
    }
    if (since > this.lookFor) look(you ? this.mate.id : this.first1.id);
  }
  /** Over his corner, so that he has to go up for it? */
  protected highFor(m: Man) {
    const lobs = ARMS[this.arm].lobs;
    if (lobs > 0) return true;
    if (this.freeBy(m) < TWO.open) return true;
    const c = m === this.mate ? this.cb2 : this.cb1, v = Math.hypot(m.vx, m.vy), ahead = v > 2 ? ((c.x - m.x) * m.vx + (c.y - m.y) * m.vy) / v : 0;
    return this.freeBy(m) < TWO.open + 0.9 || ahead > 0.5 || m.y - this.qb.y > 26;
  }
  /** How this ball is thrown. (The person's own: you-throw.ts.) */
  protected throwsLike(): Throws {
    return ARMS[this.arm];
  }
  protected override toss() {
    const p = this.passer, w = this.free, m = p.throws!.to === this.mate.id ? this.mate : this.first1, e = this.qb, rng = this.o.rng!, from = { x: e.x + 0.3, y: e.y + 0.2, z: TALL * 0.95 };
    this.takes2(m);
    this.gone = this.t;
    e.pose = "throw";
    this.events.push("throw:touch");
    if (this.thrownAway) {
      const out = m.x > FIELD_W / 2 ? FIELD_W + 4 : -4;
      return void throwBall(w, from, { x: out, y: m.y + 4, z: 0.2 }, 1.5);
    }
    const A = this.throwsLike(), c = this.cb!, high = p.throws!.high, top = m.top * (this.feel === "C" ? 1.1 : 1), moving = Math.hypot(m.vx, m.vy);
    // Where he will be if he runs on as he does now; a man who stands or comes back gets it where he is.
    let air = 1, x = m.x, y = m.y, fires = 1;
    for (let i = 0; i < 4; i++) {
      air = Math.max(A.air[0], Math.min(A.air[1], Math.hypot(x - e.x, y - e.y) / (A.pace * fires) + (high ? A.high : A.flat)));
      const k = air * (moving > 2 ? (this.feel === "A" ? 0.94 : 0.88) : 0.25);
      [x, y] = [m.x + m.vx * k, m.y + m.vy * k];
      // (Free toward the sideline or the back line, with the corner who can be shaken: he runs out of field, so the ball is fired at the last spot inside. Led to where he would be out there it hung in
      // the air until the corner he had left five yards behind was back.)
      if (this.head && m === this.first1) {
        const inside = [Math.max(1.8, Math.min(FIELD_W - 1.8, x)), Math.min(y, this.room.far - 1.5)] as const;
        if (inside[0] !== x || inside[1] !== y) fires = A.fires ?? 1;
        [x, y] = inside;
      }
    }
    void top;
    const off = A.wild * (TWO.wild[0] + TWO.wild[1] * Math.hypot(x - e.x, y - e.y)), away = c.x > x ? -1 : 1;
    const to = {
      x: Math.max(1.8, Math.min(FIELD_W - 1.8, x + rng.normal() * off + away * (this.feel === "A" ? 0.3 : 1.0))),
      y: Math.max(w.near + 2, Math.min(this.room.far - 1.5, y + rng.normal() * off)),
      z: m.tall * (high ? topOf(m) + COVER.reach : 0.7),
    };
    this.flew = air;
    this.react *= to.y < SHORT ? this.how.short : this.how.long;
    throwBall(w, from, to, air);
    w.ball!.needs = high ? "jump" : "feet";
  }
  /** Everybody the base doesn't move: the quarterback, and the pair the ball isn't for. */
  protected override others(dt: number) {
    const w = this.free, [r, c] = this.legsOf, b = w.ball;
    this.paste.push({ t: this.t, x: r.x, y: r.y, vx: r.vx, vy: r.vy });
    if (this.paste.length > 90) this.paste.shift();
    this.quarterback(dt);
    // (He may have thrown just now: then the two pairs have changed places.)
    const [r1, c1] = this.legsOf;
    if (this.gone < 0) this.mateWay();
    else if (!this.end) {
      // The ball is in the air. The mate plays his own; or he runs to where he can help.
      if (this.wr === this.mate) this.mateGets();
      else this.helps(r1);
    } else {
      if (this.wr === this.mate) this.mateRuns();
      else this.helps(r1);
    }
    if (this.gone < 0) this.pair(r1, c1);
    else {
      const m = this.wr, spot = b && !this.end ? b.aim : { x: m.x + m.vx * 0.5, y: m.y + m.vy * 0.5 }, near = Math.hypot(spot.x - c1.x, spot.y - c1.y), runs = !!this.carry && !this.carry.over;
      // (Theirs who isn't on him: there, but not into the ball. After the catch he is after him too.)
      const Z = TWO.last2, away = Math.hypot(c1.x - m.x, c1.y - m.y), when = Math.min(1.3, away / 12), front = Math.min(this.goal + 1, m.y + Math.max(0, m.vy) * when + Math.min(Z.ahead, away * 0.4));
      const q = this.move;
      if (runs && q && q !== this.sawMove) (this.sawMove = q), (q.kind === "juke" || q.kind === "spin") && away < Z.cut && q.speed > 5 && this.me.side === "o" && this.beats(q, c1);
      if (c1 !== this.me) c1.stick = runs ? (this.t < this.stands ? [0, 0] : toward(c1, m.x + m.vx * when, away < 2.2 ? m.y + m.vy * 0.15 : front)) : !this.end ? (near > 3 || c1.y < spot.y + 2 ? toward(c1, spot.x + (near < 5 && c1.y < spot.y + 3 ? (c1.x < spot.x ? -5 : 5) : 0), Math.min(this.goal, spot.y + this.how.deep), 0.95) : [0, 0]) : [0, 0];
    }
    for (const m of [r1, c1]) {
      // (A press that came a moment too early is kept, as for the others.)
      if (m.wants && w.t - m.wants.at > LEAP.keeps) m.wants = null;
      if (!w.men.includes(m)) legs(w, m, dt);
      if (m.wants && !w.men.includes(m) && leap(w, m, m.wants.kind)) m.wants = null;
    }
    // A ball that pops up is anybody's: whoever of them is near is in it.
    if (b?.loose && !w.held && !w.dead) for (const m of [r1, c1]) if (!w.men.includes(m) && Math.hypot(b.x - m.x, b.y - m.y) < 4) (w.men = [...w.men, m]), (w.stale = true);
    this.inTheWay();
  }
  /** The last man is beaten by that cut: he stands, and it is told like every other one. */
  private beats(q: NonNullable<AirPractice["move"]>, c: Man) {
    this.stands = this.t + TWO.last2.loses;
    if (!q.won) this.sawMove = this.move = { ...q, foe: c.id, won: true };
    // (The step hands it on to `events`, with "air:" before it.)
    this.free.events.push(`cut:${this.wr.id}:${c.id}`);
  }
  /** How much later the mate's corner sees it. (Both alike when the person throws: you-throw.ts.) */
  protected get slower(): number {
    return TWO.mates;
  }
  /** The other pair's corner. */
  private pair(r: Man, c: Man) {
    if (c !== this.me) c.stick = this.shadows(r, c, this.paste);
  }
  /** What the one on the person makes of how he runs; null: he only shadows. And which drive it is: he remembers for so long. */
  private head: CornerHead | null = null;
  private drive9 = -1;
  private weight9: [number, number] = [0, 0];
  private dice9 = 1;
  /** Before the snap: the one on him thinks (park/football/two/bites.ts). `dice`: his luck of this down. */
  thinks(drive: number, dice: number) {
    [this.head, this.drive9, this.dice9] = [new CornerHead(), drive, dice];
  }
  /** A fake has had him, this down. */
  get fooled() {
    return !!this.head?.fooled;
  }
  override takes(was: AirPractice) {
    super.takes(was);
    if (this.head && was instanceof TwoOnTwo && was.head && was.drive9 === this.drive9) this.head.last = was.head.learnt;
  }
  protected override covers(m: Man) {
    const h = this.head;
    if (this.end || this.gone >= 0) {
      if (h && this.headOn) (this.headOn = false), delete this.cb1.rush, (this.cb1.yields = false);
      return super.covers(m);
    }
    m.stick = this.shadows(this.wr, m, this.past);
    if (!h || m !== this.cb1) return;
    // (He sees it as late as he sees everything.)
    const react = TWO.corner.late[0] * this.how.late * (h.waits ? HEAD.waiting : 1), was = this.past.find((p) => p.t >= this.t - react);
    if (was && h.sees(m, was, { t: this.t, level: this.level, react, quick: this.feel === "C", way: 1, inside: m.x < FIELD_W / 2 ? 1 : -1, weight: this.weight9, believes: { dice: this.dice9, often: this.how.believes ?? 1 }, goes: this.how.goes ?? 1 })) this.free.events.push(`cut:${this.wr.id}:${m.id}`);
    h.stumbles(m, this.t);
    this.weight9 = [m.stick[0], m.stick[1]];
  }
  private headOn = true;
  /** Where his man is, as he saw it a moment ago and reads it on; a little up the field of him and inside. A hard cut gets away from him, running on doesn't. */
  private shadows(r: Man, c: Man, past: readonly Seen[]): [number, number] {
    const K = TWO.corner, L = this.level, mix = (a: readonly number[]) => a[0]! + (a[1]! - a[0]!) * L, late = mix(K.late) * (this.t > TWO.knows.from ? (this.me === this.first1 ? EYES.sharp : EYES.read).knows : 1) * (r === this.mate ? this.slower : 1) * this.how.late, was = past.find((q) => q.t >= this.t - late) ?? past[0] ?? r, on = late * mix(K.read);
    const x = was.x + was.vx * on + (r.x < FIELD_W / 2 ? 1 : -1) * K.inside, y = was.y + was.vy * on + this.how.over, k = mix(K.runs);
    const dx = x + was.vx * 0.12 - c.x, dy = y + was.vy * 0.12 - c.y, d = Math.hypot(dx, dy);
    // (Never up to a man who hasn't started.)
    if (this.t < 0.5 && dy < 0) return [0, was.vy > 2 ? 0.3 : 0];
    return d < 0.15 ? [0, 0] : [(dx / d) * k * Math.min(1, d / 0.9), (dy / d) * k * Math.min(1, d / 0.9)];
  }
  /** The mate on his way; at its end he works away from his man and back toward the passer. */
  private mateWay() {
    this.mateLeg = this.goesWay(this.mate, this.ways.mate, this.mateLeg, this.cb2);
  }
  /** One of them on his way: gives back which leg of it he is on. */
  protected goesWay(m: Man, way: readonly (readonly [number, number])[], leg: number, c: Man): number {
    const to = way[Math.min(leg + 1, way.length - 1)]!, d = Math.hypot(to[0] - m.x, to[1] - m.y), k = 0.88 + 0.12 * this.level;
    if (leg < way.length - 1) {
      m.stick = [((to[0] - m.x) / (d || 1)) * k, ((to[1] - m.y) / (d || 1)) * k];
      return d < 0.9 ? leg + 1 : leg;
    }
    const away = m.x < 5 ? 1 : m.x > FIELD_W - 5 ? -1 : c.x > m.x ? -1 : 1, o = m === this.mate ? this.first1 : this.mate;
    // (Never over to the other one's side.)
    const over = (m.x - FIELD_W / 2) * (o.x - FIELD_W / 2) > 0 && Math.abs(m.x - o.x) < 9;
    m.stick = [(over ? Math.sign(m.x - o.x) || 1 : away) * 0.75 * k, m.y > 9 ? -0.45 * k : 0.1];
    return leg;
  }
  private mateGets() {
    const m = this.mate;
    if (this.t - this.gone > 0.2) this.plays(m, 0);
  }
  /** He has it: for the end zone, and a cut when the corner lunges, if he sees it in time. */
  private mateRuns() {
    const m = this.mate, w = this.free, c = this.cb!;
    if (!this.carry || this.carry.over) return void (m.stick = [0, 0]);
    const n = w.events.filter((e) => e.startsWith(`lunge:${c.id}`)).length;
    if (n > this.answered) (this.answered = n), this.o.rng!.next() < 0.1 + 0.2 * this.level && (this.low ? (this.mateLeaps = this.t + 0.28) : 1) && !this.low && ((this.mateCuts = this.t + 0.28), (this.mateTo = m.x < 8 ? 1 : m.x > FIELD_W - 8 ? -1 : c.x > m.x ? -1 : 1));
    const cuts = this.t >= this.mateCuts && this.t < this.mateCuts + 0.24, edge = m.x < 3 ? 0.35 : m.x > FIELD_W - 3 ? -0.35 : 0;
    if (this.t >= this.mateLeaps) (this.mateLeaps = Infinity), this.hurdles(m);
    m.stick = cuts ? [this.mateTo, 0.2] : [edge, 1];
  }
  /** Gets between the man with the ball and whoever is nearest to him. (The person does that himself.) */
  protected helps(m: Man) {
    if (m === this.me) return;
    // (While it is in the air he keeps away from where it comes down, up the field of it.)
    const b = this.free.ball;
    if (!this.end && b) {
      const side = m.x < b.aim.x ? -1 : 1;
      return void (m.stick = toward(m, Math.max(2, Math.min(FIELD_W - 2, b.aim.x + side * 5)), Math.min(this.goal + 3, b.aim.y + 6)));
    }
    const h = this.wr, c = [this.cb1, this.cb2].filter((x) => x.down <= 0).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y)).find((x) => x === this.cb2) ?? this.cb2;
    m.stick = this.end && !this.carry ? [0, 0] : this.carry?.over ? [0, 0] : toward(m, c.x + (h.x - c.x) * 0.3, c.y + (h.y - c.y) * 0.3 + 0.8);
  }
  /** Whoever is after the man with the ball and has the other receiver in his way doesn't get past him at full speed. */
  private inTheWay() {
    if (!this.carry || this.carry.over) return;
    const h = this.wr, o = h === this.first1 ? this.mate : this.first1;
    if (o.down > 0 || o.leap) return;
    for (const c of this.corners) {
      const d = Math.hypot(c.x - o.x, c.y - o.y), to = Math.hypot(h.x - c.x, h.y - c.y) || 1, front = ((o.x - c.x) * (h.x - c.x) + (o.y - c.y) * (h.y - c.y)) / to;
      if (d < TWO.blocks && front > -0.2 && (this.held2[c.id] = (this.held2[c.id] ?? 0) + 1 / 60) < this.how.blocked) c.slow = Math.max(c.slow, 0.12);
    }
  }
  override get ready() {
    if (this.end && this.end.kind !== "picked" && !this.carry) return this.t - this.endAt > 0.9 && super.ready;
    return super.ready && !this.mate.leap;
  }
  override step(dt = 1 / 60) {
    if (this.walks && this.phase === "pre") for (const c of this.corners) c.y - WALKS.pace * dt > this.how.starts ? this.puts(c, c.y - WALKS.pace * dt, -WALKS.pace) : this.puts(c, this.how.starts);
    super.step(dt);
    for (const m of new Set([this.me, this.first1, this.mate, ...this.corners])) {
      const e = this.byId.get(m.id)!;
      Object.assign(e, { x: m.x, y: m.y, vx: m.vx, vy: m.vy, dir: m.dir, pose: m.down > 0 ? "down" : Math.hypot(m.vx, m.vy) > 0.8 ? "run" : "set" });
    }
    if (this.gone < 0 && this.phase !== "pre") Object.assign(this.ball, { x: this.qb.x + 0.2, y: this.qb.y + 0.3, z: TALL * 0.55, held: this.t < TWO.snap ? null : this.qb.id });
    const k = this.t / TWO.snap;
    if (this.gone < 0 && k < 1) Object.assign(this.ball, { x: FIELD_W / 2, y: (TWO.from + 0.3) * k, z: 0.4 + (TALL * 0.55 - 0.4) * k, held: null });
    // The second one who is after him brings him down as well.
    const c = this.carry, m = this.wr, d = this.legsOf[1];
    if (c && !c.over && !m.leap && m.down <= 0 && this.t - c.at > 0.6 && !d.leap && d.down <= 0 && d.slow <= 0 && this.t >= this.stands && !(m.leap as unknown) && Math.hypot(d.x - m.x, d.y - m.y) < RUNS.grab) {
      [c.over, c.overAt] = ["tackled", this.t];
      for (const e of [`tackle:${m.id}:${d.id}`, `ran:${m.id}:tackled`]) this.free.events.push(e), this.events.push(`air:${e}`);
      for (const x of [m, d]) [x.stick, x.vx, x.vy] = [[0, 0], 0, 0];
    }
  }
}
