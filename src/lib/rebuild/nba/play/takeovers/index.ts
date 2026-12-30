/** Rebuild NBA · Gameday — the takeovers that have their own thing, all five kinds: what sim.ts and the screen ask. Pure. */
import type { HoopSim } from "../sim";
import type { Take } from "../takeover";
import { own, OWN, type Kind, type Sight } from "./base";
import { DEFENSE } from "./defense";
import { FINISHING } from "./finishing";
import { PLAYMAKING } from "./playmaking";
import { REBOUNDING } from "./rebounding";
import { SHOOTING } from "./shooting";

const KIND: Record<Take, Kind> = { fin: FINISHING, sht: SHOOTING, ply: PLAYMAKING, def: DEFENSE, reb: REBOUNDING };
const NOTHING: Sight[] = [];

/** Every step of the game, once. */
export function ownStep(sim: HoopSim): void {
  const me = sim.career?.tap ? sim.me() : null, id = own(sim, me);
  if (me && id) KIND[OWN[id].kind].step?.(sim, me, id);
}
/** What is on the floor of it right now. */
export function sights(sim: HoopSim): Sight[] {
  const me = sim.career?.tap ? sim.me() : null, id = own(sim, me);
  return (me && id && KIND[OWN[id].kind].sights?.(sim, me, id)) || NOTHING;
}
