/** The Rebuild launch switch: client → server bridge. I/O in rebuild-flag.server.ts. */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Is Rebuild open to everyone? Anyone can ask (signed out too): it only answers yes or no. */
export const getRebuildPublic = createServerFn({ method: "GET" }).handler(async () => {
  const s = await import("./rebuild-flag.server");
  return s.readRebuildPublic();
});

/** Open Rebuild to everyone, or close it again. Site admin only. */
export const setRebuildPublic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { enabled: boolean }) => z.object({ enabled: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Site admin only.");
    const s = await import("./rebuild-flag.server");
    return s.writeRebuildPublic(data.enabled);
  });
