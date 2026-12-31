/**
 * The harder trial, guards: a strong team puts its best perimeter defender on the person's player. That man stays closer, takes
 * something off the shot, and a second man comes when the person drives. Only when the career asks for it (`CareerRules.stopper`).
 */
import type { Ent, HoopSim } from "./sim";

/** `gap`: how close he stays, against anybody else. `take`: off the make chance with him within `near` feet. */
export const STOPPER = { gap: 0.8, take: 0.05, near: 5 };

const worth = (d: Ent): number => d.pl.a.pdf + d.pl.a.ath * 0.3;

/** Is this their man on him? */
export const stopping = (sim: HoopSim, d: Ent, h: Ent): boolean => !!sim.career?.stopper && d.man === h.i && h.pl.id === sim.career.id && h.team === sim.career.team;

/** Their best on him, and whoever he was guarding goes to the man left over. Called wherever the two teams are matched up. */
export function stopper(sim: HoopSim): void {
  if (!sim.career?.stopper) return;
  const h = sim.me();
  if (!h) return;
  let best: Ent | null = null;
  for (const d of sim.ents) if (d.side !== h.side && d.pl.ht <= h.pl.ht + 5 && (!best || worth(d) > worth(best))) best = d;
  const was = sim.ents[h.man];
  if (!best || best === was) return;
  const his = sim.ents[best.man];
  if (was) was.man = best.man;
  if (his) his.man = was?.i ?? -1;
  h.man = best.i;
  best.man = h.i;
}

/** What he takes off the shot by being on him. */
export function stops(sim: HoopSim, e: Ent): number {
  if (!sim.career?.stopper) return 0;
  const d = sim.ents[e.man];
  return d && d.side !== e.side && d.stun <= 0 && stopping(sim, d, e) && Math.hypot(d.x - e.x, d.y - e.y) < STOPPER.near ? STOPPER.take : 0;
}
