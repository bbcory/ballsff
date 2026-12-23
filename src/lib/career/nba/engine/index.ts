/**
 * Career · Basketball engine side. Owned by the Basketball engine chat (docs/career/CONTRACT.md).
 * Export `engine`: the builder tables, badges, animation sets and growth numbers.
 * What is done and how it works: HANDOFF.md in this folder.
 */
import type { EngineKit } from "../../contract";
import { kit } from "./kit";

export const engine: EngineKit | null = kit;

/** For the world's Sim: badge progress from a stat line alone (the same rules a played game uses for the engine's minutes). */
export { simBadgeXp } from "./badges";
