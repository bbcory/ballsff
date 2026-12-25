/**
 * Rebuild NBA · Gameday — scripted thumbs, for tests and balance runs (no screen). They press the same inputs a
 * person does, so what they measure is what a person gets.
 */
import type { Rng } from "@/lib/games/rng";
import { cueFor } from "./arcade";
import { CT, rimDist } from "./court";
import type { Ent, HoopSim } from "./sim";

/** Steer side's player to a spot, then stop. Gives up after `max` steps. */
export function walkTo(sim: HoopSim, side: 0 | 1, x: number, y: number, max = 600) {
  const e = sim.ents[sim.ctrl[side]]!;
  for (let k = 0; k < max; k++) {
    const dx = x - e.x;
    const dy = y - e.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.35 && Math.hypot(e.vx, e.vy) < 0.6) break;
    const m = Math.min(1, d / 3);
    sim.stick(side, (dx / (d || 1)) * m, (dy / (d || 1)) * m);
    sim.step();
  }
  sim.stick(side, 0, 0);
  for (let k = 0; k < 20; k++) sim.step();
}

/** Wait until side's player has the ball again. */
export function waitBall(sim: HoopSim, side: 0 | 1, max = 400) {
  for (let k = 0; k < max && !(sim.ball.state === "held" && sim.ball.holder === sim.ctrl[side]); k++) sim.step();
}

/**
 * Take one shot. `err` is how many steps off the top of the jump the thumb lets go (0 = perfect, negative = early);
 * "hold" never lets go.
 */
export function shoot(sim: HoopSim, side: 0 | 1, err: number | "hold") {
  const e = sim.ents[sim.ctrl[side]]!;
  sim.shootDown(side);
  const s = e.shot;
  if (!s) return;
  const at = err === "hold" ? 9999 : Math.max(1, s.ideal + Math.round(err));
  for (let k = 0; k < 400 && e.shot === s; k++) {
    if (s.rel < 0 && s.t >= at) sim.shootUp(side);
    sim.step();
  }
}

/** An ordinary thumb: off by a bell curve `sigma` steps wide. */
export const thumbErr = (rng: Rng, sigma: number) => rng.normal() * sigma;

// ── whole-game thumbs, both ends, any mode ──────────────────────────────────

/**
 * How a scripted thumb defends. "lazy" never touches the phone; "ordinary" sees about half of what he could do and is a
 * little off on the timing; "sharp" is a good player's thumb (a quarter second to react, small errors, never a guess);
 * the others are one-trick thumbs that try to break the game: mashing a button, or always doing the same thing.
 */
export type DefStyle = "lazy" | "ordinary" | "sharp" | "mashSteal" | "mashContest" | "mashBoth" | "sagRim";
/** How it attacks: "ordinary" / "sharp" pick a good look; the rest do one thing every trip. "still" holds the ball. */
export type OffStyle = "ordinary" | "sharp" | "rim" | "threes" | "moves" | "lobs" | "still";

export class WholeThumb {
  private relAt = -1;
  private last = -99;
  /** What he has noticed and when he will act on it. */
  private due: { what: string; at: number } | null = null;
  private saw = "";
  /** Which way he is leaning on the stick, and until when. */
  private lean: { x: number; y: number; from: number; to: number } | null = null;
  constructor(
    readonly sim: HoopSim,
    readonly team: 0 | 1,
    readonly rng: Rng,
    readonly off: OffStyle = "ordinary",
    readonly def: DefStyle = "ordinary",
  ) {}

  /** The player these buttons reach right now. */
  me() {
    const s = this.sim;
    const role = s.game ? (s.offTeam === this.team ? 0 : 1) : s.human[1] && !s.human[0] ? 1 : 0;
    return s.career ? s.me() : (s.ents[s.ctrl[role]] ?? null);
  }

  /** Call before every step. */
  press() {
    const s = this.sim;
    const me = this.me();
    if (!me || s.phase === "final" || s.phase === "dead") return;
    if (me.side === 1) return this.defend(me);
    this.attack(me);
  }

