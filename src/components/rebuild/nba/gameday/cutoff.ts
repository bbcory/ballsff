/**
 * The man who slides with the ball and stays in front of it (`ArcadeRules.ahead`): the two moments of his that nobody announces, read off the game a
 * step at a time. Run into for the first time by somebody who was really coming, and beaten, on his feet, with the ball going by. Pure: it only looks.
 */
import { rimDist } from "@/lib/rebuild/nba/play/court";
import type { Ent, HoopSim } from "@/lib/rebuild/nba/play/sim";

export const CUT = {
  /** Feet between them when they touch, and how far apart they have to have been since for it to be a new one. */
  touch: 2.5,
  apart: 3.6,
  /** How fast he has to have been coming at him in the last few steps (feet a second). */
  coming: 8,
  steps: 6,
  /** At full speed (feet a second); and how much of it went past him rather than at him (0 to 1), for it to be his shoulder: `either` in between. */
  hard: 20,
  side: 0.6,
  either: 0.35,
  /** By him: so much nearer to the rim (the rules' own `isPast`), this fast, and no further away than this. */
  past: 1.2,
  going: 7,
  near: 7,
  /** Steps before the same man does either again. */
  rest: 45,
} as const;
/** `how` he takes it: on his chest, on the shoulder it goes by, or hard, at full speed. */
export type How = "chest" | "left" | "right" | "hard";
export type Cut = { k: "bump" | "open"; i: number; by: number; how?: How };

export class CutOff {
  private h = -1;
  private d = -1;
  private n = -1;
  private came: number[] = [];
  private ran: number[] = [];
  private took: How | "" = "";
  private free = false;
  private past = true;
  private last = -999;
  see(sim: HoopSim): Cut | null {
    if (sim.n === this.n) return null;
    this.n = sim.n;
    // (And in the park under the court's rules, where he slides along too: lib/park/game/onball.ts.)
    const on = (!!(sim.arc?.rules as { ahead?: unknown } | undefined)?.ahead || !!(sim.park?.rules.court && !sim.park.check)) && sim.phase === "live";
    // (With the ball in his hands: one it is still on its way to hasn't run by anybody.)
    const h = on && sim.ball.state === "held" ? sim.ents[sim.ball.holder] : undefined;
    const d = h ? sim.ents[h.man] : undefined;
    if (!h || !d || d.side === h.side) {
      this.h = -1;
      return null;
    }
    const by = (a: Ent) => rimDist(a.x, a.y);
    const past = by(h) < by(d) - CUT.past;
    const [dx, dy] = [d.x - h.x, d.y - h.y];
    const l = Math.hypot(dx, dy) || 1;
    if (h.i !== this.h || d.i !== this.d) {
      // (Somebody else's man now: nothing of what was counts.)
      [this.h, this.d, this.past, this.free, this.came, this.ran] = [h.i, d.i, past, l > CUT.touch, [], []];
      return null;
    }
    const was = this.past;
    this.past = past;
    const came = Math.max(0, ...this.came);
    this.came.push((h.vx * dx + h.vy * dy) / l);
    if (this.came.length > CUT.steps) this.came.shift();
    const ran = Math.max(0, ...this.ran);
    const v = Math.hypot(h.vx, h.vy);
    this.ran.push(v);
    if (this.ran.length > CUT.steps) this.ran.shift();
    const up = d.stun <= 0 && !d.down && d.jump <= 0 && !h.shot;
    const rested = sim.n - this.last > CUT.rest;
    if (past && !was && up && rested && l < CUT.near && Math.hypot(h.vx, h.vy) > CUT.going) {
      this.last = sim.n;
      return { k: "open", i: d.i, by: h.i };
    }
    if (l > CUT.apart) this.free = true;
    if (l < CUT.touch && this.free) {
      this.free = false;
      if (up && !past && rested && came > CUT.coming) {
        this.last = sim.n;
        // (Which way it goes by him, as he stands facing him: + is his left.)
        const by_ = v > 1 ? (h.vy * dx - h.vx * dy) / (l * v) : 0;
        const much = Math.abs(by_);
        // (In between it could be either: then not what it was last time.)
        const over = much > CUT.side || (much > CUT.either && this.took === "chest");
        this.took = ran > CUT.hard ? "hard" : over ? (by_ > 0 ? "left" : "right") : "chest";
        return { k: "bump", i: d.i, by: h.i, how: this.took };
      }
    }
    return null;
  }
}
