import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function memberRole(leagueId: string, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("league_members").select("role").eq("league_id", leagueId).eq("user_id", userId).eq("status", "active").maybeSingle();
  if (!data) throw new Error("You are not in this league.");
  return data.role as string;
}

export const leagueTradeHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await memberRole(data.leagueId, context.userId);
    const { buildTradeHistory } = await import("./trade-history.server");
    return buildTradeHistory(data.leagueId);
  });

export const leagueDraftWhatIf = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await memberRole(data.leagueId, context.userId);
    const { buildDraftWhatIf } = await import("./trade-history.server");
    return buildDraftWhatIf(data.leagueId);
  });

/** Commissioner: pull the draft board + completed trades from ESPN, then write retros. */
export const importEspnTradeHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    const role = await memberRole(data.leagueId, context.userId);
    if (role !== "commissioner" && role !== "co_commissioner") throw new Error("Commissioner only.");
    const m = await import("./trade-history.server");
    const res = await m.importEspnHistory(data.leagueId);
    const w = await m.writeTradeRetros(data.leagueId).catch(() => ({ written: 0 }));
    return { ...res, stories: w.written };
  });

export const tradeHistoryQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "trade-history", leagueId],
    queryFn: () => leagueTradeHistory({ data: { leagueId: leagueId! } }),
    enabled: !!leagueId,
    staleTime: 10 * 60_000,
  });

export const draftWhatIfQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "draft-what-if", leagueId],
    queryFn: () => leagueDraftWhatIf({ data: { leagueId: leagueId! } }),
    enabled: !!leagueId,
    staleTime: 10 * 60_000,
  });

export const leagueSuperlatives = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await memberRole(data.leagueId, context.userId);
    const { getSuperlatives, recordSuperlatives } = await import("./superlatives.server");
    const out = await getSuperlatives(data.leagueId);
    // Idempotent: records winners and pays each reward once. Runs after the
    // answer is ready so it never holds up the screen.
    void recordSuperlatives(data.leagueId).catch(() => null);
    return out;
  });

export const superlativesQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "superlatives", leagueId],
    queryFn: () => leagueSuperlatives({ data: { leagueId: leagueId! } }),
    enabled: !!leagueId,
    staleTime: 15 * 60_000,
  });

export const leagueSuperlativeWins = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    await memberRole(data.leagueId, context.userId);
    const { listSuperlativeWins } = await import("./superlatives.server");
    return listSuperlativeWins(data.leagueId);
  });

export const superlativeWinsQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["engine", "superlative-wins", leagueId],
    queryFn: () => leagueSuperlativeWins({ data: { leagueId: leagueId! } }),
    enabled: !!leagueId,
    staleTime: 15 * 60_000,
  });