  private defend(me: Ent) {
    const s = this.sim;
    const t = this.team;
    const k = this.def;
    if (k === "lazy" || s.phase !== "live") return;
    if (k === "mashSteal" || k === "mashBoth") if (s.n % 5 === 0) s.steal(t);
    if (k === "mashContest" || k === "mashBoth") if (s.n % 5 === 2) s.contest(t);
    if (k === "sagRim") {
      // Camps under the rim and goes up with everything.
      const d = rimDist(me.x, me.y);
      s.stick(t, d > 3 ? (CT.rimX - me.x) / d : 0, d > 3 ? (CT.rimY + 2 - me.y) / d : 0.01);
      if (s.n % 6 === 0 && s.ents.some((o) => o.side === 0 && o.shot && o.shot.rel < 0 && o.shot.t > 8 && Math.hypot(o.x - me.x, o.y - me.y) < 7)) s.contest(t);
      return;
    }
    if (k !== "ordinary" && k !== "sharp") return;
    const sharp = k === "sharp";
    const near = (x: number, y: number) => Math.hypot(x - me.x, y - me.y);
    const arc = s.arcade;
    const say = (id: string, what: string, wait: number, odds: number) => {
      if (this.saw === id) return;
      this.saw = id;
      if (this.rng.next() < odds) this.due = { what, at: s.n + Math.max(0, Math.round(wait + this.rng.normal() * (sharp ? 2.5 : 6))) };
    };
    const see = sharp ? 0.92 : 0.5;
    // A shot going up near him: be at the top as it leaves.
    const sh = s.ents.find((o) => o.side === 0 && o.shot && o.shot.rel < 0 && near(o.x, o.y) < (arc ? 10 : 6.5));
    if (sh?.shot) say(`s${sh.i}:${s.n - sh.shot.t}`, "contest", Math.max(11, sh.shot.ideal - 14) - sh.shot.t, see);
    else if (arc) {
      const c = cueFor(s, me);
      if (c.go && c.what === "strip" && this.saw !== c.id && s.arc?.tell) {
        // The arrow: half the time he answers it with his feet instead of his hands. (Now and then he reads it wrong.)
        if (this.rng.next() < 0.5) {
          this.saw = c.id;
          const wrong = this.rng.next() < (sharp ? 0.04 : 0.2) ? -1 : 1;
          const ends = s.n + s.arc.tell.T - s.arc.tell.t;
          if (this.rng.next() < see) this.lean = { x: c.go[2] * wrong, y: c.go[3] * wrong, from: s.n + 15, to: ends + 3 };
        }
      }
      if (c.act) say(c.id, c.act, Math.max(12, c.wait + (sharp ? 4 : 5)), see);
    } else {
      const h = s.handler();
      if (h && h.man === me.i && h.mv > 10) say(`m${s.n >> 4}`, "steal", 10, see * 0.5);
    }
    if (s.loose() && near(s.ball.x, s.ball.y) < 3 && s.ball.z < 12 && me.jump === 0) s.contest(t);
    const due = this.due;
    const l = this.lean;
    if (l && s.n > l.to) this.lean = null;
    if (l && s.n >= l.from && s.n <= l.to) s.stick(t, l.x, l.y);
    else s.stick(t, 0, 0);
    if (!due || s.n < due.at) return;
    this.due = null;
    if (due.what === "contest") s.contest(t);
    else if (due.what === "steal") s.steal(t);
  }

