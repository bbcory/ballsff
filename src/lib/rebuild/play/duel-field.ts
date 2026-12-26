/**
 * Receiver against corner, for the man who throws. Pure.
 *
 * Every receiver's cut is already a small fight with the man on him (sim.ts `battle`): won, even, or jumped. This file makes that fight
 * something a passer can read and has to answer in time:
 *
 *  - a cut that is WON opens a window. A ball that leaves inside it is an open ball, whatever else is going on;
 *  - a beat after the window the corner is back: the same ball is one to fight for;
 *  - a corner has habits (one presses, one sits on the short cut, one baits, one is slow but never bites), given per man;
 *  - the free defender goes with the passer's eyes: a ball thrown to the man he has been staring at is one to fight for too.
 *    Look one way, throw the other.
 *
 * The sim calls four things here and nothing else: `lean` and `cut` inside `battle`, `ring` where it sets the rings a passer sees, `promise`
 * when the ball leaves. Switched on for one down with `sim.readBreaks(...)`; arcade only. Left off, nothing anywhere changes.
 */

/** What the passer sees on a receiver, the sim's own three: covered, one to fight for, open. */
type Ring = 0 | 1 | 2;

export const FIELD = {
  /** Seconds a won cut stays open: a plain win, a big one. Then the corner is back. */
  open: [0.7, 0.95] as const,
  /** A corner who baited him: the window he shows, and it is a lie after that. */
  bait: 0.26,
  /** Seconds after the window in which the same ball is a beat late. */
  late: 0.9,
  /** Seconds his eyes may rest on the man he throws to. Longer, and the free defender is there. */
  stare: 0.55,
  /** What a ball is worth (the sim's `promise`, a floor under the catch): in the window, a beat late or stared down, into a bait. */
  /** A green under a man in a zone lasts at least this long. */
  flicker: 0.4,
  worth: { open: 0.86, late: 0.45, bait: 0.12 },
  /**
   * And what it can be worth at most, with the chance the corner takes it: so that the window is needed. Covered and no window, a beat
   * late, stared down in the window, into a corner who has him or baited it. (Nothing for an open ball or a man nobody covers.)
   */
  lid: { covered: [0.4, 0.05], late: [0.55, 0.03], stared: [0.55, 0], lost: [0.15, 0.3] } as Record<string, readonly [number, number]>,
  /** A short cut and a deep one, in yards past the line. */
  short: 7,
  deep: 12,
  /** An early cut, in seconds after the snap. */
  early: 1.3,
};

/** One corner's way of playing it. Every number is added to the receiver's side of the cut (sim.ts BREAK: 0.4 wins it, 1.35 wins it big). */
export interface Habit {
  /** Every cut. */
  all?: number;
  /** A cut in the first FIELD.early seconds / after them. */
  early?: number;
  after?: number;
  /** A cut short of FIELD.short yards / past FIELD.deep. */
  short?: number;
  deep?: number;
  /** Of the cuts he loses, the share he meant to lose: the window closes at once and the ball is his. */
  bait?: number;
  /** Seconds more (or fewer) that a cut won on him stays open. */
  open?: number;
}
export const HABITS = {
  /** In his face at the line: hard to beat early, and gone once he is beaten. */
  press: { early: -0.6, after: 0.45, open: 0.15 },
  /** Everybody comes: nobody is left to help on the first cut, and after it there is no time. */
  rush: { early: 1.2, after: -0.4, open: -0.1 },
  /** Sits on the short cut and gives up the deep one. */
  sits: { short: -0.8, deep: 0.6 },
  /** Lets him think he is open. */
  baits: { all: -0.1, bait: 0.5 },
  /** Never bites on a cut, and can't run with a deep one. */
  slow: { all: -0.5, deep: 1.1, open: 0.1 },
} as const satisfies Record<string, Habit>;
export type HabitName = keyof typeof HABITS;

export interface FieldOptions {
  /** Added to the receiver's side of every cut on this down, whoever has him: how often a window opens at all. (Park's defense is set far
   *  sharper than the big game's, which without this would mean no cut is ever won.) */
  base?: number | undefined;
  /** By the defender's player id. A man without one plays it straight. */
  habits?: Readonly<Record<string, Habit | undefined>> | undefined;
}

/** How one receiver's last cut went, for the screen and for whoever is modeled at quarterback. */
export interface FieldCut {
  me: string;
  foe: string;
  /** When he cut. */
  at: number;
  /** 2 won big, 1 won, 0 even, -1 the corner jumped it. */
  grade: 2 | 1 | 0 | -1;
  /** The window: open from `at` until here (the same as `at` when there is none). */
  until: number;
  /** He was let go on purpose. */
  bait: boolean;
}

