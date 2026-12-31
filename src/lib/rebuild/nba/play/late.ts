/**
 * Rebuild NBA · Gameday — the end of a close game, played as a coach would have it (NEXT.md 194). Pure.
 *
 * Only for the computer's players, in a new-look career or franchise game played by hand (`lateWise`): behind, they foul; tied or ahead,
 * they keep the ball; down three, they look for the three. Nobody a person is moving is touched. Online, ranked, the Park, the old look
 * and the simulated game never set it. No window, contest or make chance changes: only what they choose to do.
 */
import type { Ent, HoopSim } from "./sim";

/** Seconds of game clock, but `reach` (feet) and `held` (steps the man has had it before anybody grabs him). */
export const LATE = { foul: 35, foulBy: 9, reach: 5.5, held: 45, last: 24, go: 6, milk: 45, shotAt: 4, three: 30, hold: 4.5, twoFrom: 29, twoBy: 37 } as const;

const HZ = 60;
const on = (sim: HoopSim) => !!sim.opts.lateWise && sim.game && sim.q >= 4 && sim.phase === "live";
const person = (sim: HoopSim, e: Ent) => (sim.career ? e === sim.me() : sim.human[e.side] && sim.ctrl[e.side] === e.i);
const lead = (sim: HoopSim, e: Ent) => sim.score[e.team]! - sim.score[1 - e.team]!;

/** He keeps it and waits: ahead he runs the clock down, tied he holds for the last shot. */
export function stalls(sim: HoopSim, h: Ent, dunk: boolean): boolean {
  if (!on(sim) || person(sim, h)) return false;
  const left = sim.gclock / HZ;
  const shot = sim.hurry();
  if (shot <= 2.5 || left <= 2.5) return false;
  const up = lead(sim, h);
  if (up > 0) return left <= LATE.milk && !dunk && (shot > LATE.shotAt || left < shot);
  return up === 0 && left <= LATE.last && left > LATE.go;
}

/** Down three with little time: only a three will do. */
export const hunts = (sim: HoopSim, h: Ent): boolean => on(sim) && !person(sim, h) && lead(sim, h) === -3 && sim.gclock <= LATE.three * HZ && sim.gclock > 0;

/** May he not take this one now? (Never when a clock is about to run out on him.) */
export function holds(sim: HoopSim, h: Ent, read: { kind: string; three: boolean }): boolean {
  if (stalls(sim, h, read.kind === "dunk")) return true;
  return hunts(sim, h) && !read.three && sim.hurry() > 2.5 && sim.gclock > 3 * HZ;
}

/**
 * The end of any quarter, for the computer's players in a game against the computer (`like`). "hold": the last possession is his side's (no
 * more game clock than shot clock), so it waits and goes at the end. "quick": shoot soon, because it gets the ball back after the other
 * side's 24 (two for one), or because it is behind with the game going.
 */
export function clockSense(sim: HoopSim, h: Ent): "hold" | "quick" | null {
  if (!sim.game || sim.career || !sim.opts.arcade?.like || sim.phase !== "live" || person(sim, h) || sim.gclock <= 0) return null;
  const left = sim.gclock / HZ / sim.clockRate();
  const up = lead(sim, h);
  const behind = sim.q >= 4 && up < 0;
  if (left <= sim.clock / HZ + 0.5) return (behind && left > LATE.hold + 4) || left <= LATE.hold ? "quick" : "hold";
  if (behind && left <= LATE.last) return "quick";
  return left >= LATE.twoFrom && left <= LATE.twoBy && !(sim.q >= 4 && up > 0) ? "quick" : null;
}

/** Who has had the ball, and since when. */
const HAS = new WeakMap<HoopSim, { i: number; n: number }>();

/** Once a step: the computer behind goes and gets him. */
export function lateFoul(sim: HoopSim) {
  if (!on(sim)) return;
  const b = sim.ball;
  if (b.state !== "held") return void HAS.delete(sim);
  const h = sim.ents[b.holder]!;
  let has = HAS.get(sim);
  if (!has || has.i !== h.i) HAS.set(sim, (has = { i: h.i, n: sim.n }));
  const left = sim.gclock / HZ;
  if (left > LATE.foul || left < 1.5 || h.act !== "idle") return;
  const up = lead(sim, h);
  if (up < 1 || up > LATE.foulBy) return;
  let d: Ent | null = null;
  let near = 99;
  for (const x of sim.ents) {
    if (x.side === h.side || x.down || x.stun > 0 || x.st.pf >= 5 || person(sim, x)) continue;
    const r = Math.hypot(x.x - h.x, x.y - h.y);
    if (r < near) [d, near] = [x, r];
  }
  if (!d) return;
  d.tx = h.x;
  d.ty = h.y;
  // Fouls to give: the whistle only stops the clock. In the bonus it is two at the line.
  if (near < LATE.reach && sim.n - has.n >= LATE.held) sim.whistle(h, d, sim.fouls[d.side] >= 4 ? 2 : 0, "reach", true);
}
