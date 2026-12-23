/**
 * Career · Football engine side. Owned by the Football engine chat (docs/career/CONTRACT.md).
 * Export `engine`: the builder tables, badges, animation sets and growth numbers.
 * What is done and what is not: HANDOFF.md in this folder.
 */
import type { EngineKit } from "../../contract";
import { ANIMS } from "./anims";
import { BADGES, badgesOf, simBadgeXp } from "./badges";
import { growth, simGrowth } from "./growth";
import { tables } from "./tables";

export const engine: (EngineKit & { /** Badge progress from a stat line, for games that were simulated (the world's `sim` calls it). */ simBadgeXp: typeof simBadgeXp; /** A simulated game's growth, sized like a played one (growth.ts). */ simGrowth: typeof simGrowth }) | null = {
  sport: "nfl",
  tables: tables(),
  badges: BADGES,
  anims: ANIMS,
  growth,
  badgesOf,
  simBadgeXp,
  simGrowth,
};
