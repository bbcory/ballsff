/**
 * Park football · a corner who follows like a man (free football, FREE-FOOTBALL.md rule 5). Pure.
 *
 * No states and no duel: he runs with the man he has. What he knows of that man is a moment old: he sees a change of direction a quarter to
 * nearly half a second late (his ratings), and his own feet turn at their own speed. So a real cut gets a step on him and a rounded one
 * does not, and nothing here decides that with dice. When the ball is up he goes to where it comes down and jumps for it with the same
 * button a person has.
 *
 * It steers ONE defender through the engine's own stick (`control` + `moveDef`), exactly as a thumb would: nothing in the engine changes.
 */
import type { PlaySim } from "@/lib/rebuild/play/sim";
import type { Player } from "@/lib/rebuild/types";

export const FOLLOW = {
  /** How late he sees a change of direction, in seconds: the best eyes and the worst. */
  late: [0.25, 0.45] as const,
  /** How fast his own direction comes round, in turns of a quarter circle a second: the best feet and the worst. */
  turn: [5.2, 3.2] as const,
  /** He plays this far off his man's up-field shoulder, in yards. */
  off: 1.1,
  /** Inside this he matches his man's pace instead of sprinting through him. */
  near: 1.4,
  /** He leaves his feet this long before the ball arrives (the jump's way up), give or take by his ratings. */
  jump: 0.3,
};
const A = (p: Player, ...ks: string[]) => ks.reduce((s, k) => s + ((p.a as Record<string, number> | undefined)?.[k] ?? 72), 0) / ks.length;
const unit = (v: number) => Math.max(0, Math.min(1, (v - 60) / 35));

export interface Seen {
  t: number;
  x: number;
  y: number;
}
export class Follower {
  /** Seconds late, and radians a second. */
  readonly late: number;
  readonly turn: number;
  private trail: Seen[] = [];
  private dir: number | null = null;
  private went = false;

  constructor(
    readonly me: string,
    readonly man: string,
    corner: Player,
  ) {
    const [eyes, feet] = [unit(A(corner, "awr", "man")), unit(A(corner, "agi", "acc"))];
    this.late = FOLLOW.late[1] + (FOLLOW.late[0] - FOLLOW.late[1]) * eyes;
    this.turn = (FOLLOW.turn[1] + (FOLLOW.turn[0] - FOLLOW.turn[1]) * feet) * (Math.PI / 2);
  }

  /** Where he thinks his man is going: where the man was `late` ago, carried on the way he was then running. */
  thinks(t: number): [number, number] | null {
    const tr = this.trail;
    if (!tr.length) return null;
    let i = tr.length - 1;
    while (i > 0 && tr[i]!.t > t - this.late) i--;
    const [a, b] = [tr[Math.max(0, i - 3)]!, tr[i]!];
    const dt = Math.max(1e-3, b.t - a.t);
    const [vx, vy] = i > 0 ? [(b.x - a.x) / dt, (b.y - a.y) / dt] : [0, 0];
    const ago = t - b.t;
    return [b.x + vx * ago, b.y + vy * ago];
  }

  /** The stick for this step: [x, y], length 0 to 1. `to`: where he wants to be; `at`: where he is; `dt`: seconds. */
  stick(at: [number, number], to: [number, number], dt: number): [number, number] {
    const [dx, dy] = [to[0] - at[0], to[1] - at[1]];
    const far = Math.hypot(dx, dy);
    if (far < 0.15) return [0, 0];
    const want = Math.atan2(dy, dx);
    if (this.dir === null) this.dir = want;
    let d = want - this.dir;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const step = this.turn * dt;
    this.dir += Math.max(-step, Math.min(step, d));
    // (Turning hard he is slower: a man can't sprint through a cut.)
    const pace = Math.min(1, far / FOLLOW.near) * (1 - 0.45 * Math.min(1, Math.abs(d) / Math.PI));
    return [Math.cos(this.dir) * pace, Math.sin(this.dir) * pace];
  }

  /** One step of the down: look, then steer, then the ball. */
  step(sim: PlaySim, dt = 1 / 60) {
    const [c, r] = [sim.byId.get(this.me), sim.byId.get(this.man)];
    if (!c || !r || sim.result || c.stun > 0) return;
    if (sim.userDef !== this.me) sim.control(this.me);
    this.trail.push({ t: sim.t, x: r.x, y: r.y });
    if (this.trail.length > 240) this.trail.shift();
    const air = sim.ball.air;
    if (sim.phase === "air" && air) {
      // The ball is up: to where it comes down (he sees that late too), and up for it as it arrives.
      const seen = air.t >= this.late;
      const to: [number, number] = seen ? [air.x1, air.y1] : (this.thinks(sim.t) ?? [r.x, r.y]);
      sim.moveDef(...this.stick([c.x, c.y], to, dt));
      if (!this.went && air.to === this.man && air.dur - air.t <= FOLLOW.jump) (this.went = true), sim.playBall(0);
      return;
    }
    if (sim.phase !== "live") return void sim.moveDef(0, 0);
    const at = this.thinks(sim.t) ?? [r.x, r.y];
    // (Up the field of him and a shade inside: between his man and the goal line.)
    const inside = Math.sign(sim.qb.x - at[0]) * 0.4;
    sim.moveDef(...this.stick([c.x, c.y], [at[0] + inside, at[1] + FOLLOW.off], dt));
  }
}
