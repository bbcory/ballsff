import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertOwner(userId: string, supabase: { rpc: (fn: string, args: unknown) => Promise<{ data: unknown }> }) {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("Site admin only.");
}

export const getAdminUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { search?: string; sort?: string }) => input)
  .handler(async ({ data, context }) => {
    await assertOwner(context.userId, context.supabase as never);
    const { adminUserList } = await import("./admin-activity.server");
    return adminUserList(data);
  });

export const getAdminUserActivity = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; kind?: string; before?: string | null }) => input)
  .handler(async ({ data, context }) => {
    await assertOwner(context.userId, context.supabase as never);
    const { adminUserActivity } = await import("./admin-activity.server");
    return adminUserActivity(data);
  });

export const getAdminSitePulse = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertOwner(context.userId, context.supabase as never);
    const { adminSitePulse } = await import("./admin-activity.server");
    return adminSitePulse();
  });

/** Site admin: sign-ups per week for the last 8 weeks, split by where each person came from. */
export const getAdminGrowth = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertOwner(context.userId, context.supabase as never);
    return (await import("./growth.server")).growthSummary();
  });
export const adminGrowthQuery = queryOptions({ queryKey: ["admin", "growth"], queryFn: () => getAdminGrowth(), staleTime: 5 * 60_000 });

export const addUserToLeague = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; leagueId: string; teamId?: string | null }) => ({ userId: String(input.userId).slice(0, 40), leagueId: String(input.leagueId).slice(0, 40), teamId: input.teamId ? String(input.teamId).slice(0, 40) : null }))
  .handler(async ({ data, context }) => {
    await assertOwner(context.userId, context.supabase as never);
    const { adminAddUserToLeague } = await import("./admin-activity.server");
    return adminAddUserToLeague(data.userId, data.leagueId, data.teamId);
  });

export const adminUsersQuery = (search: string, sort: string) =>
  queryOptions({
    queryKey: ["admin", "people", search, sort],
    queryFn: () => getAdminUsers({ data: { search, sort } }),
    staleTime: 20_000,
  });

export const adminPulseQuery = queryOptions({
  queryKey: ["admin", "pulse"],
  queryFn: () => getAdminSitePulse(),
  staleTime: 30_000,
});

export const adminUserActivityQuery = (userId: string, kind: string) =>
  queryOptions({
    queryKey: ["admin", "activity", userId, kind],
    queryFn: () => getAdminUserActivity({ data: { userId, kind } }),
    staleTime: 15_000,
  });
