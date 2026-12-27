/**
 * Career · Football · what his thumb did (arcade). A game's mark goes by what came of a down, and most of that is his ratings, his team and luck: over a
 * season a good thumb and a lazy one end up two points apart. This looks only at what was asked of the PERSON and how he answered: the man about to
 * tackle him, the throw he picked, the break of his route, the runner showing a cut, the run to the ball. Each is 0 (nothing, or the wrong thing) to
 * 1 (right and in time). It watches and never changes a down, and uses none of its dice. Pure.
 */
import { ARC, BEATS } from "@/lib/rebuild/play/arcade";
import type { Ent, PlaySim } from "@/lib/rebuild/play/sim";

/** A tackler has to be there to be seen this long before he counts: nobody answers one who comes out of nowhere. */
const SEEN = 0.3;
const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

export class Hands {
  /** Everything asked of him this down, 0…1 each. */
  readonly did: number[] = [];
  private duel: { id: string; since: number; eta: number; got: number } | null = null;
  private moved = -9;
  private hitT = 0;
  private wrapT = 0;
  private end: number | null | undefined;
  private wp = 0;
  private breakAt = -9;
  private cutAt = -9;
  private cutWas = 0;
  private ball: { got: number } | null = null;
  private lock: { id: string; since: number; answered: boolean } | null = null;
  private runner: { got: number } | null = null;
  private ran = 0;
  private could = 0;
  private free: { id: string; got: boolean } | null = null;
  private threw = false;
  private fit = -1;
  private wasBlocking = 0;

  constructor(
    private readonly sim: PlaySim,
    private readonly me: Ent,
    private readonly job: "qb" | "skill" | "def",
    /** He lets the game run his routes (a setting): the breaks aren't his to press. */
    private readonly help = false,
  ) {}

  private add(v: number) {
    this.did.push(Math.max(0, Math.min(1, v)));
  }

  /** After every step: what happened in it, and what he pressed before it. */
  watch(events: readonly string[]) {
    const { sim, me } = this;
    const mine = sim.carrier()?.id === me.id && sim.ball.held === me.id;
    if (this.job === "def") this.defense(events);
    else {
      if (mine) this.carry(events);
      else this.settle();
      if (this.job === "qb") this.passer(events);
      else this.route(events);
    }
  }

  /** With the ball: every man about to tackle him shows how he comes. The right move, in time. */
  private carry(events: readonly string[]) {
    const { sim } = this, w = sim.duel;
    if (this.duel && (!w || w.id !== this.duel.id)) this.settle();
    if (w && !this.duel) this.duel = { id: w.id, since: sim.t, eta: w.eta, got: 0 };
    if (!this.duel) return;
    if (w) this.duel.eta = Math.min(this.duel.eta, w.eta);
    // (A press leaves no word of its own behind: what he is in the middle of says it.)
    const mv = sim["mv"];
    if (mv && w && mv.at !== this.moved) {
      this.moved = mv.at;
      this.duel.got = Math.max(this.duel.got, (BEATS[mv.kind][w.how] / 2) * (w.eta <= ARC.perfect ? 1 : w.eta <= ARC.active[mv.kind] ? 0.75 : 0.3));
    }
    for (const e of events) {
      if (e.startsWith("beat:") && e.split(":")[2] === this.me.id) this.duel.got = Math.max(this.duel.got, e.endsWith(":2") ? 1 : 0.75);
    }
  }
  private settle() {
    const d = this.duel;
    this.duel = null;
    if (d && (d.got > 0 || (d.eta < 0.12 && this.sim.t - d.since >= SEEN))) this.add(d.got);
  }

  private passer(events: readonly string[]) {
    const { sim } = this, air = sim.ball.air;
    if (air && !this.threw) {
      this.threw = true;
      const ring = sim.rings[air.to] ?? 0;
      this.add(ring === 2 ? 1 : ring === 1 ? (sim.pressure > 0.6 ? 0.7 : 0.45) : 0);
    }
    // A free rusher nearly on him: slip him or get rid of it.
    const r = sim.phase === "live" ? sim.rusher : null;
    if (r && r.eta < 0.2 && this.free?.id !== r.id) this.free = { id: r.id, got: false };
    for (const e of events) {
      if (e === "read:right") this.add(1);
      else if (e === "read:wrong") this.add(0);
      else if (e.startsWith("beat:dodge")) (this.add(1), (this.free = null));
    }
  }

