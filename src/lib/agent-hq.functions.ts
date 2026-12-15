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

async function assertAdmin(context: { userId: string; supabase: unknown }) {
  const { data: isAdmin } = await (context.supabase as { rpc: (fn: string, args: unknown) => Promise<{ data: unknown }> }).rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!isAdmin) throw new Error("Site admin only.");
}

/** Site admin: mark a flag handled, or take the mark back. */
export const ackAgentFlag = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { key: string; on: boolean }) => ({ key: String(d?.key ?? "").slice(0, 200), on: Boolean(d?.on) }))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (!data.key) throw new Error("No flag given.");
    return (await import("./agent-hq.server")).setAgentAck(data.key, data.on);
  });

/** Site admin: run one of the frequent background jobs now, through its own endpoint and lease. */
export const runAgentJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { job: string }) => ({ job: String(d?.job ?? "").slice(0, 60) }))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    return (await import("./agent-hq-checks.server")).runJobNow(data.job);
  });

export const agentHqQuery = queryOptions({ queryKey: ["admin", "hq"], queryFn: () => getAgentHq(), staleTime: 20_000 });
