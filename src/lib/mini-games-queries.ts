import { queryOptions } from "@tanstack/react-query";

import { getMiniGameBoard, getMiniGames, getMyMiniGames } from "./mini-games.functions";
import type { SportKey } from "./sports-config";

/** Today's questions. Signed-in users get their own picks attached. */
export const miniGamesQuery = (sport: SportKey, date: string, signedIn: boolean) =>
  queryOptions({
    queryKey: ["mini-games", sport, date, signedIn],
    queryFn: () => (signedIn ? getMyMiniGames({ data: { sport, date } }) : getMiniGames({ data: { sport, date } })),
    staleTime: 60_000,
  });

/** Public mini game accuracy board. */
export const miniGameBoardQuery = (sport: SportKey | null) =>
  queryOptions({
    queryKey: ["mini-game-board", sport ?? "all"],
    queryFn: () => getMiniGameBoard({ data: { sport: sport ?? undefined } }),
    staleTime: 60_000,
  });
