import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { sanitizeShare, type ShareAttachment } from "@/lib/chat-share";

import { supabase } from "@/integrations/supabase/client";
import { notifyChatSent } from "@/lib/notify.functions";
import { logAction } from "@/lib/activity";
import { toast } from "sonner";
import { BLOCKED_MESSAGE, hasBlockedTerm } from "@/lib/word-filter";

export const CHAT_PAGE_SIZE = 30;
export const QUICK_REACTIONS = ["🔥", "😂", "💀", "👍", "😭", "🏈"];

export type ChatAttachment =
  | ShareAttachment
  | { type: "gif"; url: string; preview?: string; width?: number; height?: number }
  | { type: "poll"; question: string; options: string[] }
  | {
      type: "player";
      playerId: string;
      name: string;
      position: string;
      team: string;
      rank?: number | null;
      proj?: number | null;
    };

export type ChatMessage = {
  id: string;
  userId: string;
  displayName: string;
  teamName: string;
  body: string;
  imagePath: string | null;
  attachment: ChatAttachment | null;
  replyToId: string | null;
  mentions: string[];
  createdAt: string;
  editedAt?: string | null;
  pinnedAt?: string | null;
  status?: "pending" | "failed";
};

export type Reaction = { messageId: string; userId: string; displayName: string; emoji: string };

export type ChatRoom =
  | { kind: "league"; leagueId: string }
  | { kind: "dm"; threadId: string };

export function roomKey(room: ChatRoom | null): string {
  if (!room) return "";
  return room.kind === "league" ? `league:${room.leagueId}` : `dm:${room.threadId}`;
}

type Row = Record<string, unknown>;

function asAttachment(value: unknown): ChatAttachment | null {
  if (!value || typeof value !== "object") return null;
  const v = value as { type?: string };
  // Shares are cleaned on every read so a bad row can't break a chat.
  if (v.type === "share") return sanitizeShare(value);
  return v.type === "gif" || v.type === "player" || v.type === "poll" ? (value as ChatAttachment) : null;
}

function toMessage(row: Row): ChatMessage {
  return {
    id: String(row["id"]),
    userId: String(row["user_id"]),
    displayName: String(row["display_name"] ?? "Member"),
    teamName: String(row["team_name"] ?? ""),
    body: String(row["body"] ?? ""),
    imagePath: (row["image_path"] as string | null) ?? null,
    attachment: asAttachment(row["attachment"]),
    replyToId: (row["reply_to_id"] as string | null) ?? null,
    mentions: Array.isArray(row["mentions"]) ? (row["mentions"] as string[]) : [],
    createdAt: String(row["created_at"]),
    editedAt: (row["edited_at"] as string | null | undefined) ?? null,
    pinnedAt: (row["pinned_at"] as string | null | undefined) ?? null,
  };
}

function tables(room: ChatRoom) {
  return room.kind === "league"
    ? { messages: "chat_messages" as const, reactions: "chat_reactions" as const }
    : { messages: "dm_messages" as const, reactions: "dm_reactions" as const };
}

function scopeFilter(room: ChatRoom) {
  return room.kind === "league"
    ? { column: "league_id", value: room.leagueId }
    : { column: "thread_id", value: room.threadId };
}

export type SendInput = {
  body: string;
  imagePath?: string | null;
  attachment?: ChatAttachment | null;
  replyToId?: string | null;
  mentions?: string[];
};

export type ChatIdentity = {
  userId: string;
  displayName: string;
  teamName: string;
};

/**
 * One chat room (the league room or a DM thread): newest 30 messages, older
 * pages on demand, live inserts/deletes, reactions, and optimistic sending.
 */
