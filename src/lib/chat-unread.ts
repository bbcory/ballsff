import { useCallback, useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

const EPOCH = new Date(0).toISOString();
const SEEN_EVENT = "bb-chat-seen";

function localKey(room: string) {
  return `bb-chat-seen:${room}`;
}

function localSeen(room: string): string {
  try {
    return localStorage.getItem(localKey(room)) ?? EPOCH;
  } catch {
    return EPOCH;
  }
}

/** Marks a room read for this user, on this device and in the database. */
export async function markRoomSeen(userId: string | null, room: string) {
  const now = new Date().toISOString();
  try {
    localStorage.setItem(localKey(room), now);
  } catch {
    // ignore storage failures
  }
  window.dispatchEvent(new CustomEvent(SEEN_EVENT, { detail: room }));
  if (!userId) return;
  await supabase
    .from("chat_reads")
    .upsert({ user_id: userId, room_key: room, last_seen_at: now }, { onConflict: "user_id,room_key" });
}

async function lastSeen(userId: string, room: string): Promise<string> {
  const { data } = await supabase
    .from("chat_reads")
    .select("last_seen_at")
    .eq("user_id", userId)
    .eq("room_key", room)
    .maybeSingle();
  const remote = data?.last_seen_at ?? EPOCH;
  const local = localSeen(room);
  return remote > local ? remote : local;
}

/**
 * When you last opened every chat, keyed by room ("league:<id>" / "dm:<id>"):
 * the newer of this device's copy and the saved one. Refreshes when a room is marked seen.
 */
export function useChatReads(userId: string | null): Record<string, string> {
  const [reads, setReads] = useState<Record<string, string>>({});
  const refresh = useCallback(async () => {
    if (!userId) return;
    const { data } = await supabase.from("chat_reads").select("room_key, last_seen_at").eq("user_id", userId);
    const out: Record<string, string> = {};
    for (const r of data ?? []) {
      const local = localSeen(r.room_key);
      out[r.room_key] = local > r.last_seen_at ? local : r.last_seen_at;
    }
    setReads(out);
  }, [userId]);
  useEffect(() => {
    void refresh();
    const onSeen = (e: Event) => {
      const room = (e as CustomEvent<string>).detail;
      if (room) setReads((cur) => ({ ...cur, [room]: new Date().toISOString() }));
    };
    window.addEventListener(SEEN_EVENT, onSeen);
    return () => window.removeEventListener(SEEN_EVENT, onSeen);
  }, [refresh]);
  return reads;
}

export type ChatUnread = { total: number; league: number; dm: number; mention: boolean };

const EMPTY: ChatUnread = { total: 0, league: 0, dm: 0, mention: false };

/**
 * Unread counts for the league room plus every DM thread, with a separate flag
 * when the user was @mentioned.
 */
export function useUnreadChat(
  userId: string | null,
  leagueId: string | null,
  viewingChat: boolean,
): ChatUnread {
  const [state, setState] = useState<ChatUnread>(EMPTY);
  const [dmThreadIds, setDmThreadIds] = useState<string[]>([]);

  const refresh = useCallback(async () => {
    if (!userId) {
      setState(EMPTY);
      return;
    }

    let league = 0;
    let mention = false;
    if (leagueId) {
      const since = await lastSeen(userId, `league:${leagueId}`);
      const { data } = await supabase
        .from("chat_messages")
        .select("user_id, mentions")
        .eq("league_id", leagueId)
        .gt("created_at", since)
        .limit(200);
      const rows = (data ?? []).filter((r) => r.user_id !== userId);
      league = rows.length;
      mention = rows.some((r) => Array.isArray(r.mentions) && (r.mentions as string[]).includes(userId));
    }

    // DMs: one read of every last-seen time and one read of recent messages, instead of two queries per thread.
    let dm = 0;
    const { data: threads } = await supabase.from("dm_threads").select("id");
    const threadIds = (threads ?? []).map((t) => t.id as string);
    setDmThreadIds((prev) => (prev.join(",") === threadIds.join(",") ? prev : threadIds));
    if (threadIds.length) {
      const { data: reads } = await supabase
        .from("chat_reads")
        .select("room_key, last_seen_at")
        .eq("user_id", userId)
        .in("room_key", threadIds.map((id) => `dm:${id}`));
      const remote = new Map((reads ?? []).map((r) => [r.room_key as string, r.last_seen_at as string]));
      const seenFor = (id: string) => {
        const r = remote.get(`dm:${id}`) ?? EPOCH;
        const l = localSeen(`dm:${id}`);
        return r > l ? r : l;
      };
      const oldest = threadIds.map(seenFor).sort()[0] ?? EPOCH;
      const { data: msgs } = await supabase
        .from("dm_messages")
        .select("thread_id, created_at")
        .in("thread_id", threadIds)
        .neq("user_id", userId)
        .gt("created_at", oldest)
        .limit(500);
      for (const m of msgs ?? []) if ((m.created_at as string) > seenFor(m.thread_id as string)) dm += 1;
    }
    if (dm > 0) mention = true;

    setState({ total: league + dm, league, dm, mention });
  }, [userId, leagueId]);

  useEffect(() => {
    if (!userId) return;
    void refresh();
    // Bursts of messages trigger one recount, not one per message.
    let timer: number | undefined;
    const soon = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(() => void refresh(), 1_500);
    };
    const onSeen = () => void refresh();
    window.addEventListener(SEEN_EVENT, onSeen);
    // Listen only to this league's room and this user's own DM threads, not every message in the app.
    // Unique per mounted badge: Supabase hands back an already-subscribed channel for a
    // repeated name, and adding listeners to it throws (crashed every page when two badges mounted).
    let channel = supabase.channel(`chat-unread-${userId}-${leagueId ?? "none"}-${++unreadChannelSeq}`);
    if (leagueId) {
      channel = channel.on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages", filter: `league_id=eq.${leagueId}` },
        soon,
      );
    }
    if (dmThreadIds.length) {
      channel = channel.on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "dm_messages", filter: `thread_id=in.(${dmThreadIds.slice(0, 100).join(",")})` },
        soon,
      );
    }
    channel.subscribe();
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener(SEEN_EVENT, onSeen);
      void supabase.removeChannel(channel);
    };
  }, [userId, leagueId, dmThreadIds, refresh]);

  useEffect(() => {
    if (userId && viewingChat && leagueId) void markRoomSeen(userId, `league:${leagueId}`);
  }, [userId, viewingChat, leagueId, state.league]);

  return state;
}

let unreadChannelSeq = 0;

export function formatUnread(count: number): string {
  return count > 99 ? "99+" : String(count);
}
