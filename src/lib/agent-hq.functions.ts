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

/**
 * Site admin: the GM's Assistant does the flags the admin ticked. Only keys go over; the server rebuilds the HQ and the
 * assistant's plans and acts only where a safe plan still stands (agent-hq-fix.server.ts).
 */
export const fixAgentFlags = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { keys: string[] }) => ({ keys: Array.isArray(d?.keys) ? d.keys.map((k) => String(k).slice(0, 200)).slice(0, 40) : [] }))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    return (await import("./agent-hq-fix.server")).fixFlags(data.keys);
  });

/**
 * Anyone signed in: may this person watch the HQ? (Site admin always; others when Cory shares it.) Asked only
 * when the profile menu opens or the HQ screen loads, never at start-up.
 */
export const canWatchHq = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await (context.supabase as unknown as { rpc: (fn: string, args: unknown) => Promise<{ data: unknown }> }).rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (isAdmin) return { watch: true, admin: true };
    const { mayWatch } = await import("./agent-hq");
    const sharing = await (await import("./agent-hq.server")).readHqSharing().catch(() => null);
    return { watch: Boolean(sharing && mayWatch(sharing, context.userId)), admin: false };
  });

/**
 * A viewer's copy of the HQ: built and stripped on the server (agent-hq viewerHq), so no flag text, error,
 * evidence pack, security or economy number, feedback or link ever reaches their phone. Look only: the
 * actions above stay site-admin only.
 */
export const getAgentHqView = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { mayWatch } = await import("./agent-hq");
    const srv = await import("./agent-hq.server");
    const { data: isAdmin } = await (context.supabase as unknown as { rpc: (fn: string, args: unknown) => Promise<{ data: unknown }> }).rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin && !mayWatch(await srv.readHqSharing(), context.userId)) throw new Error("The Agent HQ isn't shared with you.");
    return srv.readAgentHqForViewer();
  });

/** Site admin: who else may watch the HQ. */
export const getHqSharing = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    return (await import("./agent-hq.server")).readHqSharingForAdmin();
  });

export const setHqSharing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { mode: string; usernames?: string[] }) => ({
    mode: (d?.mode === "everyone" || d?.mode === "list" ? d.mode : "off") as "off" | "everyone" | "list",
    usernames: Array.isArray(d?.usernames) ? d.usernames.map((u) => String(u).slice(0, 40)).slice(0, 100) : [],
  }))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    return (await import("./agent-hq.server")).saveHqSharing(data.mode, data.usernames);
  });

export const agentHqQuery = queryOptions({ queryKey: ["admin", "hq"], queryFn: () => getAgentHq(), staleTime: 20_000 });

/**
 * The Ratings Asker's count: a member was shown the rating prompt. Signed in only; stores a time, never who.
 * Limited to a few calls a day per account so it can't be used to inflate the count.
 */
export const noteRatingAskFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { takeRate } = await import("./rate-limit.server");
    if (!(await takeRate(`rate-ask:${context.userId}`, 86_400, 3))) return { ok: false };
    await (await import("./agent-desks.server")).noteRatingAsk();
    return { ok: true };
  });