export function useChatRoom(room: ChatRoom | null, me: ChatIdentity | null) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  /** False while the live connection is down (phone slept, network dropped). */
  const [connected, setConnected] = useState(true);
  const key = roomKey(room);
  const messagesRef = useRef<ChatMessage[]>([]);
  messagesRef.current = messages;
  const meRef = useRef<ChatIdentity | null>(me);
  meRef.current = me;
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const lastTypingSent = useRef(0);
  const [typers, setTypers] = useState<Record<string, { name: string; at: number }>>({});
  // Typing names fade after 5 seconds without a new keystroke.
  useEffect(() => {
    const t = setInterval(() => setTypers((prev) => {
      const now = Date.now();
      const next = Object.fromEntries(Object.entries(prev).filter(([, v]) => now - v.at < 5000));
      return Object.keys(next).length === Object.keys(prev).length ? prev : next;
    }), 1500);
    return () => clearInterval(t);
  }, []);

  const loadReactions = useCallback(
    async (ids: string[]) => {
      if (!room || ids.length === 0) return;
      const { data } = await supabase
        .from(tables(room).reactions)
        .select("message_id, user_id, display_name, emoji")
        .in("message_id", ids);
      if (!data) return;
      setReactions((prev) => {
        const kept = prev.filter((r) => !ids.includes(r.messageId));
        return [
          ...kept,
          ...data.map((r) => ({
            messageId: r.message_id,
            userId: r.user_id,
            displayName: r.display_name ?? "",
            emoji: r.emoji,
          })),
        ];
      });
    },
    [room],
  );

  // Initial page + realtime subscription.
  useEffect(() => {
    if (!room) {
      setMessages([]);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    const { messages: table } = tables(room);
    const scope = scopeFilter(room);

    void supabase
      .from(table)
      .select("*")
      .eq(scope.column, scope.value)
      .order("created_at", { ascending: false })
      .limit(CHAT_PAGE_SIZE)
      .then(({ data }) => {
        if (!active) return;
        const rows = ((data ?? []) as Row[]).map(toMessage).reverse();
        setMessages(rows);
        setHasMore(rows.length === CHAT_PAGE_SIZE);
        setLoading(false);
        void loadReactions(rows.map((m) => m.id));
      });

    let everConnected = false;
    const channel = supabase
      .channel(`chat-${key}`, { config: { broadcast: { self: false } } })
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table,
          filter: `${scope.column}=eq.${scope.value}`,
        },
        (payload) => {
          const msg = toMessage(payload.new as Row);
          setMessages((prev) =>
            prev.some((m) => m.id === msg.id)
              ? prev
              : [...prev.filter((m) => !(m.status === "pending" && m.userId === msg.userId && m.body === msg.body)), msg],
          );
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table,
          filter: `${scope.column}=eq.${scope.value}`,
        },
        (payload) => {
          // Edits and pins.
          const msg = toMessage(payload.new as Row);
          setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, body: msg.body, editedAt: msg.editedAt ?? null, pinnedAt: msg.pinnedAt ?? null } : m)));
        },
      )
      .on("broadcast", { event: "typing" }, (payload) => {
        const p = (payload["payload"] ?? {}) as { userId?: string; name?: string };
        if (!p.userId || p.userId === meRef.current?.userId) return;
        setTypers((prev) => ({ ...prev, [p.userId!]: { name: p.name ?? "Someone", at: Date.now() } }));
      })
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table,
        },
        (payload) => {
          const old = payload.old as Row;
          setMessages((prev) => prev.filter((m) => m.id !== String(old["id"])));
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: tables(room).reactions },
        (payload) => {
          // Only reload the one message that changed, and only if it's in this room.
          const row = ((payload.new && Object.keys(payload.new).length ? payload.new : payload.old) ?? {}) as Row;
          const id = row["message_id"] ? String(row["message_id"]) : null;
          const ids = messagesRef.current.map((m) => m.id);
          if (id) {
            if (ids.includes(id)) void loadReactions([id]);
            return;
          }
          void loadReactions(ids);
        },
      )
      .subscribe((status) => {
        if (!active) return;
        if (status === "SUBSCRIBED") {
          // A reconnect (not the first join): pick up anything sent while we were away.
          if (everConnected) void catchUp();
          everConnected = true;
          setConnected(true);
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setConnected(false);
        }
      });

    /** Load messages newer than the newest one on screen (after sleep or a dropped connection). */
    async function catchUp() {
      const newest = [...messagesRef.current].reverse().find((m) => m.status !== "pending" && m.status !== "failed");
      if (!newest) return;
      const { data } = await supabase
        .from(table)
        .select("*")
        .eq(scope.column, scope.value)
        .gt("created_at", newest.createdAt)
        .order("created_at", { ascending: true })
        .limit(200);
      if (!active || !data?.length) return;
      const rows = (data as Row[]).map(toMessage);
      setMessages((prev) => {
        const have = new Set(prev.map((m) => m.id));
        const fresh = rows.filter((m) => !have.has(m.id));
        return fresh.length ? [...prev, ...fresh] : prev;
      });
      void loadReactions(rows.map((m) => m.id));
    }
    const onVisible = () => {
      if (document.visibilityState === "visible") void catchUp();
    };
    const onOnline = () => void catchUp();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);

    channelRef.current = channel;
    return () => {
      active = false;
      channelRef.current = null;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      void supabase.removeChannel(channel);
    };
  }, [key, room, loadReactions]);

  const loadOlder = useCallback(async () => {
    if (!room || loadingOlder || !hasMore) return;
    const oldest = messagesRef.current[0];
    if (!oldest) return;
    setLoadingOlder(true);
    const scope = scopeFilter(room);
    const { data } = await supabase
      .from(tables(room).messages)
      .select("*")
      .eq(scope.column, scope.value)
      .lt("created_at", oldest.createdAt)
      .order("created_at", { ascending: false })
      .limit(CHAT_PAGE_SIZE);
    const rows = ((data ?? []) as Row[]).map(toMessage).reverse();
    setMessages((prev) => [...rows, ...prev]);
    setHasMore(rows.length === CHAT_PAGE_SIZE);
    setLoadingOlder(false);
    void loadReactions(rows.map((m) => m.id));
  }, [room, loadingOlder, hasMore, loadReactions]);

  const send = useCallback(
    async (input: SendInput) => {
      if (!room || !me) return false;
      const text = input.body.trim();
      if (!text && !input.imagePath && !input.attachment) return false;
      if (hasBlockedTerm(text)) {
        toast.error(BLOCKED_MESSAGE);
        return false;
      }
      const tempId = `tmp-${crypto.randomUUID()}`;
      const optimistic: ChatMessage = {
        id: tempId,
        userId: me.userId,
        displayName: me.displayName,
        teamName: me.teamName,
        body: text,
        imagePath: input.imagePath ?? null,
        attachment: input.attachment ?? null,
        replyToId: input.replyToId ?? null,
        mentions: input.mentions ?? [],
        createdAt: new Date().toISOString(),
        status: "pending",
      };
      setMessages((prev) => [...prev, optimistic]);

      const base = {
        user_id: me.userId,
        display_name: me.displayName,
        body: text,
        image_path: input.imagePath ?? null,
        attachment: (input.attachment ?? null) as never,
        reply_to_id: input.replyToId ?? null,
      };

      const { data, error } =
        room.kind === "league"
          ? await supabase
              .from("chat_messages")
              .insert({
                ...base,
                team_name: me.teamName,
                league_id: room.leagueId,
                mentions: (input.mentions ?? []) as never,
              })
              .select("*")
              .single()
          : await supabase
              .from("dm_messages")
              .insert({ ...base, thread_id: room.threadId })
              .select("*")
              .single();

      if (error || !data) {
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...m, status: "failed" as const } : m)),
        );
        return false;
      }

      if (room.kind === "dm") {
        void supabase
          .from("dm_threads")
          .update({ last_message_at: new Date().toISOString() })
          .eq("id", room.threadId);
      }

      logAction(room.kind === "league" ? "Chat message sent" : "Direct message sent");
      const saved = toMessage(data as Row);
      // Fire-and-forget: alert whoever should hear about this message.
      void notifyChatSent({
        data: { kind: room.kind === "league" ? "league" : "dm", messageId: saved.id },
      }).catch(() => {});
      setMessages((prev) => {
        const withoutTemp = prev.filter((m) => m.id !== tempId);
        return withoutTemp.some((m) => m.id === saved.id) ? withoutTemp : [...withoutTemp, saved];
      });
      return true;
    },
    [room, me],
  );

  const remove = useCallback(
    async (id: string) => {
      if (!room) return;
      setMessages((prev) => prev.filter((m) => m.id !== id));
      await supabase.from(tables(room).messages).delete().eq("id", id);
    },
    [room],
  );

  const retry = useCallback(
    async (id: string) => {
      const failed = messagesRef.current.find((m) => m.id === id);
      if (!failed) return;
      setMessages((prev) => prev.filter((m) => m.id !== id));
      await send({
        body: failed.body,
        imagePath: failed.imagePath,
        attachment: failed.attachment,
        replyToId: failed.replyToId,
        mentions: failed.mentions,
      });
    },
    [send],
  );

  const toggleReaction = useCallback(
    async (messageId: string, emoji: string) => {
      if (!room || !me || messageId.startsWith("tmp-")) return;
      const mine = reactions.some(
        (r) => r.messageId === messageId && r.userId === me.userId && r.emoji === emoji,
      );
      if (mine) {
        setReactions((prev) =>
          prev.filter(
            (r) => !(r.messageId === messageId && r.userId === me.userId && r.emoji === emoji),
          ),
        );
        await supabase
          .from(tables(room).reactions)
          .delete()
          .eq("message_id", messageId)
          .eq("user_id", me.userId)
          .eq("emoji", emoji);
      } else {
        setReactions((prev) => [
          ...prev,
          { messageId, userId: me.userId, displayName: me.displayName, emoji },
        ]);
        await supabase.from(tables(room).reactions).insert({
          message_id: messageId,
          user_id: me.userId,
          display_name: me.displayName,
          emoji,
        });
      }
    },
    [room, me, reactions],
  );

  const reactionsByMessage = useMemo(() => {
    const map = new Map<string, { emoji: string; count: number; names: string[]; mine: boolean }[]>();
    for (const r of reactions) {
      const list = map.get(r.messageId) ?? [];
      const found = list.find((x) => x.emoji === r.emoji);
      if (found) {
        found.count += 1;
        found.names.push(r.displayName);
        if (r.userId === me?.userId) found.mine = true;
      } else {
        list.push({
          emoji: r.emoji,
          count: 1,
          names: [r.displayName],
          mine: r.userId === me?.userId,
        });
      }
      map.set(r.messageId, list);
    }
    return map;
  }, [reactions, me?.userId]);

  /** Tell the room you're typing (at most every 3 seconds). */
  const typing = useCallback(() => {
    const ch = channelRef.current;
    if (!ch || !meRef.current || Date.now() - lastTypingSent.current < 3000) return;
    lastTypingSent.current = Date.now();
    void ch.send({ type: "broadcast", event: "typing", payload: { userId: meRef.current.userId, name: meRef.current.displayName } });
  }, []);

  const edit = useCallback(async (id: string, body: string) => {
    if (!room) return false;
    const text = body.trim();
    if (!text) return false;
    if (hasBlockedTerm(text)) { toast.error(BLOCKED_MESSAGE); return false; }
    const prev = messagesRef.current.find((m) => m.id === id);
    setMessages((cur) => cur.map((m) => (m.id === id ? { ...m, body: text, editedAt: new Date().toISOString() } : m)));
    try {
      const { editChatMessage } = await import("./chat-extras.functions");
      await editChatMessage({ data: { kind: room.kind === "league" ? "league" : "dm", id, body: text } });
      return true;
    } catch (e) {
      if (prev) setMessages((cur) => cur.map((m) => (m.id === id ? prev : m)));
      toast.error(e instanceof Error ? e.message : "Couldn't edit that.");
      return false;
    }
  }, [room]);

  const pin = useCallback(async (id: string, pinned: boolean) => {
    if (!room || room.kind !== "league") return;
    setMessages((cur) => cur.map((m) => (m.id === id ? { ...m, pinnedAt: pinned ? new Date().toISOString() : null } : m)));
    try {
      const { pinChatMessage } = await import("./chat-extras.functions");
      await pinChatMessage({ data: { id, pinned } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't pin that.");
    }
  }, [room]);

  /** Search this room's messages (newest first). */
  const search = useCallback(async (q: string) => {
    if (!room || q.trim().length < 2) return [] as ChatMessage[];
    const scope = scopeFilter(room);
    const { data } = await supabase.from(tables(room).messages).select("*").eq(scope.column, scope.value)
      .ilike("body", `%${q.trim().replace(/[%_]/g, "")}%`).order("created_at", { ascending: false }).limit(40);
    return ((data ?? []) as Row[]).map(toMessage);
  }, [room]);

  const typingNames = useMemo(() => Object.values(typers).map((t) => t.name), [typers]);

  return {
    typing,
    typingNames,
    edit,
    pin,
    search,
    messages,
    loading,
    loadingOlder,
    hasMore,
    loadOlder,
    send,
    remove,
    retry,
    toggleReaction,
    reactionsByMessage,
    connected,
  };
}

/** Batches signed URLs for chat photos so each image is fetched once. */
export function useChatImages(paths: (string | null)[]) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const wanted = useMemo(
    () => paths.filter((p): p is string => !!p && !urls[p]),
    [paths, urls],
  );

  useEffect(() => {
    if (wanted.length === 0) return;
    let active = true;
    void supabase.storage
      .from("chat-images")
      .createSignedUrls(wanted, 60 * 60)
      .then(({ data }) => {
        if (!active || !data) return;
        setUrls((prev) => {
          const next = { ...prev };
          for (const d of data) if (d.path && d.signedUrl) next[d.path] = d.signedUrl;
          return next;
        });
      });
    return () => {
      active = false;
    };
  }, [wanted]);

  return urls;
}

