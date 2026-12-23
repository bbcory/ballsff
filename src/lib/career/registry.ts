/**
 * Career mode — where each sport's two halves plug in. The engine chat fills `engine/index.ts`, the world chat fills
 * `world/index.ts`; until they do, a sport reads as "not ready" and the screens say so instead of breaking.
 * Loaded on demand so Career adds nothing to the rest of the app.
 */
import type { CareerSport, EngineKit, WorldKit } from "./contract";

const ENGINES: Record<CareerSport, () => Promise<{ engine: EngineKit | null }>> = {
  nfl: () => import("./nfl/engine"),
  nba: () => import("./nba/engine"),
};
const WORLDS: Record<CareerSport, () => Promise<{ world: WorldKit | null }>> = {
  nfl: () => import("./nfl/world"),
  nba: () => import("./nba/world"),
};

export const loadEngine = async (sport: CareerSport): Promise<EngineKit | null> => (await ENGINES[sport]()).engine;
export const loadWorld = async (sport: CareerSport): Promise<WorldKit | null> => (await WORLDS[sport]()).world;
