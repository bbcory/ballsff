/**
 * Career · Basketball engine — everything the shared screens are handed, in one object (contract.ts EngineKit).
 */
import type { CareerPos, EngineKit, Ratings, Tier } from "../../contract";
import { GROWTH } from "./growth";
import { TABLES } from "./tables";

export const kit: EngineKit = {
  sport: "nba",
  tables: TABLES,
  badges: [],
  anims: [],
  growth: GROWTH,
  badgesOf: (_pos: CareerPos, _r: Ratings): Record<string, Tier> => ({}),
};
