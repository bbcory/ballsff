/**
 * Sends a share (plus an optional note) into a league chat, a DM or a group,
 * the same way the chat composer does: insert the message, bump the DM
 * thread, then fire the push through notifyChatSent (which checks membership
 * and mutes server-side). RLS decides who may post where.
 */
import { supabase } from "@/integrations/supabase/client";
import { openDmThread } from "@/lib/chat-members";
import { sanitizeShare, type ShareAttachment } from "@/lib/chat-share";
import { notifyChatSent } from "@/lib/notify.functions";
import { logAction } from "@/lib/activity";
import { hasBlockedTerm } from "@/lib/word-filter";

export type ShareTarget =
  | { kind: "league"; leagueId: string; name: string }
  | { kind: "dm"; threadId: string; name: string }
  | { kind: "person"; userId: string; name: string };

export type ShareSender = { userId: string; displayName: string; teamNameFor: (leagueId: string) => string };

export function targetKey(t: ShareTarget): string {
  return t.kind === "league" ? `league:${t.leagueId}` : t.kind === "dm" ? `dm:${t.threadId}` : `person:${t.userId}`;
}

/** Returns the chat path it landed in, or null if it failed. */
export async function sendShare(target: ShareTarget, share: ShareAttachment, note: string, me: ShareSender): Promise<string | null> {
  const clean = sanitizeShare(share);
  if (!clean) return null;
  const body = note.trim().slice(0, 2000);
  if (body && hasBlockedTerm(body)) return null;

  const base = {
    user_id: me.userId,
    display_name: me.displayName,
    body,
    image_path: null,
    attachment: clean as never,
    reply_to_id: null,
  };

  if (target.kind === "league") {
    const { data, error } = await supabase
      .from("chat_messages")
      .insert({ ...base, team_name: me.teamNameFor(target.leagueId), league_id: target.leagueId, mentions: [] as never })
      .select("id")
      .single();
    if (error || !data) return null;
    void notifyChatSent({ data: { kind: "league", messageId: data.id } }).catch(() => {});
    logAction("Shared to league chat");
    return `/chat/league/${target.leagueId}`;
  }

  const threadId = target.kind === "dm" ? target.threadId : await openDmThread(me.userId, target.userId);
  if (!threadId) return null;
  const { data, error } = await supabase
    .from("dm_messages")
    .insert({ ...base, thread_id: threadId })
    .select("id")
    .single();
  if (error || !data) return null;
  void supabase.from("dm_threads").update({ last_message_at: new Date().toISOString() }).eq("id", threadId);
  void notifyChatSent({ data: { kind: "dm", messageId: data.id } }).catch(() => {});
  logAction("Shared to a direct message");
  return `/chat/${threadId}`;
}
