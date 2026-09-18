import { createServerFn } from "@tanstack/react-start";

import { isSportKey, type SportKey } from "@/lib/sports-config";

/** Public postseason bracket endpoint. Works signed out. */
export const getPostseasonBracket = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; season?: number }) => ({
    sport: (isSportKey(input?.sport) ? input.sport : "nfl") as SportKey,
    season: Number.isFinite(input?.season) ? Number(input?.season) : undefined,
  }))
  .handler(async ({ data }) => {
    const { getPostseason } = await import("@/lib/postseason.server");
    return await getPostseason(data.sport, data.season);
  });
