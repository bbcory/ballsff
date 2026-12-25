/**
 * Career · Football, arcade look: he comes off. The next snap's line-up with the man replacing him in it: that one runs on to his spot
 * while he jogs to his own bench (the offense's is on the left of the field, the defense's on the right). A picture only: this down is never played, and nothing of it goes back to the game.
 */
import { makeRng, mixSeed } from "@/lib/games/rng";
import type { Lineup } from "@/lib/rebuild/depth";
import type { ArcadeStart } from "@/lib/rebuild/play/arcade";
import { pickOffPlay } from "@/lib/rebuild/play/ai";
import { FIELD_W } from "@/lib/rebuild/play/design";
import { PlaySim, type Ent } from "@/lib/rebuild/play/sim";
import type { Player } from "@/lib/rebuild/types";

/** The snap he comes off for. */
export interface OffFor {
  /** Which of the two line-ups is his. */
  side: "o" | "d";
  off: Lineup;
  def: Lineup;
  los: number;
  down: number;
  togo: number;
  seed: number;
}
/** Seconds until the card about the sideline comes up: the other man is in his place, he is on his way (from the far side he is still jogging behind it). */
export const WALK = 2.3;
const JOG = 7.2;

export class WalkOff {
  readonly sim: PlaySim;
  readonly me: Ent;
  readonly sub: Ent;
  private t = 0;
  private readonly to: [number, number];
  private readonly from: [number, number];
  private readonly on: [number, number];
  private constructor(s: PlaySim, sub: Ent, p: Player) {
    this.sim = s;
    this.sub = sub;
    const left = sub.side === "o";
    this.on = [sub.sx, sub.sy];
    // He goes off behind the line of his own team, the other man comes on a couple of yards nearer to it.
    const back = sub.side === "o" ? -1 : 1;
    const side = left ? -1.4 : FIELD_W + 1.4;
    this.from = [side + (left ? 1 : -1) * Math.max(0, Math.abs(sub.sx - side) - JOG * (WALK - 0.45)), sub.sy - back * 0.8];
    this.to = [side, sub.sy + back * 2.8];
    this.me = { ...sub, id: p.id, p, ab: null, x: sub.sx + (left ? -1 : 1) * 1.2, y: sub.sy + back * 2.6, vx: 0, vy: 0 };
    s.ents.push(this.me);
    s.byId.set(p.id, this.me);
    this.place(0);
  }
  /** Null when that snap has no spot for him (another personnel group). `was` = his own line-up, with him in it. */
  static of(f: OffFor, me: Player, was: Lineup, arcade?: ArcadeStart): WalkOff | null {
    // The same play lined up twice, without him and with him: whoever stands in his spot is the man in for him. (A line-up lists the backups too.)
    const play = pickOffPlay(f.down, f.togo, f.los, makeRng(mixSeed(f.seed, "walk")));
    const line = (off: Lineup, def: Lineup) => new PlaySim({ off, def, play, look: "zone", los: f.los, rng: makeRng(mixSeed(f.seed, "walk-sim")), ...(arcade ? { arcade } : {}) });
    const s = line(f.off, f.def);
    const role = (f.side === "o" ? line(was, f.def) : line(f.off, was)).byId.get(me.id)?.role;
    const sub = s.ents.find((e) => e.side === f.side && e.role === role);
    return sub && !s.byId.has(me.id) ? new WalkOff(s, sub, me) : null;
  }
  get done() {
    return this.t >= WALK;
  }
  /** One sixtieth of a second. */
  step() {
    this.place(this.t + 1 / 60);
  }
  private place(t: number) {
    this.t = t;
    const go = (e: Ent, a: readonly [number, number], b: readonly [number, number], t0: number, t1: number) => {
      const [u, v] = [Math.max(0, Math.min(1, (t - t0) / (t1 - t0))), Math.max(0, Math.min(1, (t - 1 / 60 - t0) / (t1 - t0)))];
      // Into it and out of it.
      const s = (k: number) => k * k * (3 - 2 * k) * 0.35 + k * 0.65;
      const [x, y] = [a[0] + (b[0] - a[0]) * s(u), a[1] + (b[1] - a[1]) * s(u)];
      const moving = u > 0 && u < 1;
      e.vx = moving ? (x - (a[0] + (b[0] - a[0]) * s(v))) * 60 : 0;
      e.vy = moving ? (y - (a[1] + (b[1] - a[1]) * s(v))) * 60 : 0;
      [e.x, e.y] = [x, y];
      e.pose = moving ? "run" : "set";
      e.dir = moving ? Math.atan2(e.vx, e.vy) : e.side === "o" ? 0 : Math.PI;
    };
    const start: [number, number] = [this.on[0] + (this.sub.side === "o" ? -1.2 : 1.2), this.on[1] + (this.sub.side === "o" ? -2.6 : 2.6)];
    go(this.me, start, this.to, 0.1, 0.1 + Math.max(0.9, Math.abs(this.to[0] - start[0]) / JOG));
    go(this.sub, this.from, this.on, 0.35, WALK - 0.1);
  }
}
