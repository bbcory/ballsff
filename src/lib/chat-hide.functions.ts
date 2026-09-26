import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Hide a conversation for you only. A new message from the other side brings it back. */
export const hideChatThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { threadId: string }) => z.object({ threadId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: thread } = await context.supabase.from("dm_threads").select("id").eq("id", data.threadId).maybeSingle();
    if (!thread) throw new Error("Conversation not found.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("dm_participants")
      .upsert({ thread_id: data.threadId, user_id: context.userId, hidden_at: new Date().toISOString() }, { onConflict: "thread_id,user_id" });
    if (error) throw new Error("Couldn't remove that chat.");
    return { ok: true };
  });
