/**
 * Park football · a computer team without the ball: its free man, the one a person would be (the middle until the count, then the rusher).
 * The other four are the down's own coverage. He plays through the doors a person's thumb has (move, jump a route, go for the ball, hit,
 * wrap), sees what a defender's screen shows a reaction late, and guesses when nothing is shown. Its dice are its own.
 */
import type { Rng } from "@/lib/games/rng";
import type { Ent, PlaySim } from "@/lib/rebuild/play/sim";
import type { Mind } from "./mind";

interface Frame {
  eyes: string | null;
  jump: boolean;
  locked: boolean;
  tell: number;
  air: { left: number; x: number; y: number } | null;
  duel: { id: string; eta: number } | null;
}
const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

export class FootFree {
  private film: Frame[] = [];
  private readonly delay: number;
  private readonly miss: number;
  private jumped = false;
  private ballAt = -1;
  private rushAt = 0;
  private act = "";

  /** `sit`: he never rushes. He stays under the short throws and goes where the passer looks (for measuring what that is worth). */
  constructor(private mind: Mind, private rng: Rng, private sit = false) {
    this.delay = Math.round(Math.max(0.2, mind.react + rng.normal() * 0.03) * 60);
    this.miss = (1 - mind.read) * 0.35;
  }
  private timing() {
    return Math.max(0.01, 0.11 + this.rng.normal() * (0.14 - this.mind.read * 0.09));
  }

  /** Call once a step, before the down is stepped. The down must have been told he is the played man (`sim.control`). */
  step(sim: PlaySim) {
    const me = sim.userDef ? sim.byId.get(sim.userDef) : undefined;
    const air = sim.ball.air;
    this.film.push({ eyes: sim.eyes, jump: sim.canJump, locked: !!sim.lockedBy, tell: sim.tellNow, air: air ? { left: air.dur - air.t, x: air.x1, y: air.y1 } : null, duel: sim.duel ? { id: sim.duel.id, eta: sim.duel.eta } : null });
    const old = this.film[this.film.length - 1 - this.delay];
    const now = this.film[this.film.length - 1]!;
    if (!me || !old || sim.result) return;
    const r = this.rng;
    const go = (x: number, y: number) => {
      const n = gap({ x, y }, me) || 1;
      sim.moveDef((x - me.x) / n, (y - me.y) / n);
    };
    if (old.locked && sim.t >= this.rushAt) {
      this.rushAt = sim.t + 0.5 + r.next() * 0.25;
      sim.rushMove(r.next() < this.mind.read ? old.tell : r.int(3));
    }
    if (sim.phase === "live") {
      if (this.sit) {
        const at = old.eyes ? sim.byId.get(old.eyes) : undefined;
        if (sim.tick % 8 === 0) at && at.y < 12 ? go(at.x + at.vx * 0.3, at.y + at.vy * 0.3) : go(20, 5);
      } else if (sim.rushes(me)) {
        if (!old.locked && sim.tick % 8 === 0) go(sim.qb.x, sim.qb.y);
        return;
      }
      // He jumps what the passer is pulling toward, when it is his to jump.
      const to = old.eyes ? sim.byId.get(old.eyes) : undefined;
      if (to && !this.jumped && old.jump && (me.man ? me.man === to.id : gap(to, me) < 9)) {
        this.jumped = true;
        if (r.next() < this.mind.read * 0.75) sim.jumpRoute();
      }
      return;
    }
    if (now.air) {
      const land = { x: now.air.x, y: now.air.y };
      if (this.ballAt < 0) {
        if (sim.tick % 8 === 0) sim.moveDef(0, 0);
        if (old.air) this.ballAt = r.next() < this.miss ? 0 : this.timing();
        return;
      }
      if (this.ballAt > 0 && now.air.left <= this.ballAt) {
        this.ballAt = 0;
        if (gap(me, land) < 3) sim.playBall(r.next() < (this.mind.read > 0.75 && gap(me, land) < 1.2 ? 0.4 : 0.15) ? 1 : 0);
      }
      return;
    }
    const c = sim.carrier();
    if (!c) return;
    const d = gap(me, c);
    if (sim.tick % 8 === 0) {
      const lead = Math.min(1, d / 9);
      go(c.x + c.vx * lead, c.y + c.vy * lead);
    }
    if (sim.ball.held !== c.id) return;
    const w = now.duel && now.duel.id === me.id ? now.duel : null;
    if (!w) {
      if (d > 4) this.act = "";
      return;
    }
    // Nothing tells him what the runner will do: mostly the safe one, the hit when he feels sure.
    if (!this.act && w.eta <= 0.3 + r.normal() * (0.14 - this.mind.read * 0.09)) {
      this.act = "sent";
      if (r.next() < this.miss) return;
      this.hit(sim, c, r.next() < 0.5 + this.mind.read * 0.25);
    }
  }
  private hit(sim: PlaySim, _c: Ent, wrap: boolean) {
    if (wrap) sim.wrap();
    else sim.lunge();
  }
}
