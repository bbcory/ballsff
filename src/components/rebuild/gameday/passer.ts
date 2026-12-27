/**
 * The quarterback of free football (TWO ON TWO, BB Players/FREE-FOOTBALL.md): what he is seen to do. The rules say it in one thing to read (`Passer`), nothing is told in words, so no
 * word can get lost; this decides nothing. He is looked at from 20 to 30 yards off on a phone: whole shapes, his shoulders turned to the man he looks at, a wind-up long enough to be read.
 */
import { FIELD_W } from "@/lib/rebuild/play/design";
import { RELEASE } from "../athlete/football-set";
import { ready } from "../athlete/packs";
import type { Man } from "./football-moves";
import type { ToBall } from "./in-the-air";
import { dodgeOf, dropOf, holdOf, pocketOf, snapOf, type Pocket } from "./quarterback";

/** What the rules say of him. */
export interface Passer {
  who: string;
  does: "waits" | "snap" | "drop" | "stands" | "winds" | "threw" | "runs" | "down";
  /** The game's clock as that began. */
  since: number;
  /** The man he has his eyes on. */
  looks: string | null;
  looksSince: number;
  /** Settled before the ball goes: when it leaves his hand, to whom, long and high or short and flat. */
  throws: { at: number; to: string; high: boolean } | null;
  fakes: { at: number; to: string } | null;
  /** Nobody is open: arms out. */
  begs: boolean;
  /** Receivers who are open just now: a hand goes up. */
  open: readonly string[];
  /** Somebody plays him, and his thumb points at nobody: that way he looks (radians, as `dir`). */
  aims?: number | null;
  /** He slips a rusher: `way` = the side of the field he goes to (1 = greater x). */
  slips?: { at: number; by: string; way: -1 | 1; clean: boolean } | null;
  /** Hit by this one: as he throws, or with the ball still his (then he is down with it). */
  hit?: { at: number; by: string } | null;
}
/** Of the stage's Rig, what is used here. */
export interface PasserRig {
  doing: string;
  watch: number | null;
  /** What his eyes and his trunk are after (Rig.toBall): here only those, his hands stay on the ball. */
  toBall: ToBall | null;
  /** How tall he is (yards). */
  tall: number;
  pocket: { at: Pocket; hold: string; ways: Readonly<Record<string, string>> } | null;
  /** Where he is drawn (map). */
  spot?: readonly number[];
  show(id: string, o: { ground?: { x: number; y: number; face: number } | null; flip?: boolean; in?: number; out?: number; speed?: number; hold?: boolean; top?: boolean; from?: number }): boolean;
  quit(out?: number): void;
  /** The move he is in at this frame of it (thirty a second). */
  frame?(f: number): boolean;
}
/** His arm is back this far while he waits with it (a frame of the drawing, just before it comes through). */
const BACK = RELEASE - 0.7;
/** A pump fake is at its farthest at this frame of its drawing (thirty a second). */
const PUMPED = 9;
/** His shoulders come round to the next man this fast (radians a second), and how eagerly. */
const ROUND = 7.5, EAGER = 11;
/** From so far off a small turn is no turn: looking at a man he comes round by this much more than the man is off, and never past this (radians). Throwing he is turned as he throws. */
const MORE = 1.6, MOST = 1.2;
/** Holding it he has one shoulder in front, so his chest shows to his right: he is turned back by this much, or a look to his left would be hardly a look (radians). */
const SQUARE = -0.4;
/** Seen from behind, hips alone say little: his trunk goes on round that way by this share of how far off the man is, at most so far to his left and to his right (radians; he can turn farther to his left, the shoulder in front is his left one). */
const TWIST = 1.1, LEFT = 0.65, RIGHT = 0.3;
const HALF = FIELD_W / 2;
/** So long after the ball has gone his arm is let go of (seconds). */
const THROUGH = 0.4;
const turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Sideways faster than this he throws on the run (yards a second). */
const RUNS = 3;
/** The arm for this throw: hit as it goes, on the run to either side, high, or hard. `across` = to his right. */
export function armFor(q: Pick<Passer, "throws" | "hit">, across: number, /** Where the one who hits him comes from, from the way he faces (radians). */ from: number | null): string {
  if (q.hit) return ready(from !== null && Math.abs(from) > 0.9 ? "thHitSide" : "thHit", "nfl");
  if (Math.abs(across) > RUNS) return ready(across > 0 ? (q.throws?.high ? "thRunR" : "thRunFlick") : q.throws?.high ? "thRunL" : "thRunWhip", "nfl");
  return ready(q.throws?.high ? "thLob" : "thBullet", "nfl");
}
export class PasserShow {
  private slipped: object | null = null;
  /** Hit as he throws: from this frame of it on since then. */
  private felled: { at: number; first: number } | null = null;
  private struck: object | null = null;
  private lastSlip: string | undefined;
  private did = "";
  private of: object | null = null;
  private arm = "";
  /** He had to wait with his arm back: from there it comes through once the ball goes. */
  private late = false;
  private way: number | null = null;
  /** Once a picture, before he is drawn. `at` = where a man is, `me` = where he is himself (map); `ahead` = the way the attack goes (radians, 0 = up the field). */
  step(r: PasserRig, q: Passer, t: number, dt: number, me: { x: number; y: number }, at: (id: string) => { x: number; y: number } | undefined, m: Man, down: number, ahead = 0, /** His legs are running under it. */ moves = false, /** How fast he goes to his right (yards a second), and the nearest of theirs who is free to get to him (yards). */ across = 0, near = 9) {
    const heat = pocketOf(near, r.pocket?.at);
    if (r.pocket?.at !== heat) r.pocket = { at: heat, hold: holdOf(m, down, heat), ways: dropOf(m, down, heat) };
    const by = q.hit ? at(q.hit.by) : undefined, from = by ? turned(Math.atan2(by.x - me.x, by.y - me.y) - (this.way ?? ahead)) : null;
    // A man slipped: whatever else he was doing, this is what one sees.
    if (q.slips && q.slips !== this.slipped) {
      this.slipped = q.slips;
      const d = dodgeOf(m, down + q.slips.at, this.lastSlip, q.slips.way * Math.cos(ahead) < 0);
      this.lastSlip = d.id;
      r.show(d.id, { flip: d.flip, in: 0.04, out: 0.2, top: moves });
    }
    // Hit as it goes: his arm is on its way already, the rest of him is not his own any more.
    if (q.hit && q.throws && q.hit !== this.struck && (q.does === "winds" || q.does === "threw") && r.doing.startsWith("th")) {
      this.struck = q.hit;
      this.arm = armFor(q, across, from);
      this.of = q.throws;
      this.late = false;
      r.show(this.arm, { flip: (from ?? 0) < 0 && this.arm === "thHitSide", in: 0.06, out: 0.25, hold: true, ground: r.spot ? { x: r.spot[0]!, y: r.spot[1]!, face: this.way ?? ahead } : null });
      this.felled = { at: t, first: Math.max(0, RELEASE - (q.throws.at - t) * 30) };
    }
    if (this.felled && r.doing !== this.arm) this.felled = null;
    if (this.felled) r.frame?.(this.felled.first + (t - this.felled.at) * 30);
    if (q.does !== this.did) {
      if (q.does === "snap") r.show(snapOf(m, down), { in: 0.08, out: 0.2 });
      if (/^(clArms|qbPump)/.test(r.doing) && q.does !== "stands") r.quit(0.12);
      if (q.does === "runs" && r.doing) r.quit(0.14);
      this.did = q.does;
      this.of = null;
    }
    // Where his shoulders go: to the man he throws to, else to the one he looks at, else straight ahead. (Running he is a runner: his legs say it.)
    const man = q.throws?.to ?? q.fakes?.to ?? q.looks, p = man ? at(man) : q.aims != null ? { x: me.x + Math.sin(q.aims) * 20, y: me.y + Math.cos(q.aims) * 20 } : undefined;
    if (q.does !== "runs" && q.does !== "down") {
      const to = p ? turned(Math.atan2(p.x - me.x, p.y - me.y) - ahead) : 0, want = ahead + (q.throws ? to : p ? SQUARE + Math.max(-MOST, Math.min(MOST, to * MORE)) : 0), off = turned(want - (this.way ??= ahead));
      this.way = turned(this.way + Math.sign(off) * Math.min(Math.abs(off), ROUND * dt, Math.abs(off) * EAGER * dt + 0.002));
      r.watch = this.way;
      // (His helmet right on the man: a head seen from the side is what tells left from right from behind.)
      const see = p ? ([p.x - HALF, r.tall * 0.8, -p.y] as const) : null;
      r.toBall = see && !q.throws ? { at: [...see], k: [0, 0], palm: 0, trunk: [0, Math.max(-RIGHT, Math.min(LEFT, -to * TWIST))], look: [...see], eyes: 1 } : null;
    } else [this.way, r.toBall] = [null, null];
    // (Gone sooner than anybody could tell: at least his arm comes through.)
    if (q.throws && q.throws !== this.of && q.does === "threw" && t - q.since < 0.05 && !r.doing.startsWith("th")) {
      this.of = q.throws;
      this.late = true;
      this.arm = armFor(q, across, from);
      r.show(this.arm, { in: 0.05, top: moves, hold: true, out: 0.25 });
    }
    // (The ball goes later than was settled: he waits with his arm back, it never comes through empty.)
    if (q.throws && q.throws === this.of && q.does === "winds" && t > q.throws.at - 1 / 120 && r.doing === this.arm) (this.late = true), r.frame?.(BACK);
    else if (this.late && q.does === "threw" && r.doing === this.arm) r.frame?.(BACK + (t - q.since) * 30);
    // The wind-up: slowed or hurried so that his arm comes through in the picture in which the ball goes.
    if (q.throws && q.throws !== this.of && q.does === "winds") {
      this.of = q.throws;
      this.late = false;
      const left = Math.max(0.1, q.throws.at - t);
      this.arm = armFor(q, across, from);
      r.show(this.arm, { in: 0.07, top: moves, hold: true, out: 0.25, speed: RELEASE / 30 / left });
    } else if (q.fakes && q.fakes !== this.of && q.does === "stands") {
      this.of = q.fakes;
      r.show(ready("qbPumpBig", "nfl"), { in: 0.06, out: 0.2, speed: PUMPED / 30 / Math.max(0.1, q.fakes.at - t) });
    }
    if (q.does === "threw" && t - q.since > THROUGH && r.doing.startsWith("th") && !this.felled) r.quit(0.25);
    if (q.begs && q.does === "stands" && !r.doing) r.show("clArms", { in: 0.16, out: 0.24, top: true, hold: true });
    else if (!q.begs && r.doing === "clArms") r.quit(0.2);
  }
  /** It isn't his to throw any more: he is a man like the others. */
  rest(r: PasserRig) {
    if (/^(clArms|qbPump|th)/.test(r.doing)) r.quit(0.2);
    [r.watch, r.toBall, r.pocket, this.way, this.of, this.did] = [null, null, null, null, null, ""];
    this.felled = null;
  }
}

