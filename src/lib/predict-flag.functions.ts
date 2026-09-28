import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Site-admin-only switch that brings Predict back or hides it. */
export const setPredictEnabled = createServerFn({ method: "POST" })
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
        { key: "predict_enabled", value: { enabled: data.enabled }, updated_at: new Date().toISOString() },
        { onConflict: "key" },
      );
    if (error) throw new Error(error.message);
    // Predict badges appear and disappear with the section.
    await supabaseAdmin.from("badge_catalog").update({ active: data.enabled }).eq("source", "predict");
    return { enabled: data.enabled };
  });

/** Server-side check used by background jobs. */
export async function predictEnabledServer(): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("site_settings").select("value").eq("key", "predict_enabled").maybeSingle();
  return Boolean(((data?.value ?? {}) as { enabled?: boolean }).enabled);
}
