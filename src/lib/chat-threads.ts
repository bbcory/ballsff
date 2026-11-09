/**
 * Conversation list: every league chat you belong to, plus your direct
 * messages and group chats.
 */
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { loadPeople, type Person } from "@/lib/friends";
import { sanitizeShare, sharePreview } from "@/lib/chat-share";

/** List preview for a message with no text: "Shared a play: …", "sent a GIF". */
function attachmentPreview(attachment: unknown): string {
  const share = sanitizeShare(attachment);
  if (share) return sharePreview(share);
  const type = (attachment as { type?: string } | null)?.type;
  if (type === "gif") return "sent a GIF";
  if (type === "poll") return "started a poll";
  if (type === "player") return "shared a player";
  return "sent an attachment";
}

export type ChatThread = {
  id: string;
  kind: "dm" | "group";
  title: string;
  members: Person[];
  lastMessageAt: string;
  preview: string;
  /** Who sent the newest message (unread dots skip your own). */
  lastUserId: string | null;
};

export type LeagueRoom = {
  leagueId: string;
  name: string;
  lastMessageAt: string | null;
  preview: string;
  lastUserId: string | null;
};

export function useLeagueRooms(userId: string | null) {
  return useQuery({
    queryKey: ["chat", "league-rooms", userId],
    enabled: Boolean(userId),
    staleTime: 15_000,
    queryFn: async (): Promise<LeagueRoom[]> => {
      if (!userId) return [];
      const { data: memberships } = await supabase
        .from("league_members")
        .select("league_id, leagues(name)")
        .eq("user_id", userId)
        .eq("status", "active");

      const rooms: LeagueRoom[] = await Promise.all((memberships ?? []).map(async (row) => {
        const league = row.leagues as { name: string } | null;
        const { data: last } = await supabase
          .from("chat_messages")
          .select("body, display_name, created_at, user_id, attachment")
          .eq("league_id", row.league_id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        return {
          leagueId: row.league_id,
          name: league?.name ?? "League",
          lastMessageAt: last?.created_at ?? null,
          preview: last ? `${last.display_name}: ${last.body || attachmentPreview(last.attachment)}` : "No messages yet",
          lastUserId: last?.user_id ?? null,
        };
      }));
      rooms.sort((a, b) => (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? ""));
      return rooms;
    },
  });
}

export function useChatThreads(userId: string | null) {
  return useQuery({
    queryKey: ["chat", "threads", userId],
    enabled: Boolean(userId),
    staleTime: 10_000,
    queryFn: async (): Promise<ChatThread[]> => {
      if (!userId) return [];
      const { data: threads } = await supabase
        .from("dm_threads")
        .select("id, kind, name, user_low, user_high, last_message_at")
        .order("last_message_at", { ascending: false });
      const rows = threads ?? [];
      if (rows.length === 0) return [];

      const { data: participants } = await supabase
        .from("dm_participants")
        .select("thread_id, user_id, hidden_at")
        .in(
          "thread_id",
          rows.map((r) => r.id),
        );

      const memberIds = new Set<string>();
      for (const row of rows) {
        if (row.user_low) memberIds.add(row.user_low);
        if (row.user_high) memberIds.add(row.user_high);
      }
      for (const p of participants ?? []) memberIds.add(p.user_id);
      memberIds.delete(userId);
      const people = await loadPeople([...memberIds]);

      const out: ChatThread[] = await Promise.all(rows.map(async (row): Promise<ChatThread> => {
        const ids =
          row.kind === "group"
            ? (participants ?? []).filter((p) => p.thread_id === row.id).map((p) => p.user_id)
            : [row.user_low, row.user_high].filter((id): id is string => Boolean(id));
        const members = ids
          .filter((id) => id !== userId)
          .map((id) => people.get(id))
          .filter((p): p is Person => Boolean(p));

        const { data: last } = await supabase
          .from("dm_messages")
          .select("body, display_name, created_at, user_id, attachment")
          .eq("thread_id", row.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        return {
          id: row.id,
          kind: row.kind === "group" ? "group" : "dm",
          title:
            row.kind === "group"
              ? row.name || "Group chat"
              : (members[0]?.name ?? "Direct message"),
          members,
          lastMessageAt: last?.created_at ?? row.last_message_at,
          preview: last
            ? `${row.kind === "group" ? `${last.display_name}: ` : ""}${last.body || attachmentPreview(last.attachment)}`
            : "No messages yet",
          lastUserId: last?.user_id ?? null,
        };
      }));
      const hiddenAt = new Map(
        (participants ?? []).filter((p) => p.user_id === userId && p.hidden_at).map((p) => [p.thread_id, p.hidden_at as string]),
      );
      out.sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
      return out.filter((t) => {
        const h = hiddenAt.get(t.id);
        return !h || (t.lastMessageAt ?? "") > h;
      });
    },
  });
}

/** Creates a named group chat and adds everyone, including the creator. */
export async function createGroupThread(meId: string, name: string, memberIds: string[]) {
  const { data, error } = await supabase
    .from("dm_threads")
    .insert({ kind: "group", name, created_by: meId })
    .select("id")
    .single();
  if (error || !data) throw new Error(error?.message ?? "Could not create that group.");

  const rows = [meId, ...memberIds.filter((id) => id !== meId)].map((user_id) => ({
    thread_id: data.id,
    user_id,
    added_by: meId,
  }));
  const { error: memberError } = await supabase.from("dm_participants").insert(rows);
  if (memberError) throw new Error(memberError.message);
  return data.id;
}

export async function loadThread(threadId: string) {
  const { data } = await supabase
    .from("dm_threads")
    .select("id, kind, name, user_low, user_high")
    .eq("id", threadId)
    .maybeSingle();
  return data;
}

export async function loadThreadMembers(threadId: string): Promise<string[]> {
  const { data } = await supabase
    .from("dm_participants")
    .select("user_id")
    .eq("thread_id", threadId);
  return (data ?? []).map((r) => r.user_id);
}
