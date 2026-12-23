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
/** `ready` = something the world has to download first (the real league). It throws when that fails, and asking again tries again. */
const WORLDS: Record<CareerSport, () => Promise<{ world: WorldKit | null; ready?: () => Promise<unknown> }>> = {
  nfl: () => import("./nfl/world"),
  nba: () => import("./nba/world"),
};

/** Local development only: fills in whichever half a sport doesn't have yet with a stand-in, so the shared screens can be worked on. */
const MOCK = import.meta.env.DEV && import.meta.env["VITE_CAREER_MOCK"] === "1";

export async function loadEngine(sport: CareerSport): Promise<EngineKit | null> {
  const { engine } = await ENGINES[sport]();
  return engine ?? (MOCK ? (await import("./mock")).mockEngine(sport) : null);
}
export async function loadWorld(sport: CareerSport): Promise<WorldKit | null> {
  const { world, ready } = await WORLDS[sport]();
  if (world) await ready?.();
  return world ?? (MOCK ? ((await import("./mock")).mockWorld(sport) as WorldKit) : null);
}