  private route(events: readonly string[]) {
    const { sim, me } = this;
    if (sim.phase === "live") {
      for (const e of events) if (e.startsWith("cut:") && e !== "cut:fake") [this.cutAt, this.cutWas] = [sim.t, e === "cut:perfect" ? 1 : e === "cut:good" ? 0.75 : 0.25];
      // Past a break of his route: did he plant on it? (The end of a straight one isn't a break.)
      if (me.wp > this.wp && sim.t - this.breakAt > 0.5) this.wp = me.wp;
      if (me.wp > this.wp) {
        this.wp = me.wp;
        const got = sim.t - this.cutAt < 0.35 ? this.cutWas : 0;
        if (got || !this.help) this.add(got);
      }
      if (sim.breaking(me)) this.breakAt = sim.t;
    }
    const air = sim.ball.air;
    if (air?.to === me.id && !this.ball) this.ball = { got: -1 };
    for (const e of events) {
      if (this.ball && e.startsWith("snag:")) this.ball.got = e === "snag:perfect" ? 1 : e === "snag:good" ? 0.75 : 0.2;
      else if (e.startsWith("fit:")) this.fit = Math.max(this.fit, [0.25, 0.65, 1][Number(e.slice(4))] ?? 0);
      else if (e.startsWith("sold:") || e.startsWith("chop:")) this.fit = Math.max(this.fit, 0.8);
    }
    if (sim.blocking && !me.eng) this.wasBlocking++;
  }

  private defense(events: readonly string[]) {
    const { sim, me } = this;
    // Held up: how the blocker is set says which move beats him.
    const b = sim.lockedBy;
    if (b && this.lock?.id !== b.id) this.lock = { id: b.id, since: sim.t, answered: false };
    for (const e of events) {
      if (e.startsWith(`won:${me.id}`)) (this.add(1), this.lock && (this.lock.answered = true));
      else if (e.startsWith(`stuffed:${me.id}`)) (this.add(0), this.lock && (this.lock.answered = true));
      else if (e === `jumpgo:${me.id}`) this.add(1);
      else if (e === `burned:${me.id}`) this.add(0);
      else if (e === "play:perfect" && this.ball) this.ball.got = 1;
      else if (e === "play:good" && this.ball) this.ball.got = 0.65;
      else if (e === `bighit:${me.id}` || e.startsWith(`bighit:${me.id}:`)) this.runner && (this.runner.got = 1);
    }
    // A runner shows what he does next: a cut is wrapped, a man coming through him is hit.
    const [hit, wrap] = [sim["loadT"] > this.hitT, sim["wrapT"] > this.wrapT];
    [this.hitT, this.wrapT] = [sim["loadT"], sim["wrapT"]];
    if ((hit || wrap) && this.runner) this.runner.got = Math.max(this.runner.got, sim.cue === null ? 0.7 : (sim.cue === "cut") === wrap ? 1 : 0.3);
    if (this.lock && !this.lock.answered && b && sim.t - this.lock.since > 1) (this.add(0), (this.lock.answered = true));
    const air = sim.ball.air;
    if (air && gap(me, { x: air.x1, y: air.y1 }) < 2.3 && air.dur - air.t < 0.1) this.ball ??= { got: 0 };
    const c = sim.phase === "run" ? sim.carrier() : undefined;
    if (!c || sim.ball.held !== c.id || b || me.stun > 0) return;
    const d = gap(me, c);
    if (d < 2.2) this.runner ??= { got: 0 };
    else if (d > 3 && c.side === "o") {
      // Nobody else runs him to the ball: is the stick pointing there?
      const [x, y] = sim["defMove"];
      this.could++;
      const lead = Math.min(1, d / 9), [tx, ty] = [c.x + c.vx * lead - me.x, c.y + c.vy * lead - me.y];
      if ((x * tx + y * ty) / (Math.hypot(tx, ty) || 1) > 0.6) this.ran++;
    }
  }

  /** The down is over: what was left open, and the average of it all. Null: nothing was asked of him. */
  done(): number | null {
    return this.end === undefined ? (this.end = this.sum()) : this.end;
  }
  private sum(): number | null {
    const { sim } = this, r = sim.result;
    this.settle();
    if (this.ball) {
      if (this.ball.got >= 0) this.add(this.ball.got);
      // (A ball he couldn't get to asks nothing.)
      else if (r && !/Overthrown|Off target|Out/.test(r.note)) this.add(0);
    }
    if (this.runner) this.add(this.runner.got);
    if (this.could >= 25) this.add((this.ran / this.could) * 1.15);
    if (this.fit >= 0) this.add(this.fit);
    else if (this.wasBlocking > 40) this.add(0);
    if (this.job === "qb") {
      if (r?.kind === "sack" && (sim.t > 3.6 || this.free)) this.add(0);
      else if (r?.kind === "away") this.add(sim.pressure > 0.6 ? 0.85 : 0.4);
    }
    return this.did.length ? this.did.reduce((n, x) => n + x, 0) / this.did.length : null;
  }
}
