import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { DESIGN_SETTING_KEY } from "./design";

/** Site admin only: switch the whole app between the premium and classic designs. */
export const setAppDesign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { mode: "premium" | "classic" }) => z.object({ mode: z.enum(["premium", "classic"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Site admin only.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("site_settings")
      .upsert({ key: DESIGN_SETTING_KEY, value: data.mode, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) throw new Error("Couldn't save the design.");
    return { mode: data.mode };
  });
