import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function isSiteAdmin(context: {
  supabase: { rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown }> };
  userId: string;
}) {
  const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  return Boolean(data);
}

async function publishedFlag() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("site_settings")
    .select("value")
    .eq("key", "projection_accuracy_published")
    .maybeSingle();
  return Boolean(((data?.value ?? {}) as { enabled?: boolean }).enabled);
}

async function seasonNow() {
  const { currentWeek } = await import("./lineup.server");
  return (await currentWeek()).season;
}

/** Owner-only: score every completed week against Sleeper and ESPN. */
export const runProjectionAccuracy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { season?: number }) => input ?? {})
  .handler(async ({ data, context }) => {
    if (!(await isSiteAdmin(context as never))) throw new Error("Site admin only.");
    const { runAccuracyComparison, readAccuracy } = await import("./projection-accuracy.server");
    const season = data.season ?? (await seasonNow());
    const run = await runAccuracyComparison(season);
    const summary = await readAccuracy(season);
    return { ...summary, espnAvailable: run.espnAvailable, weeksScored: run.weeks };
  });

/** The saved comparison. Members only get it once it's published. */
export const getProjectionAccuracy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { season?: number }) => input ?? {})
  .handler(async ({ data, context }) => {
    const admin = await isSiteAdmin(context as never);
    const published = admin ? true : await publishedFlag();
    if (!published) return { published: false, summary: null } as const;
    const { readAccuracy } = await import("./projection-accuracy.server");
    const season = data.season ?? (await seasonNow());
    return { published: true, summary: await readAccuracy(season) } as const;
  });

/** Owner-only switch that shows the comparison inside every league. */
export const setAccuracyPublished = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { enabled: boolean }) => input)
  .handler(async ({ data, context }) => {
    if (!(await isSiteAdmin(context as never))) throw new Error("Site admin only.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("site_settings").upsert(
      {
        key: "projection_accuracy_published",
        value: { enabled: data.enabled },
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" },
    );
    if (error) throw new Error(error.message);
    return { enabled: data.enabled };
  });

/**
 * Basketball, hockey, baseball and college: the last 30 days of saved daily
 * projections graded against box scores, next to the season-average baseline.
 * Same publish switch as football.
 */
export const getDailyAccuracy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { sport?: string }) => ({ sport: (["nba", "nhl", "mlb", "ncaaf"].includes(String(input?.sport)) ? input.sport : "nba") as "nba" | "nhl" | "mlb" | "ncaaf" }))
  .handler(async ({ data, context }) => {
    const admin = await isSiteAdmin(context as never);
    const published = admin ? true : await publishedFlag();
    if (!published) return { published: false, sport: data.sport, summary: null } as const;
    const { readDailyAccuracy } = await import("./hoops.server");
    return { published: true, sport: data.sport, summary: await readDailyAccuracy(data.sport) } as const;
  });

/** Site admin only: the no-Sleeper shadow model graded next to the live model and Sleeper. */
export const getShadowAccuracy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { season?: number }) => input ?? {})
  .handler(async ({ data, context }) => {
    if (!(await isSiteAdmin(context as never))) throw new Error("Site admin only.");
    const { readShadowSummary } = await import("./projection-shadow.server");
    return readShadowSummary(data.season ?? (await seasonNow()));
  });
