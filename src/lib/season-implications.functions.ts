import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Season implications "what if" machine: playoff odds with picked results for
 * the rest of the regular season. Members only; the base inputs are the same
 * cached ones the Playoff odds table uses, so a run is one simulation.
 */

async function assertMember(leagueId: string, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("league_members")
    .select("role")
    .eq("league_id", leagueId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (!data) throw new Error("You are not in this league.");
}

const LeagueInput = z.object({ leagueId: z.string().uuid() });
const PicksInput = LeagueInput.extend({
  picks: z
    .array(z.object({ week: z.number().int().min(1).max(30), winner: z.string().min(1).max(64), loser: z.string().min(1).max(64) }))
    .max(200),
});

export const getRemainingSchedule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => LeagueInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    return (await import("./playoff-odds.server")).remainingSchedule(data.leagueId);
  });

export const runWhatIf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => PicksInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    return (await import("./playoff-odds.server")).getWhatIfOdds(data.leagueId, data.picks);
  });

export const remainingScheduleQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "remaining-schedule", leagueId],
    queryFn: () => getRemainingSchedule({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 10 * 60_000,
  });

/** Picks are part of the key (sorted) so going back to an earlier set of picks is instant. */
export const whatIfQuery = (leagueId: string | null, picks: { week: number; winner: string; loser: string }[]) => {
  const sorted = [...picks].sort((a, b) => a.week - b.week || a.winner.localeCompare(b.winner));
  return queryOptions({
    queryKey: ["engine", "what-if", leagueId, sorted.map((p) => `${p.week}:${p.winner}>${p.loser}`).join(",")],
    queryFn: () => runWhatIf({ data: { leagueId: leagueId!, picks: sorted } }),
    enabled: Boolean(leagueId) && sorted.length > 0,
    staleTime: 10 * 60_000,
  });
};
