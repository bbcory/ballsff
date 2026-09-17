import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Store (or refresh) this device's FCM registration token for the signed-in user. */
export const registerPushToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { token: string; platform?: string }) =>
    z.object({ token: z.string().min(10).max(4096), platform: z.string().max(40).optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("push_device_tokens").upsert(
      {
        user_id: context.userId,
        token: data.token,
        platform: data.platform ?? "web",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,token" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Remove this device's token (sign-out / turning notifications off). */
export const unregisterPushToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { token: string }) =>
    z.object({ token: z.string().min(10).max(4096) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("push_device_tokens")
      .delete()
      .eq("user_id", context.userId)
      .eq("token", data.token);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Whether the server has what it needs to actually send pushes. */
export const pushStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { pushSendConfigured } = await import("./push.server");
    const { count } = await context.supabase
      .from("push_device_tokens")
      .select("id", { count: "exact", head: true })
      .eq("user_id", context.userId);
    return { configured: pushSendConfigured(), deviceCount: count ?? 0 };
  });
