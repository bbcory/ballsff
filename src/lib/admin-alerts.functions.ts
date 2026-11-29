import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { AdminAlertPrefs } from "./admin-alerts";

async function assertAdmin(userId: string, supabase: { rpc: (fn: string, args: unknown) => Promise<{ data: unknown }> }) {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("Site admin only.");
}

/** The signed-in site admin's admin-only alert switches. */
export const getAdminAlerts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId, context.supabase as never);
    const { getAdminAlertPrefs } = await import("./admin-alerts.server");
    return { prefs: await getAdminAlertPrefs(context.userId) };
  });

export const saveAdminAlerts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { prefs: Partial<AdminAlertPrefs> }) => {
    const prefs: Partial<AdminAlertPrefs> = {};
    for (const [k, v] of Object.entries(input?.prefs ?? {})) if (typeof v === "boolean") (prefs as Record<string, boolean>)[k] = v;
    return { prefs };
  })
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId, context.supabase as never);
    const { saveAdminAlertPrefs } = await import("./admin-alerts.server");
    return { prefs: await saveAdminAlertPrefs(context.userId, data.prefs) };
  });
