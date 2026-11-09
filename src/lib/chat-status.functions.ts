import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Read receipts and activity for one DM or group chat. Only someone in the
 * conversation can ask. Returns when each other member last opened it
 * (chat_reads is owner-only, so this reads it server-side after the check)
 * and, for 1-on-1 chats, the other person's last-active time through
 * social_last_seen, which respects their activity visibility.
 */
export const getThreadStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { threadId: string }) => z.object({ threadId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: inThread } = await context.supabase.rpc("is_dm_participant", {
      _thread_id: data.threadId,
      _user_id: context.userId,
    });
    if (!inThread) throw new Error("Conversation not found.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: thread } = await supabaseAdmin
      .from("dm_threads")
      .select("kind, user_low, user_high")
      .eq("id", data.threadId)
      .maybeSingle();
    if (!thread) throw new Error("Conversation not found.");

    let memberIds: string[];
    if (thread.kind === "group") {
      const { data: rows } = await supabaseAdmin.from("dm_participants").select("user_id").eq("thread_id", data.threadId);
      memberIds = (rows ?? []).map((r) => r.user_id as string);
    } else {
      memberIds = [thread.user_low, thread.user_high].filter((id): id is string => Boolean(id));
    }
    const others = memberIds.filter((id) => id !== context.userId);

    const seenAt: Record<string, string | null> = Object.fromEntries(others.map((id) => [id, null]));
    if (others.length) {
      const { data: reads } = await supabaseAdmin
        .from("chat_reads")
        .select("user_id, last_seen_at")
        .eq("room_key", `dm:${data.threadId}`)
        .in("user_id", others);
      for (const r of reads ?? []) seenAt[r.user_id as string] = (r.last_seen_at as string) ?? null;
    }

    let lastActive: string | null = null;
    if (thread.kind !== "group" && others[0]) {
      const { data: seen } = await context.supabase.rpc("social_last_seen", { member_id: others[0] });
      lastActive = typeof seen === "string" ? seen : null;
    }

    return { kind: thread.kind === "group" ? ("group" as const) : ("dm" as const), seenAt, lastActive };
  });
