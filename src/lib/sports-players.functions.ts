import { createServerFn } from "@tanstack/react-start";

import { isSportKey, type SportKey } from "@/lib/sports-config";

/** Public player profile endpoint. Works signed out. */
export const getPlayerPageData = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; playerId: string }) => ({
    sport: (isSportKey(input?.sport) ? input.sport : "nfl") as SportKey,
    playerId: String(input?.playerId ?? "").slice(0, 24),
  }))
  .handler(async ({ data }) => {
    if (!data.playerId) return { page: null };
    const { getPlayerPage } = await import("@/lib/sports-players.server");
    const page = await getPlayerPage(data.sport, data.playerId).catch(() => null);
    return { page };
  });
