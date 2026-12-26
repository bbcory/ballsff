/**
 * Rebuild NBA · Gameday — the throw off the glass to himself, for a person's thumb. Pure. The arcade game's own test (stunts.ts `canGlass`)
 * goes for any dribble move. In Park, with his team on fire, there is as much room as Park's computer gets (brain.ts `parkGlassy`), but only
 * for the circle (a spin): a crossover with a man six feet in front of him has to stay a crossover.
 */
import { parkGlassy } from "@/lib/park/game/brain";
import { onFire } from "./arcade";
import type { Ent, HoopSim } from "./sim";
import { canGlass } from "./stunts";

export const roomy = (sim: HoopSim, e: Ent): boolean => !!sim.park && !sim.park.check && sim.park.clear !== false && sim.ball.state === "held" && sim.ball.holder === e.i && e.act === "idle" && onFire(sim, e.team) && parkGlassy(sim, e);
/** Would a circle right now throw it off the glass? */
export const circles = (sim: HoopSim, e: Ent): boolean => canGlass(sim, e) || roomy(sim, e);
