import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Light ping from an open app; see fantasy-pulse.server.ts. */
export const pulseFantasy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { pulseFantasyLive } = await import("./fantasy-pulse.server");
    return pulseFantasyLive().catch(() => ({ active: false }));
  });
