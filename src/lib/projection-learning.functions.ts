import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function isSiteAdmin(context: {
  supabase: { rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown }> };
  userId: string;
}) {
  const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  return Boolean(data);
}

async function stateNow() {
  const { currentWeek } = await import("./lineup.server");
  return currentWeek();
}

/** Owner-only: learn from the finished weeks and rebuild the coming week. */
export const runProjectionLearning = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { season?: number; throughWeek?: number; rebuild?: boolean } | undefined) => input ?? {})
  .handler(async ({ data, context }) => {
    if (!(await isSiteAdmin(context as never))) throw new Error("Site admin only.");
    const state = await stateNow();
    const season = data.season ?? state.season;
    const throughWeek = data.throughWeek ?? Math.max(1, state.week - 1);

    const { learnFromWeeks } = await import("./projection-learning.server");
    const result = await learnFromWeeks(season, throughWeek, { force: true });

    let rebuilt = 0;
    if (data.rebuild !== false && result.positions.some((p) => p.accepted)) {
      const { rebuildProjections } = await import("./projection.server");
      rebuilt = (await rebuildProjections(season, state.week)).players;
    }
    return { ...result, rebuilt };
  });

/** Owner-only: what the engine has learned, week by week. */
export const getProjectionLearning = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { season?: number } | undefined) => input ?? {})
  .handler(async ({ data, context }) => {
    if (!(await isSiteAdmin(context as never))) return { admin: false, season: 0, history: [] } as const;
    const season = data.season ?? (await stateNow()).season;
    const { paramsHistory } = await import("./projection-params.server");
    return { admin: true, season, history: await paramsHistory(season) } as const;
  });

/** Owner-only: undo one week's learning and rebuild without it. */
export const revertProjectionLearning = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { season: number; week: number }) => input)
  .handler(async ({ data, context }) => {
    if (!(await isSiteAdmin(context as never))) throw new Error("Site admin only.");
    const { revertParams } = await import("./projection-params.server");
    await revertParams(data.season, data.week);
    const state = await stateNow();
    const { rebuildProjections } = await import("./projection.server");
    const rebuilt = await rebuildProjections(data.season, state.week);
    return { reverted: true, rebuilt: rebuilt.players };
  });
