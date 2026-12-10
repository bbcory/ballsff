import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** A player's value week by week this season: redraft and dynasty lines on the 1-99 scale. */
export const getValueTimeline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { playerId: string; leagueId?: string | null }) => ({ playerId: String(d?.playerId ?? "").slice(0, 64), leagueId: d?.leagueId ? String(d.leagueId).slice(0, 40) : null }))
  .handler(async ({ data }) => (await import("./value-timeline.server")).valueTimeline(data.playerId, data.leagueId));

export const valueTimelineQuery = (playerId: string | null, leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "value-timeline", playerId, leagueId],
    queryFn: () => getValueTimeline({ data: { playerId: playerId!, leagueId } }),
    enabled: Boolean(playerId),
    staleTime: 30 * 60_000,
  });
