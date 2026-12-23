/**
 * Career · Football · a scripted thumb for one player: how an ordinary person plays him, for tests and for the
 * simulated-careers script. `skill` 0…1 is how well the timed presses are hit (cuts, catches, moves). Uses its own
 * random numbers, never the down's.
 */
import type { Rng } from "@/lib/games/rng";
import { botRun, botStep } from "@/lib/rebuild/play/sim";
import type { CareerDown } from "./down";

export function autoStep(d: CareerDown, skill: number, rng: Rng) {
  const { sim, me } = d;
  if (sim.result) return;
  if (sim.phase === "pre") return void sim.snap();
  if (d.job === "qb") {
    // The engine's average passer is the average thumb.
    if (sim.phase === "live" || (sim.phase === "run" && sim.scramble)) botStep(sim);
    return;
  }
  if (d.job === "skill") {
    if (d.mine) return void botRun(sim);
    const nb = sim.phase === "live" ? sim.nextBreak() : null;
    // One try at each cut, as he arrives.
    if (nb && nb.eta < 0.12 && nb.eta > 0.08 && rng.next() < skill) sim.cut();
    const air = sim.ball.air;
    if (air && air.to === me.id && air.dur - air.t < 0.2 && air.dur - air.t > 0.17 && rng.next() < skill) sim.grab();
    return;
  }
  // Defense: let him do his job, play the ball when it comes his way, hit the man with the ball when he's there.
  const air = sim.ball.air;
  if (air && Math.hypot(me.x - air.x1, me.y - air.y1) < 2.6 && air.dur - air.t < 0.3 && air.dur - air.t > 0.27 && rng.next() < skill) sim.playBall(rng.next() < 0.25 ? 1 : 0);
  const c = sim.phase === "run" ? sim.carrier() : undefined;
  if (c && Math.hypot(me.x - c.x, me.y - c.y) < 1.4 && rng.next() < skill * 0.2) sim.lunge();
}

/** Play a whole down with the scripted thumb. */
export function autoDown(d: CareerDown, skill: number, rng: Rng) {
  for (let i = 0; i < 60 * 16 && !d.sim.result; i++) {
    autoStep(d, skill, rng);
    d.step();
  }
  return d.report();
}
