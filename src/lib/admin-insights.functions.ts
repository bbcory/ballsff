import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertOwner(userId: string, supabase: { rpc: (fn: string, args: unknown) => Promise<{ data: unknown }> }) {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("Site admin only.");
}

const insights = () => import("./admin-insights.server");

export const getAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertOwner(context.userId, context.supabase as never);
    return (await insights()).adminOverview();
  });

export const getAdminEngagement = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertOwner(context.userId, context.supabase as never);
    return (await insights()).adminEngagement();
  });

export const getAdminNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertOwner(context.userId, context.supabase as never);
    return (await insights()).adminNotifications();
  });

export const getAdminNotificationUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { key: string; on: boolean }) => ({ key: String(input.key).slice(0, 40), on: Boolean(input.on) }))
  .handler(async ({ data, context }) => {
    await assertOwner(context.userId, context.supabase as never);
    return (await insights()).adminNotificationUsers(data.key, data.on);
  });

export const getAdminPeopleExtras = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertOwner(context.userId, context.supabase as never);
    return (await insights()).adminPeopleExtras();
  });

export const getAdminPersonSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => ({ userId: String(input.userId).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    await assertOwner(context.userId, context.supabase as never);
    return (await insights()).adminPersonSettings(data.userId);
  });

export const getAdminLeagueActivity = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertOwner(context.userId, context.supabase as never);
    return (await insights()).adminLeagueActivity();
  });

export const getAdminHealth = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertOwner(context.userId, context.supabase as never);
    return (await insights()).adminHealth();
  });

export const adminOverviewQuery = queryOptions({ queryKey: ["admin", "overview"], queryFn: () => getAdminOverview(), staleTime: 60_000 });
export const adminEngagementQuery = queryOptions({ queryKey: ["admin", "engagement"], queryFn: () => getAdminEngagement(), staleTime: 120_000 });
export const adminNotificationsQuery = queryOptions({ queryKey: ["admin", "notifications"], queryFn: () => getAdminNotifications(), staleTime: 60_000 });
export const adminNotificationUsersQuery = (key: string, on: boolean) =>
  queryOptions({ queryKey: ["admin", "notifications", key, on], queryFn: () => getAdminNotificationUsers({ data: { key, on } }), staleTime: 60_000 });
export const adminPeopleExtrasQuery = queryOptions({ queryKey: ["admin", "people-extras"], queryFn: () => getAdminPeopleExtras(), staleTime: 60_000 });
export const adminPersonSettingsQuery = (userId: string) =>
  queryOptions({ queryKey: ["admin", "person-settings", userId], queryFn: () => getAdminPersonSettings({ data: { userId } }), staleTime: 30_000 });
export const adminLeagueActivityQuery = queryOptions({ queryKey: ["admin", "league-activity"], queryFn: () => getAdminLeagueActivity(), staleTime: 60_000 });
export const adminHealthQuery = queryOptions({ queryKey: ["admin", "health"], queryFn: () => getAdminHealth(), staleTime: 30_000 });

export const getAdminDataHealth = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertOwner(context.userId, context.supabase as never);
    return (await insights()).adminDataHealth();
  });
export const adminDataHealthQuery = queryOptions({ queryKey: ["admin", "data-health"], queryFn: () => getAdminDataHealth(), staleTime: 60_000 });

export const getNflRollover = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertOwner(context.userId, context.supabase as never);
    const m = await (await import("./nfl-rollover.server")).readRolloverMarker();
    return m ? { week: m.week, rolledAt: m.rolledAt, touchupWeek: m.touchupWeek, touchupAt: m.touchupAt, errors: m.errors } : null;
  });
export const nflRolloverQuery = queryOptions({ queryKey: ["admin", "nfl-rollover"], queryFn: () => getNflRollover(), staleTime: 60_000 });

/** App errors from the last day, plus win-chance calibration and graded Lab calls. */
export const getAdminModelHealth = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertOwner(context.userId, context.supabase as never);
    const a = await import("./automation.server");
    const [errors, calibration, calls] = await Promise.all([
      a.recentClientErrors(24),
      a.winCalibration().catch(() => null),
      a.callTrackRecord().catch(() => null),
    ]);
    return { errors, calibration, calls };
  });

export const adminModelHealthQuery = queryOptions({ queryKey: ["admin", "model-health"], queryFn: () => getAdminModelHealth(), staleTime: 5 * 60_000 });
