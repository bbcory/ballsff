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
