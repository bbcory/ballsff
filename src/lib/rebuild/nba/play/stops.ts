/**
 * Rebuild NBA · Gameday — where play stops in a career game (`CareerRules.stops`, off unless it is passed). Pure and seeded.
 *
 * A man only leaves or enters while the ball is dead: at the line, on a whistle, in a timeout, at the horn. In the game that never
 * stops (flow.ts) that is about once a quarter, so while somebody is waiting at the scorer's table the next natural chance becomes a
 * whistle: contact that would have been let go is called, a loose ball goes off a hand and out, a lost ball is blown dead. It never
 * costs anybody anything: the ball goes to the team that was about to have it. With nobody waiting nothing is any different.
 *
 * A timeout is asked for (`ask`) and comes as soon as one may be taken: with the ball in hand and nobody going up with it, as it is
 * about to be taken out after a basket, or on a whistle. The same team brings it in again, against a set defense.
 */
import { HZ, type HoopSim } from "./sim";

export type StopWhy = "foul" | "out" | "clock" | "timeout";
export interface Stop {
  why: StopWhy;
  /** Whose ball it is when play starts again. */
  ball: 0 | 1;
  /** A timeout: whose. */
  team?: 0 | 1;
}
export const STOP = {
  /** Steps from the whistle to play starting again (whatever is shown in between takes no game time at all). */
  steps: 40,
  /** Steps he has been waiting at the table before the referee looks for a chance, and how often a loose ball then goes out. */
  look: 120,
  out: 0.6,
  /** Legs everybody gets back in a timeout. */
  legs: 0.1,
} as const;

export class Stops {
  /** The step somebody has been waiting at the table since, or -1. */
  since = -1;
  asked: 0 | 1 | null = null;
  /** The man at the table (his place on the roster), or -1. */
  relief = -1;
  now: Stop | null = null;
  /** Substitutions on the person's player may be made right now. */
  open = false;
  /** The table is ready and it is time to look for a whistle. */
  looking(sim: HoopSim) {
    return this.since >= 0 && sim.n - this.since >= STOP.look;
  }
}

const freeze = (sim: HoopSim) => {
  for (const e of sim.ents) {
    e.act = "idle";
    e.shot = null;
    e.mv = 0;
  }
  if (sim.arc) {
    sim.arc.tell = null;
    sim.arc.out = null;
  }
};

/** Play stops, and `ball` will have it when it starts again. */
export function stopFor(sim: HoopSim, why: StopWhy, ball: 0 | 1, team?: 0 | 1) {
  const s = sim.stops!;
  s.now = { why, ball, ...(team === undefined ? {} : { team }) };
  sim.phase = "dead";
  sim.deadT = 0;
  sim.reb = false;
  freeze(sim);
  if (why === "timeout") {
    s.asked = null;
    for (const t of [0, 1] as const) sim.energy[t].forEach((v, k) => (sim.energy[t][k] = Math.min(1, v + STOP.legs)));
  }
  sim.events.push({ k: "stop", n: sim.n, why, ...(team === undefined ? {} : { team }) });
}

/** A ball coming off the rim or loose on the floor, just before somebody gets it: out of bounds instead? `to` = who was about to have it. */
export function goesOut(sim: HoopSim, to: { i: number; team: 0 | 1 }): boolean {
  const s = sim.stops;
  // (Never one that is his: a rebound he went and got is his rebound.)
  if (!s || !s.looking(sim) || sim.gclock <= 3 * HZ || to.i === sim.me()?.i || sim.rng.next() >= STOP.out) return false;
  stopFor(sim, "out", to.team);
  return true;
}

/** May a timeout be called on this step? */
export function mayStop(sim: HoopSim, team: 0 | 1): boolean {
  if (sim.phase !== "live" || sim.gclock <= 1.5 * HZ || sim.gclock <= 0) return false;
  const b = sim.ball;
  const out = sim.arc?.out;
  // The team it was scored on, before it is thrown in.
  if (out) return out.taken ? sim.offTeam === team && b.state === "held" : sim.offTeam !== team;
  const h = b.state === "held" ? sim.ents[b.holder] : null;
  return !!h && h.team === team && h.act === "idle" && h.mv <= 0 && !h.shot && !sim.arc?.tell;
}

/** Once a step, while the ball is live. True = it is not any more. */
export function askStep(sim: HoopSim): boolean {
  const s = sim.stops!;
  if (s.asked === null || !mayStop(sim, s.asked)) return false;
  stopFor(sim, "timeout", s.asked, s.asked);
  return true;
}