export class DuelField {
  /** Each receiver's last cut, by his id. */
  readonly cuts = new Map<string, FieldCut>();
  private eyes: string | null = null;
  private since = 0;
  /** A man nobody has man to man (a zone): a green once shown stays this long, so that it is never a flicker. */
  private held = new Map<string, number>();
  constructor(private o: FieldOptions = {}) {}

  /** What this corner's habit adds to the receiver's side of a cut, `depth` yards past the line at `t` seconds. */
  lean(foe: string, depth: number, t: number): number {
    const h = this.o.habits?.[foe];
    if (!h) return this.o.base ?? 0;
    return (this.o.base ?? 0) + (h.all ?? 0) + (t < FIELD.early ? (h.early ?? 0) : (h.after ?? 0)) + (depth < FIELD.short ? (h.short ?? 0) : depth > FIELD.deep ? (h.deep ?? 0) : 0);
  }
  /** A cut has been fought. `roll`: one number from the down's dice, 0 to 1. Gives back how long the window is open (0: there is none). */
  cut(me: string, foe: string, grade: 2 | 1 | 0 | -1, t: number, roll: number): number {
    const h = this.o.habits?.[foe];
    const bait = grade >= 1 && roll < (h?.bait ?? 0);
    const open = grade >= 1 ? (bait ? FIELD.bait : FIELD.open[grade === 2 ? 1 : 0] + (h?.open ?? 0)) : 0;
    this.cuts.set(me, { me, foe, at: t, grade, until: t + Math.max(0, open), bait });
    return Math.max(0, open);
  }
  private shut = new Set<string>();
  /** The cuts whose window has just closed, once each: the corner is back on him (and one who baited him is sitting on the ball). */
  closed(t: number, flying?: string | null): FieldCut[] {
    const out: FieldCut[] = [];
    for (const c of this.cuts.values()) {
      const key = `${c.me}:${c.at}`;
      // (A ball already on its way to him left in time: his man stays beaten until it is down.)
      if (c.grade >= 1 && t >= c.until && c.me !== flying && !this.shut.has(key)) (this.shut.add(key), out.push(c));
    }
    return out;
  }
  /** Where the passer is looking now. Call it as often as the rings are set. */
  see(eyes: string | null, t: number) {
    if (eyes !== this.eyes) [this.eyes, this.since] = [eyes, t];
  }
  /** Has he stared this man down? */
  stared(me: string, t: number): boolean {
    return this.eyes === me && t - this.since > FIELD.stare;
  }
  /** Where a receiver's fight stands: "open" in the window, "late" just after it, "lost" when the corner has him, else nothing to say. */
  says(me: string, t: number): "open" | "late" | "lost" | null {
    const c = this.cuts.get(me);
    if (!c) return null;
    if (c.grade >= 1) return t < c.until ? "open" : t < c.until + FIELD.late ? "late" : null;
    return c.grade < 0 && t < c.at + FIELD.late ? "lost" : null;
  }
  /**
   * The ring the passer sees on him (`was`: the ring the coverage alone gives; `manned`: a defender has him man to man).
   * A man with a corner on him is open in the window of a cut he won and at no other time: that is what there is to read.
   */
  ring(me: string, t: number, was: Ring, manned: boolean): Ring {
    const s = this.says(me, t);
    // (One truth: green is his. Stared down, the ball is only one to fight for, and the ring says so.)
    if (s === "open") return this.stared(me, t) ? 1 : 2;
    if (!manned && !s) {
      if (was === 2 && !((this.held.get(me) ?? -9) > t - FIELD.flicker)) this.held.set(me, t + FIELD.flicker);
      return was === 2 || (this.held.get(me) ?? -9) > t ? 2 : was;
    }
    return s === "lost" ? 0 : manned || s === "late" ? (Math.min(was, 1) as Ring) : was;
  }
  /** The most a ball that leaves for him now can be worth, and how often the corner takes it instead: null when nothing holds it down. */
  lid(me: string, t: number, manned: boolean): readonly [number, number] | null {
    const c = this.cuts.get(me), s = this.says(me, t);
    if (s === "open") return this.stared(me, t) ? FIELD.lid.stared! : null;
    if (s === "lost" || (s === "late" && c?.bait)) return FIELD.lid.lost!;
    return s === "late" ? FIELD.lid.late! : manned ? FIELD.lid.covered! : null;
  }
  /** What the ball is worth as it leaves for him (`was`: what the sim would have given it). */
  promise(me: string, t: number, was: number, manned: boolean): number {
    const c = this.cuts.get(me), s = this.says(me, t);
    if (s === "open") return this.stared(me, t) ? FIELD.worth.late : FIELD.worth.open;
    if (!manned && !s && (this.held.get(me) ?? -9) > t) return Math.max(was, FIELD.worth.open);
    if (s === "lost") return 0;
    if (s === "late" && c?.bait) return FIELD.worth.bait;
    return manned || s === "late" || this.stared(me, t) ? Math.min(was, FIELD.worth.late) : was;
  }
}
