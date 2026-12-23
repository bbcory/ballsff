/**
 * Career · Basketball engine — everything the shared screens are handed, in one object (contract.ts EngineKit).
 */
import type { EngineKit } from "../../contract";
import { ANIMS } from "./anims";
import { BADGES, badgesOf } from "./badges";
import { GROWTH } from "./growth";
import { TABLES } from "./tables";

export const kit: EngineKit = {
  sport: "nba",
  tables: TABLES,
  badges: BADGES,
  anims: ANIMS,
  growth: GROWTH,
  badgesOf,
};