/** Five on five at the Lot: the big game's own rules, which have a quarterback without telling what he does. Between the snap and the throw he is seen as TWO ON TWO's is: his shoulders and helmet on the man he looks at,
 *  and his arms out if nobody gets open. (His drop, his pump and his throw were his before.) `ring`: how open the best of his men is (2 = open). */
export const BEGS = { from: 2.4, clear: 4.5 } as const;
export const lotPasser = (q: { id: string; eyes: string | null; t: number; best: number; near: number; speed: number }): Passer => ({
  who: q.id, does: "stands", since: 0, looks: q.eyes, looksSince: 0, throws: null, fakes: null, open: [],
  begs: q.t > BEGS.from && q.best < 2 && q.near > BEGS.clear && q.speed < 1.2,
});

/** ONE ON ONE's rules, as far as they are read here (rebuild/play/air-practice.ts). */
export interface OneRules {
  t: number;
  /** When the ball went (below zero: not yet), and when it is meant to go. */
  gone: number;
  throwAt0: number;
  /** When it will really go, as far as one can tell by now: he waits for the corner to be right. */
  likely?: number;
  /** The last ball is on its way back to him. */
  flicked: boolean;
  high: boolean;
  qb: { id: string };
  wr: { id: string };
  held: string | null;
  /** There is a ball at all: his very first one is in his hands from the start. */
  ball: boolean;
}
/** So long before it goes he begins to wind up, and so long after it he still stands as he threw (seconds). */
const WINDS = 0.42, AFTER = 0.55;
/** Those rules have a thrower but no quarterback: what he does is read off when his ball goes. It is his from when he has it back until it is gone. */
export class OnePasser {
  private throws: NonNullable<Passer["throws"]> | null = null;
  private did: Passer["does"] = "stands";
  private since = 0;
  /** `back` = the last ball is still in the air to him. Null: he has nothing to do with a ball. */
  says(s: OneRules, back: boolean): { passer: Passer; has: boolean } | null {
    const has = s.gone < 0 && !s.held && (!s.ball || s.flicked) && !back;
    const does = s.gone >= 0 ? (s.t - s.gone < AFTER ? "threw" : null) : (has || back) && (s.t >= (s.likely ?? s.throwAt0) - WINDS || (this.did === "winds" && !!this.throws)) ? "winds" : has ? "stands" : null;
    if (!does) return (this.throws = null);
    if (does !== this.did) {
      // (Straight from one throw into the next: that is another one, with a wind-up of its own.)
      if (does === "winds") this.throws = null;
      [this.did, this.since] = [does, s.t];
    }
    if (does === "winds") this.throws ??= { at: Math.max(s.likely ?? s.throwAt0, s.t + 0.12), to: s.wr.id, high: s.high };
    else if (does === "threw") this.throws ??= { at: s.gone, to: s.wr.id, high: s.high };
    else this.throws = null;
    return { has, passer: { who: s.qb.id, does, since: this.since, looks: s.wr.id, looksSince: 0, throws: this.throws, fakes: null, begs: false, open: [] } };
  }
}
