import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertSiteAdmin(context: { supabase: { rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown }> }; userId: string }) {
  const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!data) throw new Error("Site admin only.");
}

/** What our projection engine currently has cached, for the owner's eyes only. */
export const projectionEngineHealth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertSiteAdmin(context as never);
    const { currentWeek } = await import("./lineup.server");
    const { projectionHealth } = await import("./projection.server");
    const state = await currentWeek();
    return projectionHealth(state.season, state.week);
  });

/** Recompute usage, betting/weather inputs and projections for a week. */
export const rebuildProjectionEngine = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { week?: number; refreshInputs?: boolean }) => input)
  .handler(async ({ data, context }) => {
    await assertSiteAdmin(context as never);
    const { currentWeek } = await import("./lineup.server");
    const { buildUsageWeek } = await import("./usage.server");
    const { rebuildProjections } = await import("./projection.server");
    const state = await currentWeek();
    const week = data.week ?? state.week;

    if (data.refreshInputs) {
      const { syncOdds } = await import("./odds.server");
      const { syncWeather } = await import("./weather.server");
      await Promise.all([syncOdds(state.season, week).catch(() => null), syncWeather(state.season, week).catch(() => null)]);
    }
    if (week > 1) await buildUsageWeek(state.season, week - 1).catch(() => 0);
    const result = await rebuildProjections(state.season, week);
    // The admin button also refreshes next week (who starts at QB, look-ahead screens).
    if (data.week == null && week < 18) await rebuildProjections(state.season, week + 1).catch(() => null);
    return result;
  });

/** Accuracy of our projections against what actually happened in a past week. */
export const projectionBacktest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { week: number }) => input)
  .handler(async ({ data, context }) => {
    await assertSiteAdmin(context as never);
    const { currentWeek } = await import("./lineup.server");
    const { backtestWeek } = await import("./projection.server");
    const state = await currentWeek();
    return backtestWeek(state.season, data.week);
  });

/** Accuracy with vs without each new factor; optionally re-run the check. */
export const projectionFactorReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { recheck?: boolean }) => input)
  .handler(async ({ data, context }) => {
    await assertSiteAdmin(context as never);
    const { checkFactors, factorReport } = await import("./projection.server");
    if (data.recheck) {
      const { currentWeek } = await import("./lineup.server");
      const state = await currentWeek();
      return checkFactors(state.season, Math.max(1, state.week - 1), { force: true });
    }
    return factorReport();
  });
