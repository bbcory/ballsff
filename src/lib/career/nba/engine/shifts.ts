/**
 * Career · Basketball engine — his minutes, shift by shift, and what goes on while he sits.
 *
 * The coach's plan for the night is the rotation grid the engine already plays by (six slots a quarter). `Coach` reads
 * his shifts from it and changes it as the night goes: another slot for a man who is hot, the rest of a shift taken
 * from one who is hurting the team, a short sit for tired legs. Fouls, garbage time and the closing five are the
 * engine's own rules. Because the grid is the only plan there is, what he is told is what happens.
 *
 * `benchOf` turns the engine's play list for the time he sat into the few lines the bench scene shows. Nothing in it
 * is made up: every line is a play the engine really ran.
 * Pure.
 */
import { called } from "@/lib/rebuild/called";
import type { NGameSim, PlayEvent } from "@/lib/rebuild/nba/engine";
import { BX } from "@/lib/rebuild/nba/types";

/** Why he came out. */
export type OutWhy = "rest" | "tired" | "fouls" | "fouledOut" | "bad" | "closing" | "garbage";
export interface Out {
  k: OutWhy;
  text: string;
}
export interface When {
  per: number;
  left: number;
}

/** What it takes, on the shift he is playing (0…100, 62 an ordinary one), and how many slots a night can add or cost. */
export const LEASH = {
  /** Plays he has to have been in on before the coach makes up his mind. */
  plays: 7,
  hot: 82,
  extra: 2,
  /** Too low for a man the coach trusts, and for one he doesn't yet. */
  cold: 34,
  coldNew: 42,
  pulls: 2,
  /** Legs: he sits under this, and isn't left in for longer under that. */
  gas: 0.26,
  fresh: 0.42,
} as const;

