/**
 * Rebuild NBA · Gameday — a season that stays near the real records. Pure.
 *
 * With a careful thumb a 97 passed the real record for steals. This does not change what goes in, a contest or the gold: only how often the
 * chance comes. Arcade career only (`career.tap`, and a game asked for with `ArcadeRules.thief`): ranked, online, Park, franchise and the old
 * look never get here. A game kept from before is played again as it was asked for, so without it.
 *   1: the more he has taken off them, the less the man he guards dribbles in front of him.
 *   2: as 1, and the ball goes away from that man too (Cory's choice, Dec 30).
 * (Threes: five ways of holding them down were counted and none moved them, so there is no switch for them.)
 */
import type { HoopSim } from "./sim";

/** 0 … 1: how much `team`, with the ball, has learned to keep it from his hands. */
export const thief = (sim: HoopSim, team: 0 | 1): number => (sim.arc?.rules.thief && sim.career?.tap && team !== sim.career.team ? sim.arc.wary[team] : 0);