  private attack(me: Ent) {
    const s = this.sim;
    const t = this.team;
    const o = this.off;
    if (me.shot && me.shot.rel < 0 && !me.shot.auto) {
      if (this.relAt < 0) this.relAt = Math.max(2, me.shot.ideal + Math.round(this.rng.normal() * (o === "sharp" ? 1.8 : 3.5)));
      if (me.shot.t >= this.relAt) {
        s.shootUp(t);
        this.relAt = -1;
      }
      return;
    }
    this.relAt = -1;
    const has = s.ball.state === "held" && s.ball.holder === me.i;
    if (s.phase === "ft") {
      if (has && s.ft && s.ft.wait === 0 && me.act === "idle") s.shootDown(t);
      return;
    }
    if (s.phase !== "live" || o === "still") return;
    if (s.loose()) {
      if (Math.hypot(s.ball.x - me.x, s.ball.y - me.y) < 3 && s.ball.z < 12 && me.jump === 0) s.shootDown(t);
      return;
    }
    if (s.n - this.last < 6) return;
    this.last = s.n;
    const rim = rimDist(me.x, me.y);
    const ux = (CT.rimX - me.x) / (rim || 1);
    const uy = (CT.rimY - me.y) / (rim || 1);
    if (!has) {
      if (!s.career) return;
      const d = Math.hypot(me.tx - me.x, me.ty - me.y);
      s.stick(t, d > 1.2 ? (me.tx - me.x) / d : 0, d > 1.2 ? (me.ty - me.y) / d : 0);
      if (rim < 27 && s.openness(me) > 0 && this.rng.next() < 0.2) s.call(t, 0);
      return;
    }
    const d = s.ents[me.man];
    const left = s.clock / 60;
    const read = s.peek(me);
    const worth = read.base * (read.three ? 3 : 2);
    const open = s.openness(me);
    const shoot = () => {
      s.stick(t, 0, 0);
      s.shootDown(t);
    };
    const blocked = !!d && Math.hypot(d.x - me.x, d.y - me.y) < 4.4 && (d.x - me.x) * ux + (d.y - me.y) * uy > 0;
    const side = d && (d.x - me.x) * uy - (d.y - me.y) * ux > 0 ? 1 : -1;
    const run = (bend: number) => s.stick(t, ux * Math.cos(bend) - uy * Math.sin(bend), ux * Math.sin(bend) + uy * Math.cos(bend));
    if (left < 1.3) return shoot();
    if (o === "threes") {
      if (read.three && rim < 27 && (open > -0.3 || left < 5)) return shoot();
      return rim > 26 ? run(0) : void s.stick(t, 0, 0);
    }
    if (o === "rim" || o === "moves" || o === "lobs") {
      if (o === "lobs") {
        const l = s.side(0).find((m) => m !== me && s.canLob(me, m));
        if (l) return s.pass(t, l.i);
        const c = s.side(0).find((m) => m !== me && m.cut > 0 && s.beatHisMan(m));
        if (c) return s.pass(t, c.i);
      }
      if (rim < 5 || read.kind === "dunk") return shoot();
      if (o === "moves" && blocked && me.cd === 0) {
        s.stick(t, -uy * side * 0.9 + ux * 0.4, ux * side * 0.9 + uy * 0.4);
        return s.dribble(t);
      }
      return run(blocked ? 0.9 * side : 0);
    }
    const sharp = o === "sharp";
    if (read.kind === "dunk" || (rim < 4.8 && open > -0.7) || (worth >= (sharp ? 1.08 : 0.98) - (left < 5 ? 0.25 : 0) && open > -0.4 && rim < 29)) return shoot();
    let best = -1;
    let top = worth + 0.18;
    for (const m of s.side(0)) {
      if (m === me) continue;
      const r = s.readAt(m, s.openness(m), 0, 0);
      const w = r.base * (r.three ? 3 : 2) - s.passRisk(me, m).p * 1.5;
      if (w > top) [top, best] = [w, m.i];
    }
    if (best >= 0 && me.caught > 30 && this.rng.next() < (sharp ? 0.45 : 0.3)) return s.pass(t, best);
    if (rim > 24 || left < 8 || this.rng.next() < 0.6) run(blocked ? 0.9 * side : 0);
    else s.stick(t, 0, 0);
    if (blocked && me.cd === 0 && this.rng.next() < (sharp ? 0.35 : 0.2)) s.dribble(t);
  }
}
