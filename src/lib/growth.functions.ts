import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Invite friends, open leagues and real-draft mocks. */

async function isSiteAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.rpc("has_role", { _user_id: userId, _role: "admin" });
  return data === true;
}

export const getInviteSummary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => (await import("./growth.server")).inviteSummary(context.userId));

export const inviteSummaryQuery = (enabled = true) =>
  queryOptions({ queryKey: ["growth", "invites"], queryFn: () => getInviteSummary(), enabled, staleTime: 5 * 60_000 });

export const getOpenLeagues = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => (await import("./growth.server")).listOpenLeagues());

export const openLeaguesQuery = (enabled = true) =>
  queryOptions({ queryKey: ["growth", "open-leagues"], queryFn: () => getOpenLeagues(), enabled, staleTime: 2 * 60_000 });

export const setLeagueOpenListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ leagueId: z.string().uuid(), open: z.boolean(), note: z.string().max(140).default("") }).parse(d))
  .handler(async ({ data, context }) => (await import("./growth.server")).setOpenListing(data.leagueId, context.userId, data.open, data.note));

export const joinOpenLeague = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ leagueId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { takeRate } = await import("./rate-limit.server");
    if (!(await takeRate(`open-join:${context.userId}`, 3600, 10))) throw new Error("Too many joins in a short time. Try again later.");
    return (await import("./growth.server")).joinOpenLeague(data.leagueId, context.userId);
  });

const Sport = z.enum(["nfl", "nba", "nhl", "mlb"]);

export const getRealMockSetup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ sport: Sport }).parse(d))
  .handler(async ({ data }) => (await import("./real-mock.server")).getMockSetup(data.sport));

export const realMockQuery = (sport: "nfl" | "nba" | "nhl" | "mlb", enabled = true) =>
  queryOptions({ queryKey: ["real-mock", sport], queryFn: () => getRealMockSetup({ data: { sport } }), enabled, staleTime: 30 * 60_000 });

export const adminSaveProspects = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ sport: Sport, text: z.string().max(60_000) }).parse(d))
  .handler(async ({ data, context }) => {
    if (!(await isSiteAdmin(context.userId))) throw new Error("Site admin only.");
    return (await import("./real-mock.server")).saveBoardText(data.sport, data.text);
  });

export const adminImportProspects = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ sport: Sport }).parse(d))
  .handler(async ({ data, context }) => {
    if (!(await isSiteAdmin(context.userId))) throw new Error("Site admin only.");
    const { draftYear } = await import("./real-mock");
    return (await import("./real-mock.server")).importFromEspn(data.sport, draftYear(data.sport));
  });

/* ------------------------------------------------------------ keepers */

export const getKeeperPlanner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ leagueId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => (await import("./keepers.server")).getKeeperPlanner(data.leagueId, context.userId));

export const keeperPlannerQuery = (leagueId: string | null) =>
  queryOptions({ queryKey: ["keepers", leagueId], queryFn: () => getKeeperPlanner({ data: { leagueId: leagueId! } }), enabled: !!leagueId, staleTime: 60_000 });

export const saveKeepers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ leagueId: z.string().uuid(), playerIds: z.array(z.string().uuid()).max(20) }).parse(d))
  .handler(async ({ data, context }) => (await import("./keepers.server")).saveKeepers(data.leagueId, context.userId, data.playerIds));

export const setKeeperRules = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ leagueId: z.string().uuid(), keeperCount: z.number().int().min(0).max(20), keeperCost: z.enum(["round", "round_minus_one", "free"]) }).parse(d))
  .handler(async ({ data, context }) => (await import("./keepers.server")).setKeeperRules(data.leagueId, context.userId, { keeperCount: data.keeperCount, keeperCost: data.keeperCost }));
