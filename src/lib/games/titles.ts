// Kept in its own tiny file on purpose: a screen's address check (validateSearch / head) runs in the
// app's startup code, so anything it imports loads at launch. Importing this list from the big
// screen file used to pull that whole screen (and its charts) into every launch.
import { GAME_INFO, SPORT_GAMES, type GameKey, type GameSport } from "./sports";

export function gameTitle(game: GameKey, sport: GameSport): string {
  if (game === "perfect") return SPORT_GAMES[sport].perfectName;
  if (game === "builder") return SPORT_GAMES[sport].builders[0]?.label ?? GAME_INFO.builder.name;
  return GAME_INFO[game].name;
}
