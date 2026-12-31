/**
 * Career · Basketball engine — a scripted thumb for the one player a person plays. For tests and the balance and
 * career scripts only (no screen): it presses the same inputs a person does, so what it measures is what a person
 * gets. `skill` 0…1 is how good the thumb is (release timing, shot choice, how often it does the right thing).
 */
import type { Rng } from "@/lib/games/rng";
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import { CALLS, HZ, type HoopSim } from "@/lib/rebuild/nba/play/sim";

export class Thumb {
  private relAt = -1;
  private last = 0;
  constructor(
    readonly sim: HoopSim,
    readonly rng: Rng,
    readonly skill = 0.7,
    /** The most times he calls for the ball in one possession, as a person would; left out, as often as ever. */
    readonly calls = Infinity,
  ) {}
  private asked = 0;
  private trip = -1;

  /** Call before every game step. */
  press() {
    const sim = this.sim;
    const c = sim.career;
    if (!c || sim.phase === "final") return;
    const me = sim.me();
    const t = c.team;
    if (!me) return;
    const has = sim.ball.state === "held" && sim.ball.holder === me.i;
    // A shot going up: let go near the top.
    if (me.shot && me.shot.rel < 0 && !me.shot.auto) {
      if (this.relAt < 0) this.relAt = Math.max(2, me.shot.ideal + Math.round(this.rng.normal() * (7 - this.skill * 5.5)));
      if (me.shot.t >= this.relAt) {
        sim.shootUp(t);
        this.relAt = -1;
      }
      return;
    }
    this.relAt = -1;
    if (sim.phase === "ft") {
      if (has && sim.ft && sim.ft.wait === 0 && me.act === "idle") sim.shootDown(t);
      return;
    }
    if (sim.phase !== "live") return;
    if (me.side === 1) {
      // Defense: the computer keeps him on his man; go up with a shot near him and reach now and then.
      sim.stick(t, 0, 0);
      const sh = sim.ents.find((o) => o.side === 0 && o.shot && o.shot.rel < 0);
      if (sh && Math.hypot(sh.x - me.x, sh.y - me.y) < 6 && me.jump === 0 && sh.shot!.t > 8 && this.rng.next() < 0.2 + this.skill * 0.5) sim.contest(t);
      const h = sim.handler();
      if (h && h.man === me.i && h.mv > 0 && h.mv < 10 && this.rng.next() < this.skill * 0.12) sim.steal(t);
      if (sim.loose() && Math.hypot(sim.ball.x - me.x, sim.ball.y - me.y) < 3 && sim.ball.z < 12 && me.jump === 0) sim.contest(t);
      return;
    }
    if (sim.loose()) {
      if (Math.hypot(sim.ball.x - me.x, sim.ball.y - me.y) < 3 && sim.ball.z < 12 && me.jump === 0) sim.shootDown(t);
      return;
    }
    if (sim.n - this.last < 6) return;
    this.last = sim.n;
    const rim = rimDist(me.x, me.y);
    if (!has) {
      // Off the ball: stay in his spot, call for it when open, cut now and then.
      const dx = me.tx - me.x;
      const dy = me.ty - me.y;
      const d = Math.hypot(dx, dy);
      sim.stick(t, d > 1.2 ? dx / d : 0, d > 1.2 ? dy / d : 0);
      const open = sim.openness(me);
      const roll = this.rng.next();
      if (sim.trips !== this.trip) (this.trip = sim.trips), (this.asked = 0);
      if (open > 0.15 && rim < 27 && roll < 0.25 && this.asked < this.calls) sim.call(t, CALLS.ball), this.asked++;
      else if (roll < 0.012 * this.skill && rim > 16) sim.call(t, CALLS.cut);
      else if (roll > 0.992 && me.pl.ht >= 80) sim.call(t, CALLS.pick);
      if (me.cut > 0) sim.stick(t, (CT.rimX - me.x) / (rim || 1), (CT.rimY - me.y) / (rim || 1));
      return;
    }
    const left = sim.hurry();
    const read = sim.peek(me);
    const worth = read.base * (read.three ? 3 : 2);
    const open = sim.openness(me);
    // A poor thumb forces one now and then.
    const wild = this.rng.next() < (1 - this.skill) * 0.05;
    const bar = wild ? 0 : 1.0 - (1 - this.skill) * 0.2 - (left < 6 ? 0.25 : 0);
    if (left < 1.5 || read.kind === "dunk" || (worth >= bar && (wild || open > -0.5) && rim < 30) || (rim < 4.8 && open > -0.7)) {
      sim.stick(t, 0, 0);
      sim.shootDown(t);
      return;
    }
    // A better look than his own: throw it.
    let best = -1;
    let top = worth + 0.18;
    for (const m of sim.side(0)) {
      if (m === me) continue;
      const r = sim.readAt(m, sim.openness(m), 0, 0);
      const w = r.base * (r.three ? 3 : 2) - sim.passRisk(me, m).p * 1.5;
      if (w > top) [top, best] = [w, m.i];
    }
    if (best >= 0 && me.caught > 40 && this.rng.next() < 0.25 + this.skill * 0.3) {
      sim.pass(t, best);
      return;
    }
    // Otherwise go at the rim, around his man, with a move when he is in the way.
    const d = sim.ents[me.man];
    const ux = (CT.rimX - me.x) / (rim || 1);
    const uy = (CT.rimY - me.y) / (rim || 1);
    const blocked = !!d && Math.hypot(d.x - me.x, d.y - me.y) < 4.2 && (d.x - me.x) * ux + (d.y - me.y) * uy > 0;
    const side = d && (d.x - me.x) * uy - (d.y - me.y) * ux > 0 ? 1 : -1;
    const bend = blocked ? 0.9 * side : 0;
    const go = rim > 24 || left < 8 || this.rng.next() < 0.5;
    sim.stick(t, go ? ux * Math.cos(bend) - uy * Math.sin(bend) : 0, go ? ux * Math.sin(bend) + uy * Math.cos(bend) : 0);
    if (blocked && me.cd === 0 && this.rng.next() < 0.2) sim.dribble(t);
  }
}