const Q_NAME = ["first", "second", "third", "fourth"];
export const clockText = (s: number) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, "0")}`;
export const whenText = (w: When) => (w.per >= 4 ? `${clockText(w.left)} of overtime` : `${clockText(w.left)} of the ${Q_NAME[w.per]}`);

/**
 * How much of the ball he gets. Teammates answer when he calls for it, as they always do, until he has finished more of the
 * team's trips lately than a man of his rating does and a good deal on top. From there they look for somebody else most times down,
 * until it has evened out: nobody feeds a role player who shoots every time down.
 */
export const BALL = {
  /** Trips it looks back over. */
  back: 10,
  /** The share of trips a man rated 60 finishes, what a rating point adds, and how far past his share they still go along with it. */
  at60: 0.12,
  point: 0.0075,
  more: 0.08,
  /** Meanwhile they still find him when he calls on this share of trips. (Not by how open he is: away from the ball he nearly always is.) */
  anyway: 0.3,
  /** In college, and for a center anywhere, he ended up with more of it than his rating is worth: they look elsewhere sooner and find him less. */
  tight: { less: 0.04, anyway: 0.12 },
  /** What is left of how well they look for him meanwhile (sim.cred; 0 is a stranger). */
  cold: -45,
} as const;
export class Ball {
  private trips: boolean[] = [];
  /** They are looking for somebody else. */
  off = false;
  readonly most: number;
  /** The share of trips they still find him on when he calls, once they have had enough. */
  readonly anyway: number;
  constructor(ovr: number, tight = false) {
    this.anyway = tight ? BALL.tight.anyway : BALL.anyway;
    this.most = Math.min(0.42, BALL.at60 + Math.max(0, ovr - 60) * BALL.point) + BALL.more - (tight ? BALL.tight.less : 0);
  }
  /** A trip of his team's is over: did he finish it (a shot, the line, a turnover)? True = they have just had enough. */
  trip(his: boolean): boolean {
    this.trips.push(his);
    if (this.trips.length > BALL.back) this.trips.shift();
    const n = this.trips.filter(Boolean).length;
    const was = this.off;
    // (A few in a row to start a game is nothing yet.)
    const share = n / Math.max(6, this.trips.length);
    this.off = was ? share > this.most - 0.06 : share > this.most;
    return this.off && !was;
  }
}

export class Coach {
  /** Slots added for playing well, and times he was pulled for playing badly. */
  extra = 0;
  pulls = 0;
  private readonly slot: number;
  constructor(
    readonly e: NGameSim,
    readonly side: 0 | 1,
    readonly i: number,
    readonly plen: number,
    readonly trust: number,
  ) {
    this.slot = plen / 6;
    // The grid is about to be written on, and it may be somebody else's array.
    const inp = e.sides[side].inp;
    inp.grid = inp.grid.map((five) => [...five]);
    // The last man on the bench gets a turn too, before the closing five have the game: one early in the second quarter.
    let turns = 0;
    for (let k = 0; k < 24 - Math.ceil(300 / this.slot); k++) if (this.on(k)) turns++;
    if (!turns) this.give(8);
    this.told = inp.grid.map((five) => five.includes(this.i));
  }
  private get grid() {
    return this.e.sides[this.side].inp.grid;
  }
  private at(per: number, left: number) {
    return per * 6 + Math.min(5, Math.floor((this.plen - left) / this.slot));
  }
  private closes() {
    return this.e.sides[this.side].inp.close.includes(this.i);
  }
  /** On the plan in this slot of the game (the last five minutes belong to the closing five, if it is close). */
  private on(s: number) {
    return (this.grid[s] ?? []).includes(this.i);
  }

  /** The game was out of reach when he came out: he stays out unless it gets close again. */
  decided = false;
  /** He is due in and still waiting for a whistle. */
  hold = false;
  /** Does the plan have him out there right now? */
  wants(e: NGameSim): boolean {
    const [a, b] = [e.sides[this.side].score, e.sides[1 - this.side]!.score];
    if (this.decided) {
      if (Math.abs(a - b) > 10) return false;
      this.decided = false;
    }
    const s = e.sides[this.side];
    if (!s.on.includes(this.i) && e.per < 4) this.pay(e);
    const plan = e.planned(this.side, e.left, a - b);
    this.enough = plan.why === "plan" && !this.on(this.at(e.per, e.left)) && this.ahead(e) >= this.slot * 0.75;
    return !this.enough && plan.on.includes(this.i);
  }
  /** Covering again would be too much. */
  private enough = false;
  /** The night's first plan, slot by slot: what he was told before the game. */
  private readonly told: boolean[];
  /**
   * How far he is ahead of it (seconds): he covered for a man in foul trouble, or waited for a whistle to come out. The coach evens it out:
   * a later turn goes to somebody else, and somebody else covers next time.
   */
  private ahead(w: When): number {
    const now = this.at(w.per, w.left);
    let due = 0;
    for (let s = 0; s < now; s++) if (this.told[s]) due += this.slot;
    return this.e.sides[this.side].st[this.i]![BX.min]! - due;
  }
  private pay(w: When) {
    const s = this.at(w.per, w.left);
    if (this.on(s) && this.ahead(w) >= this.slot * 0.75) this.take(s);
  }
  /** His turn ran out while he stood at the table waiting for a whistle: it is still his. */
  keep(w: When) {
    if (w.per < 4 && !this.decided) this.give(this.at(w.per, w.left));
  }
  /** Everybody else goes in and out as the plan says; he only when he may. */
  send() {
    const s = this.e.sides[this.side];
    // (Free to go in at last: the plan is read again.)
    if (this.kept && !this.hold && !this.decided && !this.enough) s.slot = -1;
    this.kept = false;
    this.e.sendOn();
    if (s.on.includes(this.i) && !this.was && (this.hold || this.decided || this.enough)) {
      const rest = s.inp.order.filter((x) => !s.on.includes(x) && s.st[x]![BX.pf]! < (this.e.foulOut ?? 6));
      if (rest.length) this.e.trade(this.side, this.i, this.like(rest));
      this.kept = true;
    }
    this.was = s.on.includes(this.i);
  }
  private was = false;
  private kept = false;

  /** Minutes the plan gives him from here to the end, on the game's own clock. */
  minutes(from = 0): number {
    let n = 0;
    for (let s = from; s < 24; s++) if (this.on(s)) n++;
    return (n * this.slot) / 60;
  }

  /** When the run he is on ends, and when his next one starts (null: not again unless it is close late). */
  ends(w: When): When {
    if (w.per >= 4) return { per: w.per, left: 0 };
    let s = this.at(w.per, w.left);
    const stop = (w.per + 1) * 6;
    while (s < stop && this.on(s)) s++;
    return { per: w.per, left: Math.max(0, this.plen - (s - w.per * 6) * this.slot) };
  }
  next(w: When): When | null {
    if (w.per >= 4) return null;
    for (let s = this.at(w.per, w.left) + (this.on(this.at(w.per, w.left)) ? 0 : 1); s < 24; s++) {
      const t = { per: Math.floor(s / 6), left: this.plen - (s % 6) * this.slot };
      if (this.closes() && t.per === 3 && t.left < 300) return { per: 3, left: Math.min(300, this.plen) };
      if (this.on(s)) return t;
    }
    return this.closes() && !(w.per === 3 && w.left <= 300) ? { per: 3, left: Math.min(300, this.plen) } : null;
  }

  /** The man nearest his size among these. */
  private like(list: number[]): number {
    const pl = this.e.sides[this.side].inp.pl;
    return [...list].sort((a, b) => Math.abs(pl[a]!.ht - pl[this.i]!.ht) - Math.abs(pl[b]!.ht - pl[this.i]!.ht) || a - b)[0]!;
  }
  private give(s: number) {
    const five = this.grid[s];
    if (!five || five.includes(this.i)) return;
    const was = this.grid[s - 1] ?? [];
    const fresh = five.filter((x) => !was.includes(x));
    five[five.indexOf(this.like(fresh.length ? fresh : five))] = this.i;
  }
  private take(s: number) {
    const five = this.grid[s];
    if (!five || !five.includes(this.i)) return;
    const { inp, st } = this.e.sides[this.side];
    const rest = inp.order.slice(0, 10).filter((x) => !five.includes(x) && st[x]![BX.pf]! < (this.e.foulOut ?? 6));
    if (rest.length) five[five.indexOf(this.i)] = this.like(rest);
  }

  /**
   * Asked before every trip of a shift: does he stay out there? `on` = seconds of game this shift, `shift` = his grade
   * for it and how many plays that rests on. Null = he stays. `more` is set when the coach has just left him in.
   */
  sit(now: { per: number; left: number; lead: number; pf: number; legs: number; on: number; shift: number; plays: number }): Out | { k: "more"; text: string } | null {
    const { per, left, lead, pf } = now;
    if (pf >= (this.e.foulOut ?? 6)) return { k: "fouledOut", text: `${this.e.foulOut === 5 ? "Five" : "Six"} fouls. Your night is over.` };
    const plan = this.e.planned(this.side, left, lead, { i: this.i, n: pf });
    if (!plan.on.includes(this.i)) {
      if (this.e.planned(this.side, left, lead, { i: this.i, n: 0 }).on.includes(this.i)) return { k: "fouls", text: `${pf} fouls. Coach is saving you for later.` };
      if (plan.why === "garbage") this.decided = true;
      if (plan.why === "garbage") return { k: "garbage", text: lead > 0 ? "It's won. Coach is clearing his bench." : "It's gone. Coach is clearing his bench." };
      if (plan.why === "closing") return { k: "closing", text: "Coach is going with his closers. Earn his trust and you're one of them." };
      if (this.extra < LEASH.extra && now.plays >= LEASH.plays && now.shift >= LEASH.hot && now.legs >= LEASH.fresh) {
        this.extra++;
        this.give(this.at(per, left));
        return { k: "more", text: "You were due to sit. Coach is leaving you in." };
      }
      return { k: "rest", text: "Your normal rest. Nothing you did." };
    }
    if (plan.why === "closing" || (per >= 3 && left < 240)) return null;
    if (now.legs < LEASH.gas) {
      const s = this.at(per, left);
      this.take(s);
      if ((s + 1) % 6 !== 0) this.take(s + 1);
      return { k: "tired", text: "You're out of gas. Coach is giving you a breather." };
    }
    if (this.pulls < LEASH.pulls && now.plays >= LEASH.plays && now.on >= this.slot && now.shift < (this.trust < 45 ? LEASH.coldNew : LEASH.cold)) {
      this.pulls++;
      const s = this.at(per, left);
      // The rest of the run, three slots at the most: it's a message, not the end of the night.
      for (let n = s; n < s + 3 && n < (per + 1) * 6 && this.on(n); n++) this.take(n);
      return { k: "bad", text: "Coach didn't like that shift. Sit, watch, and be better next time." };
    }
    return null;
  }

  /** Between quarters: a man who finished the last one hot starts the next. */
  overBreak(per: number, shift: number, plays: number, legs: number): boolean {
    if (per === 2 || per > 3 || this.extra >= LEASH.extra || this.on(per * 6) || plays < LEASH.plays || shift < LEASH.hot || legs < LEASH.fresh) return false;
    this.extra++;
    this.give(per * 6);
    return true;
  }
}

// ---------------------------------------------------------------- while he sits

/**
 * Words that name points without being the score. Both say whose they are: a bare "up 3" about the minutes he sat
 * read as the game's score, with his team down 6.
 */
export const reliefWords = (diff: number): string => `Since you sat: ${diff > 0 ? `+${diff}` : diff < 0 ? diff : "even"}.`;
export const sinceWords = (us: string, ours: number, them: string, theirs: number): string => `Since you last had the controls: ${us} scored ${ours}, ${them} ${theirs}.`;

export interface BenchLine {
  per: number;
  left: number;
  us: number;
  them: number;
  text: string;
  /** Points it put up. */
  pts: number;
  /** Good for his team, bad, or neither. */
  good: 1 | 0 | -1;
  /** Worth a reaction on the bench: a three, a dunk-close basket off a steal, a block, a lead change. */
  big: boolean;
  /** His replacement did it. */
  his: boolean;
  /** He did it himself, in a shift that was played for him. */
  mine: boolean;
}
export interface Bench {
  /** Why he sat, in the coach's words, and which kind it was. */
  why: Out | null;
  from: When;
  /** When he goes back in; null = the game ended with him sitting. */
  to: When | null;
  before: [number, number];
  after: [number, number];
  lines: BenchLine[];
  /** Who is in for him and what he did with it. */
  relief: { name: string; num: string; pts: number; reb: number; ast: number; diff: number } | null;
}

const last = (n: string) => called(n, (x) => x.split(" ").slice(1).join(" ") || x);

/** The time he sat, from the engine's play list. `side` = his team, `relief` = the man in for him. */
export function benchOf(e: NGameSim, events: PlayEvent[], side: 0 | 1, me: number, relief: { i: number; was: number[] } | null, o: { why: Out | null; from: When; to: When | null; before: [number, number] }): Bench {
  const lines: BenchLine[] = [];
  const name = (s: 0 | 1, i: number | undefined) => (i === undefined || i < 0 ? "" : last(e.sides[s].inp.pl[i]!.n));
  let ahead = Math.sign(o.before[0] - o.before[1]);
  for (let n = 0; n < events.length; n++) {
    const v = events[n]!;
    let text = "";
    let good: 1 | 0 | -1 = v.s === side ? 1 : -1;
    let big = false;
    let who = v.p;
    let pts = 0;
    let end = v;
    if (v.k === "make") {
      pts = v.z === 2 ? 3 : 2;
      text = v.z === 2 ? `${name(v.s, v.p)} hits a three` : v.z === 0 ? `${name(v.s, v.p)} scores inside` : `${name(v.s, v.p)} hits from mid-range`;
      if (v.p2 !== undefined) text += `, ${name(v.s, v.p2)} with the pass`;
      big = v.z === 2;
    } else if (v.k === "ft") {
      // A trip to the line is one line.
      let [made, shots] = [v.v ?? 0, 1];
      while (events[n + 1]?.k === "ft" && events[n + 1]!.p === v.p && events[n + 1]!.s === v.s) (made += events[++n]!.v ?? 0), shots++;
      end = events[n]!;
      if (!made) continue;
      pts = made;
      text = `${name(v.s, v.p)} makes ${shots === 1 ? "the free throw" : `${made} of ${shots} at the line`}`;
    } else if (v.k === "tov" && v.p2 !== undefined) {
      const t = (1 - v.s) as 0 | 1;
      text = `${name(t, v.p2)} steals it from ${name(v.s, v.p)}`;
      good = t === side ? 1 : -1;
      who = v.p2;
    } else if (v.k === "miss" && v.p2 !== undefined) {
      const t = (1 - v.s) as 0 | 1;
      text = `${name(t, v.p2)} blocks ${name(v.s, v.p)}`;
      good = t === side ? 1 : -1;
      who = v.p2;
      big = true;
    } else if (v.k === "per") {
      text = v.q >= 4 ? "The horn" : `End of the ${Q_NAME[v.q - 1]}`;
      good = 0;
    } else continue;
    const [us, them] = side === 0 ? [end.hs, end.as] : [end.as, end.hs];
    const now = Math.sign(us - them);
    if (now !== 0 && now !== ahead) {
      if (ahead !== 0 || o.before[0] !== o.before[1] || lines.length) big = true;
      ahead = now;
    }
    lines.push({ per: v.q - 1, left: v.t, us, them, text, pts, good, big, his: relief !== null && good === 1 && v.k !== "per" && who === relief.i, mine: good === 1 && v.k !== "per" && who === me });
  }
  const s = e.sides[side];
  const after: [number, number] = [s.score, e.sides[1 - side]!.score];
  const row = relief ? s.st[relief.i]! : null;
  const d = (k: number) => row![k]! - relief!.was[k]!;
  return {
    ...o,
    after,
    lines,
    relief: relief && row ? { name: s.inp.pl[relief.i]!.n, num: String(s.inp.pl[relief.i]!.j ?? ""), pts: d(BX.pts), reb: d(BX.orb) + d(BX.drb), ast: d(BX.ast), diff: d(BX.pm) } : null,
  };
}
