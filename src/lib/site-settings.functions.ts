import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Site-owner-only toggle for publishing the formula transparency page. */
export const setFormulasPublished = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { enabled: boolean }) => input)
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Site admin only.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("site_settings")
      .upsert(
        {
          key: "formulas_published",
          value: { enabled: data.enabled },
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" },
      );
    if (error) throw new Error(error.message);
    return { enabled: data.enabled };
  });

/** Site-owner-only switch: whether PFF data is used on public pages and projections. */
export const setPffPublic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { enabled: boolean }) => input)
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Site admin only.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { PFF_PUBLIC_KEY, clearPffPublicMemo } = await import("./pff-access.server");
    const { error } = await supabaseAdmin
      .from("site_settings")
      .upsert({ key: PFF_PUBLIC_KEY, value: { enabled: data.enabled }, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) throw new Error(error.message);
    clearPffPublicMemo();
    return { enabled: data.enabled };
  });

/** Site admin: the ESPN fresh-copy switch and its side-by-side test results. */
export const getEspnFreshStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Site admin only.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { ESPN_FRESH_KEY, ESPN_FRESH_TEST_KEY } = await import("./espn-fresh.server");
    const { emptyFreshTest } = await import("./espn-fresh");
    const { data } = await supabaseAdmin.from("site_settings").select("key, value").in("key", [ESPN_FRESH_KEY, ESPN_FRESH_TEST_KEY]);
    const byKey = new Map((data ?? []).map((r) => [r.key as string, r.value as unknown]));
    const enabled = (byKey.get(ESPN_FRESH_KEY) as { enabled?: boolean } | undefined)?.enabled === true;
    const test = (byKey.get(ESPN_FRESH_TEST_KEY) as import("./espn-fresh").FreshTest | undefined) ?? emptyFreshTest(new Date().toISOString());
    return { enabled, test };
  });

export const setEspnFreshReads = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { enabled: boolean }) => input)
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Site admin only.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { ESPN_FRESH_KEY, clearEspnFreshMemo } = await import("./espn-fresh.server");
    const { error } = await supabaseAdmin
      .from("site_settings")
      .upsert({ key: ESPN_FRESH_KEY, value: { enabled: data.enabled }, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) throw new Error(error.message);
    clearEspnFreshMemo();
    return { enabled: data.enabled };
  });

export const resetEspnFreshTest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Site admin only.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { ESPN_FRESH_TEST_KEY } = await import("./espn-fresh.server");
    const { emptyFreshTest } = await import("./espn-fresh");
    const now = new Date().toISOString();
    const { error } = await supabaseAdmin
      .from("site_settings")
      .upsert({ key: ESPN_FRESH_TEST_KEY, value: emptyFreshTest(now) as unknown as NonNullable<import("@/integrations/supabase/types").Json>, updated_at: now }, { onConflict: "key" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ---------- Quiet lineup edits (site admin) ---------- */

export const QUIET_LINEUP_KEY = "quiet_lineup_edits";

/** Whether the site admin's after-lock lineup edits skip the league's activity feed and change log. */
export async function quietLineupEditsOn(): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("site_settings").select("value").eq("key", QUIET_LINEUP_KEY).maybeSingle();
  return Boolean(((data?.value ?? {}) as { enabled?: boolean }).enabled);
}

export const getQuietLineupEdits = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Site admin only.");
    return { enabled: await quietLineupEditsOn() };
  });

export const setQuietLineupEdits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { enabled: boolean }) => ({ enabled: Boolean(input.enabled) }))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Site admin only.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("site_settings")
      .upsert({ key: QUIET_LINEUP_KEY, value: { enabled: data.enabled }, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) throw new Error(error.message);
    return { enabled: data.enabled };
  });
