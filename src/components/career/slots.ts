/**
 * Career mode — the full-screen pieces a sport supplies to the shared screens, and what they are handed.
 * Owned by the main chat. Each is loaded only when it is opened.
 */
import type { ComponentType } from "react";
import type { CareerPlayer, CareerSport, GameAsk, GameResult } from "@/lib/career/contract";

/** Portal yourself to the page body like the other game screens. `ask.mode` is "full" or "moments". */
export interface GameScreenProps {
  ask: GameAsk;
  onDone: (result: GameResult) => void;
  /** Left before the end: nothing counts. */
  onQuit: () => void;
  /** Back into a game that was cut off: past the cards before it, to the down or possession he left. */
  resume?: boolean | undefined;
}
/** A practice drill or a combine event. `id` is the todo's id from the world. Score 0…100. */
export interface DrillScreenProps {
  id: string;
  player: CareerPlayer;
  /** His team's colors and letters (new look: what he wears at practice). */
  colors?: { c: string; c2: string; word: string } | undefined;
  onDone: (score: number) => void;
  onQuit: () => void;
}

export const loadGameScreen = async (sport: CareerSport): Promise<ComponentType<GameScreenProps> | null> => (sport === "nfl" ? await import("./nfl/engine") : await import("./nba/engine")).GameScreen;
export const loadDrillScreen = async (sport: CareerSport): Promise<ComponentType<DrillScreenProps> | null> => (sport === "nfl" ? await import("./nfl/world") : await import("./nba/world")).DrillScreen;
