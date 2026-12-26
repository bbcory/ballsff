/** Every scene that can play in a sport: the main chat's shared and main-line ones, and the ones the sport's world brings (`WorldKit.scenes`). */
import type { CareerSport } from "../contract";
import type { Scene } from "./types";

export async function loadScenes(sport: CareerSport, fromWorld: Scene[] = []): Promise<Scene[]> {
  const [shared, college, pro, own] = await Promise.all([import("./chapter-shared").then((m) => m.SHARED_CHAPTER), import("./chapter-college").then((m) => m.COLLEGE_CHAPTER), import("./chapter-pro").then((m) => m.PRO_CHAPTER), sport === "nfl" ? import("./chapter-nfl").then((m) => m.NFL_CHAPTER) : import("./chapter-nba").then((m) => m.NBA_CHAPTER)]);
  const swap = sport === "nba" ? (await import("./chapter-nba-own")).NBA_OWN_CHAPTER : [];
  return [...swap, ...shared, ...college, ...pro, ...own, ...fromWorld];
}
