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

    let dm = 0;
    const { data: threads } = await supabase.from("dm_threads").select("id");
    for (const thread of threads ?? []) {
      const since = await lastSeen(userId, `dm:${thread.id}`);
      const { count } = await supabase
        .from("dm_messages")
        .select("id", { count: "exact", head: true })
        .eq("thread_id", thread.id)
        .neq("user_id", userId)
        .gt("created_at", since);
      dm += count ?? 0;
    }
    if (dm > 0) mention = true;

    setState({ total: league + dm, league, dm, mention });
  }, [userId, leagueId]);

  useEffect(() => {
    if (!userId) return;
    void refresh();
    const onSeen = () => void refresh();
    window.addEventListener(SEEN_EVENT, onSeen);
    const channel = supabase
      .channel("chat-unread")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, () =>
        void refresh(),
      )
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "dm_messages" }, () =>
        void refresh(),
      )
      .subscribe();
    return () => {
      window.removeEventListener(SEEN_EVENT, onSeen);
      void supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  useEffect(() => {
    if (userId && viewingChat && leagueId) void markRoomSeen(userId, `league:${leagueId}`);
  }, [userId, viewingChat, leagueId, state.league]);

  return state;
}

export function formatUnread(count: number): string {
  return count > 99 ? "99+" : String(count);
}
