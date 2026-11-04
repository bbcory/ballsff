import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { StoryKind, StoryLine } from "./storylines";

export type { StoryKind };

/** History notes for every matchup in a week, keyed by the home team. */
export const getStorylines = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; week: number }) => ({ leagueId: String(d.leagueId).slice(0, 40), week: Math.round(Number(d.week)) }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: member } = await supabaseAdmin.from("league_members").select("role").eq("league_id", data.leagueId).eq("user_id", context.userId).eq("status", "active").maybeSingle();
    if (!member) throw new Error("You are not in this league.");
    const [{ data: games }, { data: teams }] = await Promise.all([
      supabaseAdmin.from("schedule_matchups").select("home_team_id, away_team_id").eq("league_id", data.leagueId).eq("week", data.week),
      supabaseAdmin.from("teams_v2").select("id, name").eq("league_id", data.leagueId),
    ]);
    if (!games?.length) return {} as Record<string, StoryLine[]>;
    const { historyFor } = await import("./record-watch.server");
    const hist = await historyFor(data.leagueId);
    const current = new Map((teams ?? []).map((t) => [t.id, t.name]));
    const nameOf = (id: string) => current.get(id) ?? hist.names[id] ?? "A former team";
    const { matchupStorylines } = await import("./storylines");
    const out: Record<string, StoryLine[]> = {};
    for (const g of games) {
      if (!g.home_team_id || !g.away_team_id) continue;
      out[g.home_team_id] = matchupStorylines(hist.games, g.home_team_id, g.away_team_id, nameOf);
    }
    return out;
  });

export const storylinesQuery = (leagueId: string | null, week: number | null) =>
  queryOptions({
    queryKey: ["storylines", leagueId, week],
    queryFn: () => getStorylines({ data: { leagueId: leagueId!, week: week! } }),
    enabled: Boolean(leagueId && week),
    staleTime: 30 * 60_000,
  });
