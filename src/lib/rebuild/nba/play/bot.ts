/**
 * Rebuild NBA · Gameday — scripted thumbs, for tests and balance runs (no screen). They press the same inputs a
 * person does, so what they measure is what a person gets.
 */
import type { Rng } from "@/lib/games/rng";
import type { HoopSim } from "./sim";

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
