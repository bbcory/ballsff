/** Career mode — loads one sport whole: its engine side, its world, every scene. Null until both sides are built. */
import { CHARACTER_BADGES } from "./character";
import type { CareerSport } from "./contract";
import type { Kit } from "./core";
import { loadEngine, loadWorld } from "./registry";
import { loadScenes } from "./story";
import { loadPacks } from "./tale/packs";

const kept: Partial<Record<CareerSport, Kit>> = {};
export async function loadKit(sport: CareerSport): Promise<Kit | null> {
  if (kept[sport]) return kept[sport];
  const [engine, world] = await Promise.all([loadEngine(sport), loadWorld(sport)]);
  if (!engine || !world) return null;
  const own = new Set(engine.badges.map((b) => b.id));
  return (kept[sport] = { engine: { ...engine, badges: [...engine.badges, ...CHARACTER_BADGES.filter((b) => !own.has(b.id))] }, world, scenes: await loadScenes(sport, world.scenes), tale: await loadPacks(sport) });
}
