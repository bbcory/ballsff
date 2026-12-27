/**
 * Park with friends: this phone's own buttons begin on its own screen in the picture of the press, instead of a fifth of a second later when the
 * game's phone has answered (Cory's list, Dec 26). Here: the jump at a shot, the hand at the ball, the dribble move. (His jump shot and his
 * pass's arm: park-kit.ts.) Only the beginning is shown; what comes of it (the block, the steal, whether his man is beaten) is the game's word
 * and comes with it. So nothing here can win or lose anything, and a press the game doesn't take is a jump or a swipe at nothing.
 *
 * As the pictures are a moment old, his jump is over here while the game still has him in the air: until its flag has gone once he is left on
 * the ground, or he would go up twice. Pure.
 */
import { ARC } from "@/lib/rebuild/nba/play/arcade";
import { fineOf } from "@/lib/rebuild/nba/play/career";
import { type Ent, type Ev, type HoopSim, HZ, IN, MOVES } from "@/lib/rebuild/nba/play/sim";
import type { Press } from "./types";

export const BUTTONS_EARLY = {
  /** The jump, in the game's own steps. */
  jump: 28,
  /** How long a move goes on, by kind; every other one `move`. */
  move: 15,
  long: { hesi: 9, back: 13, spin: 22 } as Partial<Record<(typeof MOVES)[number], number>>,
  /** Not again so soon after his last move: this phone doesn't know whether the game takes it yet. */
  rest: 50,
  /** After his own is over the game's may still be running: at most this much longer than the way there and back (seconds). */
  after: 0.35,
  /** On a slower line than this (seconds there and back) they wait for the game's word: his own would be over before it. */
  most: 0.35,
} as const;

interface Going {
  /** Steps of it done and in all; then how many seconds the game's own flag is still passed over. */
  t: number;
  T: number;
  after: number;
}
export class EarlyButtons {
  private up: Going | null = null;
  /** Up as soon as the shot has got there: on gold the game waits for the moment too. */
  private wait: { on: number; at: number } | null = null;
  private mv: (Going & { mk: number }) | null = null;
  private movedAt = -999;
  private swiped = 0;
  /** What was begun here. */
  readonly n = { jumps: 0, swipes: 0, moves: 0 };

  constructor(private readonly sim: HoopSim) {}

  reset() {
    this.up = this.mv = this.wait = null;
    this.swiped = 0;
  }
  /** In a move this phone began: his thumb carries him on. */
  get moving(): boolean {
    return !!this.mv && this.mv.t < this.mv.T;
  }

  /** `want`: where this phone's stick points. */
  pressed(p: Press, me: Ent | null, trip: number, want: readonly [number, number] = [0, 0]) {
    const sim = this.sim;
    if (!me || sim.phase !== "live" || me.act !== "idle" || me.shot || me.jump > 0 || me.stun > 0 || me.down || me.mv > 0 || this.up || this.wait) return;
    const b = sim.ball;
    const has = b.state === "held" && b.holder === me.i;
    const cue = sim.arc?.remote;
    if (p[0] === IN.contest && !has && me.side === 1 && cue?.act === "contest" && cue.what === "block") {
      const s = sim.ents[cue.who]?.shot;
      if (!s || s.rel >= 0) return;
      const at = cue.big === 2 ? s.ideal - ARC.top : 0;
      if (s.t < at) this.wait = { on: cue.who, at };
      else this.leap(me, cue.who, !!cue.chase, trip);
    } else if (p[0] === IN.steal && !has && me.side === 1 && this.swiped <= 0 && (b.state === "held" || b.state === "pass") && cue?.what !== "dive") {
      this.swiped = 46 / HZ;
      this.n.swipes++;
      sim.events.push({ k: "reach", n: sim.n, e: me.i, ok: true, timed: false, early: true });
    } else if (p[0] === IN.move && has && !this.mv && sim.n - this.movedAt >= BUTTONS_EARLY.rest) {
      const kind = MOVES[p[1] - 1] ?? sim.moveBy(me, want[0], want[1]);
      this.mv = { mk: MOVES.indexOf(kind), t: 0, T: BUTTONS_EARLY.long[kind] ?? BUTTONS_EARLY.move, after: trip + BUTTONS_EARLY.after };
      this.movedAt = sim.n;
      this.n.moves++;
      this.wear(me);
    }
  }
  private leap(me: Ent, on: number, chase: boolean, trip: number) {
    const s = this.sim.ents[on]?.shot;
    this.wait = null;
    this.up = { t: 0, T: BUTTONS_EARLY.jump, after: trip + BUTTONS_EARLY.after };
    this.n.jumps++;
    this.sim.events.push({ k: "up", n: this.sim.n, e: me.i, on, how: chase ? "chase" : "block", hit: Math.max(0, s ? s.ideal - s.t : 12), early: false });
    this.wear(me);
  }

  /** The game has spoken. True = this phone has shown it already. */
  heard(ev: Ev, me: Ent | null): boolean {
    if (!me || ev.n === undefined) return false;
    if (ev.k === "move" && ev.e === me.i) this.movedAt = Math.max(this.movedAt, this.sim.n);
    if (ev.k === "up" && ev.e === me.i && (this.up || this.wait)) {
      if (this.wait) this.leap(me, this.wait.on, ev.how === "chase", 0.2);
      return true;
    }
    return false;
  }
  /** A picture has been laid over the floor: what this phone is ahead with is put back. */
  over(me: Ent | null) {
    if (!me) return this.reset();
    // (The game has him doing something else by now: his own is dropped.)
    if (me.shot || me.down || this.sim.phase !== "live") return this.reset();
    if (this.mv && (this.sim.ball.state !== "held" || this.sim.ball.holder !== me.i)) this.mv = null;
    // (It has made another move of it: that one.)
    if (this.mv && me.mv > 0 && me.mk !== this.mv.mk && this.mv.t > 0) this.mv = null;
    if (this.up && this.up.t >= this.up.T && me.jump <= 0) this.up = null;
    if (this.mv && this.mv.t >= this.mv.T && me.mv <= 0) this.mv = null;
    this.wear(me);
  }
  private wear(me: Ent) {
    if (this.up) {
      const { t, T } = this.up;
      const u = Math.min(1, t / T);
      me.jump = u < 1 ? Math.max(1, Math.round(T - t)) : 0;
      me.z = (2.1 + (fineOf(me.pl).vrt - 70) * 0.02) * 4 * u * (1 - u);
    }
    if (this.mv) {
      me.mv = this.mv.t < this.mv.T ? Math.max(1, Math.round(this.mv.T - this.mv.t)) : 0;
      if (me.mv > 0) me.mk = this.mv.mk;
    }
  }
  ease(dt: number, me: Ent | null, trip: number) {
    this.swiped -= dt;
    if (!me) return;
    if (this.wait) {
      const s = this.sim.ents[this.wait.on]?.shot;
      if (!s || s.rel >= 0) this.wait = null;
      else if (s.t >= this.wait.at) this.leap(me, this.wait.on, false, trip);
    }
    for (const g of [this.up, this.mv]) {
      if (!g) continue;
      if (g.t < g.T) g.t += dt * HZ;
      else g.after -= dt;
    }
    this.wear(me);
    if (this.up && this.up.after <= 0) this.up = null;
    if (this.mv && this.mv.after <= 0) this.mv = null;
  }
}
