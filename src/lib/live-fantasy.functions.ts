import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Your fantasy players in one sport (by ESPN athlete id) for the Scores overlay. */
export const getMyLiveFantasy = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string }) => ({ sport: String(d?.sport ?? "") }))
  .handler(async ({ data, context }) => {
    const { isDailySport } = await import("./fantasy-sports");
    if (data.sport !== "nfl" && !isDailySport(data.sport)) return { athletes: {} };
    const { myLiveFantasyAthletes } = await import("./live-fantasy.server");
    return { athletes: await myLiveFantasyAthletes(context.userId, data.sport) };
  });

/** Who owns each NFL player across your leagues (mine / this week's opponent). New live feed preview. */
export const getMyLeagueOwners = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { myLeagueOwners } = await import("./live-fantasy.server");
    return { owners: await myLeagueOwners(context.userId) };
  });
