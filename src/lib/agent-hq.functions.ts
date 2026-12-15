import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Site admin: everything the Agent HQ (/admin/hq) draws from, in one read-only call.
 * The screen asks every 30 seconds while it is open and visible, and never otherwise.
 */
export const getAgentHq = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await (context.supabase as unknown as { rpc: (fn: string, args: unknown) => Promise<{ data: unknown }> }).rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Site admin only.");
    return (await import("./agent-hq.server")).readAgentHq();
  });

export const agentHqQuery = queryOptions({ queryKey: ["admin", "hq"], queryFn: () => getAgentHq(), staleTime: 20_000 });
