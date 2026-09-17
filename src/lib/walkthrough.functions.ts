import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Has this account already been shown the v1 walkthrough? */
export const getWalkthroughSeen = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("user_preferences")
      .select("walkthrough_v1_seen")
      .eq("user_id", context.userId)
      .maybeSingle();
    return { seen: Boolean(data?.walkthrough_v1_seen) };
  });

/** Mark it done — from Finish or Skip. Nothing else about the account changes. */
export const markWalkthroughSeen = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase.from("user_preferences").upsert(
      {
        user_id: context.userId,
        walkthrough_v1_seen: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });
