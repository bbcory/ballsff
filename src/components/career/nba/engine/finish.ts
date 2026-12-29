/**
 * Career · Basketball: "Sim it" on a game he left in the middle. It is finished from where it stands, not played
 * over: the kept night is had back (night.ts `reopen`), the rest is the engine's, and it is booked like any game.
 */
import type { GameAsk, GameResult } from "@/lib/career/contract";
import { CareerGame } from "@/lib/career/nba/engine/game";
import { keptNight, nightOf, reopen } from "@/lib/career/nba/engine/night";
import { storyIn, withWatched } from "@/lib/career/nba/tale/floor";
import { meId } from "@/lib/career/nba/world/ratings";

export function finishNight(ask: GameAsk): { ask: GameAsk; result: GameResult } | null {
  const kept = keptNight(nightOf(ask));
  if (!kept) return null;
  const work = reopen(kept, () => new CareerGame(kept.ask, kept.tune));
  let step = work.next();
  while (!step.done) step = work.next();
  const game = step.value;
  if (!game) return null;
  game.simRest();
  const result = game.result();
  return { ask: kept.ask, result: { ...withWatched(kept.ask, game.eng, result), ...storyIn(kept.ask, game.eng, meId(kept.ask.player), result.story) } };
}
