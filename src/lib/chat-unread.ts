import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

const KEY = "bb-chat-last-seen";

export function getChatLastSeen(): string {
  try {
    return localStorage.getItem(KEY) ?? new Date(0).toISOString();
  } catch {
    return new Date(0).toISOString();
  }
}

export function markChatSeen() {
  try {
    localStorage.setItem(KEY, new Date().toISOString());
  } catch {
    // ignore storage failures
  }
  window.dispatchEvent(new Event("bb-chat-seen"));
}

/** Unread league chat count for the signed-in user; refreshes on new messages and when chat is viewed. */
export function useUnreadChat(enabled: boolean, viewingChat: boolean): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const refresh = async () => {
      const since = getChatLastSeen();
      const { count: n } = await supabase
        .from("chat_messages")
        .select("id", { count: "exact", head: true })
        .gt("created_at", since);
      if (!cancelled) setCount(n ?? 0);
    };

    void refresh();
    const onSeen = () => setCount(0);
    window.addEventListener("bb-chat-seen", onSeen);
    const channel = supabase
      .channel("chat-unread")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages" },
        () => void refresh(),
      )
      .subscribe();

    return () => {
      cancelled = true;
      window.removeEventListener("bb-chat-seen", onSeen);
      void supabase.removeChannel(channel);
    };
  }, [enabled]);

  useEffect(() => {
    if (enabled && viewingChat) markChatSeen();
  }, [enabled, viewingChat, count]);

  return count;
}

export function formatUnread(count: number): string {
  return count > 99 ? "99+" : String(count);
}
