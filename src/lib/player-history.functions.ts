import { createServerFn } from "@tanstack/react-start";

import { isSportKey, type SportKey } from "@/lib/sports-config";

/** Public: a player's full game history (ESPN game logs). Works signed out. */
export const getPlayerHistoryData = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; playerId: string }) => ({
    sport: (isSportKey(input?.sport) ? input.sport : "nba") as SportKey,
    playerId: String(input?.playerId ?? "").replace(/[^0-9a-zA-Z]/g, "").slice(0, 24),
  }))
  .handler(async ({ data }) => {
    if (!data.playerId || data.sport === "ufc") return { history: null };
    const { getPlayerHistory } = await import("@/lib/player-history.server");
    const history = await getPlayerHistory(data.sport, data.playerId).catch(() => null);
    return { history };
  });

export const playerHistoryQuery = (sport: SportKey, playerId: string | undefined) => ({
  queryKey: ["player-history", sport, playerId ?? ""],
  queryFn: () => getPlayerHistoryData({ data: { sport, playerId: playerId ?? "" } }),
  enabled: Boolean(playerId),
  staleTime: 30 * 60_000,
});