export function formatDayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (same(date, today)) return "Today";
  if (same(date, yesterday)) return "Yesterday";
  return date.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** Votes on league chat polls: counts per option and your pick, kept live. */
export function usePollVotes(messageIds: string[], userId: string | null) {
  const [votes, setVotes] = useState<Record<string, { option: number; userId: string }[]>>({});
  const idsKey = messageIds.join(",");
  const db = supabase as unknown as import("@supabase/supabase-js").SupabaseClient;
  const load = useCallback(async (ids: string[]) => {
    if (!ids.length) return;
    const { data, error } = await db.from("chat_poll_votes").select("message_id, user_id, option_index").in("message_id", ids);
    if (error) return;
    setVotes((prev) => {
      const next = { ...prev };
      for (const id of ids) next[id] = [];
      for (const r of (data ?? []) as { message_id: string; user_id: string; option_index: number }[]) (next[r.message_id] ??= []).push({ option: r.option_index, userId: r.user_id });
      return next;
    });
  }, [db]);
  useEffect(() => {
    const ids = idsKey ? idsKey.split(",") : [];
    if (!ids.length) return;
    void load(ids);
    const ch = supabase.channel(`polls-${ids[0]}-${ids.length}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_poll_votes" }, (payload) => {
        const row = ((payload.new && Object.keys(payload.new).length ? payload.new : payload.old) ?? {}) as Record<string, unknown>;
        const id = row["message_id"] ? String(row["message_id"]) : null;
        if (id && ids.includes(id)) void load([id]);
      })
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [idsKey, load]);
  const vote = useCallback(async (messageId: string, option: number) => {
    if (!userId) return;
    setVotes((prev) => ({ ...prev, [messageId]: [...(prev[messageId] ?? []).filter((v) => v.userId !== userId), { option, userId }] }));
    const { error } = await db.from("chat_poll_votes").upsert({ message_id: messageId, user_id: userId, option_index: option }, { onConflict: "message_id,user_id" });
    if (error) { toast.error("Couldn't save your vote."); void load([messageId]); }
  }, [db, userId, load]);
  return { votes, vote };
}
