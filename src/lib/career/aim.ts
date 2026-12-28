/** The story's small line with a target, and whether it was done (pure). Unknown stays unknown: never counted as missed. */
import type { GameAim, GameStory } from "./contract";

export function aimMet(aim: GameAim, stats: Record<string, number>, story: GameStory | undefined): boolean | undefined {
  if (aim.stat) return (stats[aim.stat] ?? 0) >= aim.min;
  if (!aim.to || !story) return undefined;
  if (story.threw) return (story.threw.find((x) => x.id === aim.to)?.caught ?? 0) >= aim.min;
  if (story.to) return (story.to.find((x) => x.id === aim.to)?.scored ?? 0) >= aim.min;
  return undefined;
}
