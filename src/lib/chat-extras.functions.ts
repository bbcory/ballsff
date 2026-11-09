import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Chat edits (your own message, within 15 minutes) and pins (league commissioners). */

const EDIT_WINDOW_MS = 15 * 60_000;

export const editChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ kind: z.enum(["league", "dm"]), id: z.string().uuid(), body: z.string().trim().min(1).max(2000) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const table = data.kind === "league" ? "chat_messages" : "dm_messages";
    const { data: row } = await db.from(table).select("user_id, created_at").eq("id", data.id).maybeSingle();
    if (!row || row.user_id !== context.userId) throw new Error("You can only edit your own messages.");
    if (Date.now() - Date.parse(row.created_at) > EDIT_WINDOW_MS) throw new Error("Messages can be edited for 15 minutes.");
    const { hasBlockedTerm } = await import("./word-filter");
    if (hasBlockedTerm(data.body)) throw new Error("That message has a word we don't allow.");
    const { error } = await db.from(table).update({ body: data.body, edited_at: new Date().toISOString() }).eq("id", data.id);
    if (error) throw new Error(/edited_at/.test(error.message) ? "Editing turns on after the next app update." : "Couldn't save the edit.");
    return { ok: true };
  });

export const pinChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), pinned: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: msg } = await db.from("chat_messages").select("league_id").eq("id", data.id).maybeSingle();
    if (!msg?.league_id) throw new Error("Message not found.");
    const { data: m } = await db.from("league_members").select("role").eq("league_id", msg.league_id).eq("user_id", context.userId).eq("status", "active").maybeSingle();
    if (!["commissioner", "co_commissioner"].includes(m?.role ?? "")) throw new Error("Only the commissioner can pin messages.");
    if (data.pinned) {
      // Keep the three newest pins.
      const { data: pins } = await db.from("chat_messages").select("id").eq("league_id", msg.league_id).not("pinned_at", "is", null).order("pinned_at", { ascending: false });
      const extra = ((pins ?? []) as { id: string }[]).slice(2).map((p) => p.id);
      if (extra.length) await db.from("chat_messages").update({ pinned_at: null, pinned_by: null }).in("id", extra);
    }
    const { error } = await db.from("chat_messages").update(data.pinned ? { pinned_at: new Date().toISOString(), pinned_by: context.userId } : { pinned_at: null, pinned_by: null }).eq("id", data.id);
    if (error) throw new Error(/pinned_at/.test(error.message) ? "Pins turn on after the next app update." : "Couldn't pin that.");
    return { ok: true };
  });
