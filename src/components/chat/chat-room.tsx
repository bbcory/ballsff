import { TauntButton } from "@/components/taunt-button";
import { Link } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, Ban, BarChart3, CornerUpLeft, Flag, ImagePlus, Pencil, Pin, Search as SearchIcon, Send, Sticker, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import {
  formatDayLabel,
  formatTime,
  useChatImages,
  useChatRoom,
  usePollVotes,
  QUICK_REACTIONS,
  type ChatAttachment,
  type ChatIdentity,
  type ChatMessage,
  type ChatRoom,
} from "@/lib/chat";
import { playerPoolQuery } from "@/lib/engine-queries";
import { GifPicker } from "@/components/chat/gif-picker";
import { ReportDialog, type ReportTarget } from "@/components/chat/report-dialog";
import { useBlockedUsers } from "@/lib/moderation";
import { Button } from "@/components/ui/button";
import { BadgeMark } from "@/components/badges/badge-bits";
import { getBadgeShowcases } from "@/lib/badges.functions";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export type ChatMember = { userId: string; name: string; teamName: string };

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function Body({ text, highlight }: { text: string; highlight: boolean }) {
  const parts = text.split(/(@[\w.'-]+)/g);
  return (
    <p className="whitespace-pre-wrap break-words text-[15px] leading-snug">
      {parts.map((part, i) =>
        part.startsWith("@") ? (
          <span
            key={i}
            className={highlight ? "font-semibold text-primary" : "font-semibold text-primary/80"}
          >
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </p>
  );
}

function PlayerCard({ card }: { card: Extract<ChatAttachment, { type: "player" }> }) {
  return (
    <div className="mt-1.5 flex items-center gap-3 rounded-xl border border-border bg-surface-2 px-3 py-2">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/15 text-[11px] font-bold uppercase text-primary">
        {card.position}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{card.name}</span>
        <span className="block text-[11px] uppercase tracking-wide text-muted-foreground">
          {card.team || "FA"}
          {card.rank ? ` · PPR #${card.rank}` : ""}
        </span>
      </span>
    </div>
  );
}

export function ChatRoomView({
  room,
  me,
  members,
  leagueId,
  canDeleteAny,
  header,
}: {
  room: ChatRoom | null;
  me: ChatIdentity | null;
  members: ChatMember[];
  leagueId: string | null;
  canDeleteAny: boolean;
  header: ReactNode;
}) {
  const chat = useChatRoom(room, me);
  const blocking = useBlockedUsers(Boolean(me));
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const imageUrls = useChatImages(chat.messages.map((m) => m.imagePath));
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [mentionIds, setMentionIds] = useState<string[]>([]);
  const [openActions, setOpenActions] = useState<string | null>(null);
  const [gifOpen, setGifOpen] = useState(false);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [viewer, setViewer] = useState<string | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [pollOpen, setPollOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const pollIds = useMemo(() => chat.messages.filter((m) => m.attachment?.type === "poll" && !m.id.startsWith("tmp-")).map((m) => m.id), [chat.messages]);
  const polls = usePollVotes(room?.kind === "league" ? pollIds : [], me?.userId ?? null);
  const pins = useQuery({
    queryKey: ["chat-pins", room?.kind === "league" ? room.leagueId : null],
    enabled: room?.kind === "league",
    refetchInterval: 60_000,
    queryFn: async () => {
      if (room?.kind !== "league") return [] as { id: string; body: string; display_name: string }[];
      const { data, error } = await (supabase as unknown as import("@supabase/supabase-js").SupabaseClient).from("chat_messages").select("id, body, display_name, pinned_at").eq("league_id", room.leagueId).not("pinned_at", "is", null).order("pinned_at", { ascending: false }).limit(3);
      return error ? [] : ((data ?? []) as { id: string; body: string; display_name: string }[]);
    },
  });

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const textRef = useRef<HTMLTextAreaElement | null>(null);
  const anchorRef = useRef<{ height: number; top: number } | null>(null);

  const playerSearch = useQuery({
    ...playerPoolQuery(leagueId, "ALL", mentionQuery ?? ""),
    enabled: Boolean(leagueId) && (mentionQuery?.length ?? 0) >= 2,
  });
  const badgeUserIds = useMemo(() => [...new Set(chat.messages.map((message) => message.userId))], [chat.messages]);
  const badgeShowcases = useQuery({
    queryKey: ["badges", "chat", badgeUserIds],
    queryFn: () => getBadgeShowcases({ data: { userIds: badgeUserIds } }),
    enabled: badgeUserIds.length > 0,
    staleTime: 60_000,
  });

  const mentionMembers = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    return members.filter((m) => !q || m.name.toLowerCase().includes(q) || m.teamName.toLowerCase().includes(q)).slice(0, 5);
  }, [mentionQuery, members]);

  const mentionPlayers = useMemo(() => {
    if (!mentionQuery || mentionQuery.length < 2) return [];
    return (playerSearch.data?.players ?? []).slice(0, 5);
  }, [mentionQuery, playerSearch.data]);

  const atBottomRef = useRef(true);
  const countRef = useRef(0);
  const didInitialScroll = useRef(false);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    // iOS scrolls the whole page when the keyboard opens, which shoves the
    // header off screen and makes the thread jump. Keep the page pinned and
    // size the chat to the visible area instead.
    const update = () => {
      const open = window.innerHeight - viewport.height > 120;
      setKeyboardOpen(open);
      setViewportHeight(Math.round(viewport.height));

    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, []);

  const scrollToBottom = (smooth = false) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  };

  // Jump to the newest message only when the list actually grows and the
  // reader is already parked at the bottom.
  useLayoutEffect(() => {
    const count = chat.messages.length;
    const grew = count > countRef.current;
    countRef.current = count;
    if (anchorRef.current) return;
    if (!didInitialScroll.current && count > 0) {
      didInitialScroll.current = true;
      scrollToBottom();
      return;
    }
    if (grew && atBottomRef.current) scrollToBottom();
  }, [chat.messages.length]);

  // Hold the reading position when older messages load in above.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const anchor = anchorRef.current;
    if (!el || !anchor || chat.loadingOlder) return;
    el.scrollTop = anchor.top + (el.scrollHeight - anchor.height);
    anchorRef.current = null;
  }, [chat.messages, chat.loadingOlder]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    atBottomRef.current = bottom;
    setAtBottom((prev) => (prev === bottom ? prev : bottom));
    if (el.scrollTop < 60 && chat.hasMore && !chat.loadingOlder) {
      anchorRef.current = { height: el.scrollHeight, top: el.scrollTop };
      void chat.loadOlder();
    }
  };

  const onMediaLoad = () => {
    if (atBottomRef.current) scrollToBottom();
  };


  const onTextChange = (value: string) => {
    setText(value);
    if (value.trim()) chat.typing();
    const match = /@([\w.'-]*)$/.exec(value.slice(0, textRef.current?.selectionStart ?? value.length));
    setMentionQuery(match ? (match[1] ?? "") : null);
  };

  const applyMention = (name: string, userId?: string) => {
    setText((prev) => prev.replace(/@([\w.'-]*)$/, `@${name.replace(/\s+/g, "")} `));
    if (userId) setMentionIds((prev) => (prev.includes(userId) ? prev : [...prev, userId]));
    setMentionQuery(null);
    textRef.current?.focus();
  };

  const doSend = async (imagePath?: string, gif?: ChatAttachment | null) => {
    if (!me) return;
    if (editing && !imagePath && !gif) {
      setSending(true);
      const ok = await chat.edit(editing.id, text);
      setSending(false);
      if (ok) { setEditing(null); setText(""); if (textRef.current) textRef.current.style.height = ""; }
      return;
    }
    setSending(true);
    const ok = await chat.send({
      body: text,
      imagePath: imagePath ?? null,
      attachment: gif ?? attachment,
      replyToId: replyTo?.id ?? null,
      mentions: mentionIds,
    });
    setSending(false);
    if (ok) {
      setText("");
      setReplyTo(null);
      setAttachment(null);
      setMentionIds([]);
      setAtBottom(true);
      atBottomRef.current = true;
      requestAnimationFrame(() => scrollToBottom());
      if (textRef.current) textRef.current.style.height = "";
      textRef.current?.focus();

    }
  };

  const onPickImage = async (file: File) => {
    if (!me) return;
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("That photo is too big (10 MB max).");
      return;
    }
    setSending(true);
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
    const path = `${me.userId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage
      .from("chat-images")
      .upload(path, file, { contentType: file.type || "image/jpeg" });
    setSending(false);
    if (error) {
      toast.error("Photo upload failed.");
      return;
    }
    await doSend(path);
  };

  // Blocked people disappear from the room for you, not for anyone else.
  const visibleMessages = useMemo(
    () => chat.messages.filter((m) => !blocking.isBlocked(m.userId)),
    [chat.messages, blocking],
  );

  const byId = useMemo(
    () => new Map(visibleMessages.map((m) => [m.id, m])),
    [visibleMessages],
  );

  const canSend = Boolean(text.trim() || attachment);

  return (
    <div className="relative flex h-full min-h-0 flex-col" style={{ overscrollBehavior: "contain" }}>
      {header}
      {(pins.data?.length ?? 0) > 0 && (
        <div className="mt-2 space-y-1">
          {pins.data!.map((p) => (
            <div key={p.id} className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1.5 text-[12px]">
              <Pin className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="min-w-0 flex-1 truncate"><span className="font-semibold">{p.display_name}:</span> {p.body || "photo"}</span>
              {canDeleteAny && <button type="button" aria-label="Unpin" onClick={() => { void chat.pin(p.id, false).then(() => pins.refetch()); }} className="text-muted-foreground"><X className="h-3.5 w-3.5" /></button>}
            </div>
          ))}
        </div>
      )}
      <div className="mt-1 flex justify-end">
        <button type="button" onClick={() => setSearchOpen((o) => !o)} className="flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-muted-foreground" aria-label="Search messages">
          <SearchIcon className="h-3.5 w-3.5" />{searchOpen ? "Close search" : "Search"}
        </button>
      </div>
      {searchOpen && <ChatSearch search={chat.search} onClose={() => setSearchOpen(false)} />}

      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="relative -mx-4 mt-2 flex-1 overflow-y-auto overscroll-contain px-4"
      >
        {!chat.connected && (
          <p className="sticky top-0 z-10 mx-auto my-1 w-fit rounded-full bg-warning/15 px-3 py-1 text-center text-[11px] font-semibold text-warning">
            Reconnecting… new messages will show when you're back online.
          </p>
        )}
        {chat.loadingOlder && (
          <p className="py-2 text-center text-[11px] uppercase tracking-wide text-muted-foreground">
            Loading older messages…
          </p>
        )}
        {!chat.loading && visibleMessages.length === 0 && (
          <p className="mt-6 rounded-xl border border-border bg-surface-1 p-4 text-center text-sm text-muted-foreground">
            Nothing here yet. Say something.
          </p>
        )}

        <div className="space-y-1 pb-2">
          {visibleMessages.map((m, i) => {
            const prev = visibleMessages[i - 1];
            const mine = m.userId === me?.userId;
            const newDay =
              !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString();
            const grouped =
              !newDay &&
              prev?.userId === m.userId &&
              new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60_000;
            const reacted = chat.reactionsByMessage.get(m.id) ?? [];
            const mentionsMe = Boolean(me && m.mentions.includes(me.userId));
            const parent = m.replyToId ? byId.get(m.replyToId) : null;

            return (
              <div key={m.id}>
                {newDay && (
                  <p className="py-3 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    {formatDayLabel(m.createdAt)}
                  </p>
                )}
                <div className={`flex gap-2 ${mine ? "justify-end" : "justify-start"} ${grouped ? "mt-0.5" : "mt-2.5"}`}>
                  {!mine && (
                    <span className="mt-auto h-7 w-7 shrink-0">
                      {!grouped && (
                        <span className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-surface-2 text-[10px] font-bold text-muted-foreground">
                          {initials(m.displayName)}
                        </span>
                      )}
                    </span>
                  )}
                  <div className={`max-w-[78%] ${mine ? "items-end" : "items-start"} flex flex-col`}>
                    {!grouped && (
                      <span className="mb-0.5 flex max-w-full items-center gap-1 px-1 text-[11px] font-semibold uppercase text-muted-foreground">
                        <Link to="/people/$userId" params={{ userId: m.userId }} className="truncate hover:text-primary">{mine ? "You" : m.displayName}{m.teamName ? ` · ${m.teamName}` : ""}</Link>
                        {(badgeShowcases.data?.[m.userId] ?? []).slice(0, 3).map((badge) => (
                          <BadgeMark key={badge.slug} name={badge.name} tier={badge.tier} source={badge.source} icon={badge.icon} size="chip" />
                        ))}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setOpenActions((cur) => (cur === m.id ? null : m.id))}
                      className={`rounded-2xl px-3 py-2 text-left ${
                        mine
                          ? "bg-primary text-primary-foreground"
                          : "border border-border bg-surface-1 text-foreground"
                      } ${mentionsMe ? "ring-2 ring-primary/60" : ""} ${
                        m.status === "failed" ? "opacity-60" : ""
                      }`}
                    >
                      {parent && (
                        <span className="mb-1.5 block truncate rounded-lg border-l-2 border-primary/60 bg-black/10 px-2 py-1 text-[11px] opacity-80">
                          {parent.displayName}: {parent.body || "photo"}
                        </span>
                      )}
                      {m.imagePath && imageUrls[m.imagePath] && (
                        <img
                          src={imageUrls[m.imagePath]}
                          alt="Shared by a league member"
                          loading="lazy"
                          onLoad={onMediaLoad}
                          onClick={(e) => {
                            e.stopPropagation();
                            setViewer(imageUrls[m.imagePath!] ?? null);
                          }}
                          className="mb-1 max-h-72 w-full rounded-xl bg-surface-2 object-cover"
                        />
                      )}
                      {m.attachment?.type === "gif" && (
                        <img
                          src={m.attachment.url}
                          alt="GIF"
                          loading="lazy"
                          onLoad={onMediaLoad}
                          className="mb-1 max-h-64 rounded-xl bg-surface-2"
                        />
                      )}

                      {m.attachment?.type === "player" && <PlayerCard card={m.attachment} />}
                      {m.body && <Body text={m.body} highlight={mentionsMe} />}
                      <span className="mt-0.5 block text-[10px] opacity-60">
                        {formatTime(m.createdAt)}
                        {m.editedAt ? " · edited" : ""}
                        {m.status === "pending" ? " · sending" : ""}
                        {m.status === "failed" ? " · failed" : ""}
                      </span>
                    </button>
                    {m.attachment?.type === "poll" && !m.id.startsWith("tmp-") && (
                      <PollCard poll={m.attachment} votes={polls.votes[m.id] ?? []} myId={me?.userId ?? null} onVote={(i) => void polls.vote(m.id, i)} />
                    )}

                    {reacted.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {reacted.map((r) => (
                          <button
                            key={r.emoji}
                            type="button"
                            title={r.names.join(", ")}
                            onClick={() => void chat.toggleReaction(m.id, r.emoji)}
                            className={`flex h-6 items-center gap-1 rounded-full border px-2 text-[11px] ${
                              r.mine ? "border-primary/60 bg-primary/15" : "border-border bg-surface-2"
                            }`}
                          >
                            <span>{r.emoji}</span>
                            <span className="font-semibold">{r.count}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {m.status === "failed" && (
                      <button
                        type="button"
                        onClick={() => void chat.retry(m.id)}
                        className="mt-1 text-[11px] font-semibold uppercase text-primary"
                      >
                        Tap to retry
                      </button>
                    )}

                    {openActions === m.id && !mine && (
                      <div className="mt-1 flex items-center gap-2 rounded-full border border-border bg-surface-2 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                        <button
                          type="button"
                          onClick={() => {
                            setReportTarget({
                              messageId: m.id,
                              userId: m.userId,
                              displayName: m.displayName,
                              body: m.body,
                              leagueId,
                              kind: room?.kind === "dm" ? "dm" : "chat",
                            });
                            setOpenActions(null);
                          }}
                          className="flex items-center gap-1"
                        >
                          <Flag className="h-3.5 w-3.5" /> Report
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            blocking.block.mutate(m.userId, {
                              onSuccess: () => toast.success(`${m.displayName} blocked.`),
                              onError: () => toast.error("Couldn't block that person."),
                            });
                            setOpenActions(null);
                          }}
                          className="flex items-center gap-1"
                        >
                          <Ban className="h-3.5 w-3.5" /> Block
                        </button>
                      </div>
                    )}

                    {openActions === m.id && (
                      <div className="mt-1 flex items-center gap-1 rounded-full border border-border bg-surface-2 px-1.5 py-1">
                        {QUICK_REACTIONS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => {
                              void chat.toggleReaction(m.id, emoji);
                              setOpenActions(null);
                            }}
                            className="flex h-8 w-8 items-center justify-center text-base"
                          >
                            {emoji}
                          </button>
                        ))}
                        <button
                          type="button"
                          aria-label="Reply"
                          onClick={() => {
                            setReplyTo(m);
                            setOpenActions(null);
                            textRef.current?.focus();
                          }}
                          className="flex h-8 w-8 items-center justify-center text-muted-foreground"
                        >
                          <CornerUpLeft className="h-4 w-4" />
                        </button>
                        {mine && !m.id.startsWith("tmp-") && !m.imagePath && !m.attachment && Date.now() - Date.parse(m.createdAt) < 15 * 60_000 && (
                          <button type="button" aria-label="Edit message" onClick={() => { setEditing(m); setText(m.body); setReplyTo(null); setOpenActions(null); textRef.current?.focus(); }} className="flex h-8 w-8 items-center justify-center text-muted-foreground">
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                        {room?.kind === "league" && canDeleteAny && !m.id.startsWith("tmp-") && (
                          <button type="button" aria-label={m.pinnedAt ? "Unpin" : "Pin"} onClick={() => { void chat.pin(m.id, !m.pinnedAt).then(() => pins.refetch()); setOpenActions(null); }} className={`flex h-8 w-8 items-center justify-center ${m.pinnedAt ? "text-primary" : "text-muted-foreground"}`}>
                            <Pin className="h-4 w-4" />
                          </button>
                        )}
                        {(mine || canDeleteAny) && (
                          <button
                            type="button"
                            aria-label="Delete message"
                            onClick={() => {
                              void chat.remove(m.id);
                              setOpenActions(null);
                            }}
                            className="flex h-8 w-8 items-center justify-center text-muted-foreground"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>
      </div>

      {!atBottom && (
        <button
          type="button"
          onClick={() => {
            setAtBottom(true);
            atBottomRef.current = true;
            scrollToBottom(true);
          }}
          className="pointer-events-auto absolute bottom-24 left-1/2 z-10 flex h-9 -translate-x-1/2 items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 text-[11px] font-semibold uppercase text-foreground shadow-lg"
        >
          <ArrowDown className="h-3.5 w-3.5" /> Newest
        </button>
      )}


      {mentionQuery !== null && (mentionMembers.length > 0 || mentionPlayers.length > 0) && (
        <div className="mb-2 max-h-56 overflow-y-auto rounded-2xl border border-border bg-surface-1 p-1">
          {mentionMembers.map((member) => (
            <button
              key={member.userId}
              type="button"
              onClick={() => applyMention(member.name, member.userId)}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">
                {initials(member.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{member.name}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{member.teamName}</span>
              </span>
            </button>
          ))}
          {mentionPlayers.map((player) => (
            <button
              key={player.id}
              type="button"
              onClick={() => {
                setAttachment({
                  type: "player",
                  playerId: player.id,
                  name: player.name,
                  position: player.position,
                  team: player.nflTeam,
                  rank: player.rank ?? null,
                });
                setText((prev) => prev.replace(/@([\w.'-]*)$/, ""));
                setMentionQuery(null);
                textRef.current?.focus();
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface-2 text-[10px] font-bold uppercase text-muted-foreground">
                {player.position}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{player.name}</span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {player.nflTeam}
                  {player.rank ? ` · PPR #${player.rank}` : ""}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="z-10 shrink-0 rounded-2xl border border-border bg-surface-1 p-2 shadow-lg">
        {chat.typingNames.length > 0 && (
          <p className="mb-1 px-1 text-[11px] italic text-muted-foreground">{chat.typingNames.slice(0, 2).join(" and ")}{chat.typingNames.length > 2 ? " and others" : ""} {chat.typingNames.length === 1 ? "is" : "are"} typing…</p>
        )}
        {editing && (
          <div className="mb-1.5 flex items-center gap-2 rounded-lg bg-surface-2 px-2.5 py-1.5 text-[12px]">
            <Pencil className="h-3.5 w-3.5 text-primary" />
            <span className="min-w-0 flex-1 truncate">Editing your message</span>
            <button type="button" aria-label="Cancel edit" onClick={() => { setEditing(null); setText(""); }}><X className="h-4 w-4 text-muted-foreground" /></button>
          </div>
        )}
        {pollOpen && room?.kind === "league" && (
          <PollBuilder onCancel={() => setPollOpen(false)} onCreate={async (question, options) => {
            const ok = await chat.send({ body: question, attachment: { type: "poll", question, options } });
            if (ok) setPollOpen(false);
          }} />
        )}
        {replyTo && (
          <div className="mb-2 flex items-center gap-2 rounded-xl border-l-2 border-primary bg-surface-2 px-2.5 py-1.5">
            <span className="min-w-0 flex-1 truncate text-[12px] text-muted-foreground">
              Replying to {replyTo.displayName}: {replyTo.body || "photo"}
            </span>
            <button type="button" aria-label="Cancel reply" onClick={() => setReplyTo(null)}>
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        )}
        {attachment && (
          <div className="mb-2 flex items-center gap-2 rounded-xl bg-surface-2 p-2">
            {attachment.type === "gif" ? (
              <img src={attachment.preview ?? attachment.url} alt="" className="h-14 rounded-lg" />
            ) : (
              <span className="text-sm font-medium">{attachment.type === "player" ? attachment.name : attachment.type === "poll" ? attachment.question : ""}</span>
            )}
            <button
              type="button"
              aria-label="Remove attachment"
              className="ml-auto"
              onClick={() => setAttachment(null)}
            >
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        )}
        <div className="flex items-end gap-1.5">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void onPickImage(file);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            aria-label="Add a photo"
            onClick={() => fileRef.current?.click()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2 text-muted-foreground"
          >
            <ImagePlus className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Add a GIF"
            onClick={() => setGifOpen(true)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2 text-muted-foreground"
          >
            <Sticker className="h-4 w-4" />
          </button>
          {room?.kind === "league" && (
            <button
              type="button"
              aria-label="Start a poll"
              onClick={() => setPollOpen((o) => !o)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2 text-muted-foreground"
            >
              <BarChart3 className="h-4 w-4" />
            </button>
          )}
          {leagueId && <TauntButton leagueId={leagueId} context="chat" />}
          <textarea
            ref={textRef}
            value={text}
            rows={1}
            onChange={(e) => {
              onTextChange(e.target.value);
              const el = e.currentTarget;
              el.style.height = "auto";
              el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
            }}
            onFocus={() => {
              setAtBottom(true);
              atBottomRef.current = true;
              window.setTimeout(() => scrollToBottom(), 300);
            }}
            placeholder="Message…"
            className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-border bg-surface-2 px-3 py-2.5 text-[15px] leading-snug outline-none"
          />

          <Button
            size="icon"
            className="h-11 w-11 shrink-0"
            disabled={sending || !canSend}
            onClick={() => void doSend()}
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <GifPicker
        open={gifOpen}
        onOpenChange={setGifOpen}
        onPick={(gif) =>
          setAttachment({ type: "gif", url: gif.url, preview: gif.preview, width: gif.width, height: gif.height })
        }
      />

      {viewer && (
        <button
          type="button"
          aria-label="Close photo"
          onClick={() => setViewer(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
        >
          <img src={viewer} alt="" className="max-h-full max-w-full rounded-xl" />
        </button>
      )}
      <ReportDialog
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onBlock={(userId) => blocking.block.mutate(userId)}
      />


    </div>
  );
}

function PollCard({ poll, votes, myId, onVote }: { poll: Extract<ChatAttachment, { type: "poll" }>; votes: { option: number; userId: string }[]; myId: string | null; onVote: (i: number) => void }) {
  const total = votes.length;
  const mine = votes.find((v) => v.userId === myId)?.option ?? null;
  return (
    <div className="mt-1 w-64 max-w-full space-y-1.5 rounded-2xl border border-border bg-surface-1 p-2.5">
      <p className="text-[11px] font-bold uppercase tracking-widest text-primary">Poll · {total} vote{total === 1 ? "" : "s"}</p>
      {poll.options.map((opt, i) => {
        const n = votes.filter((v) => v.option === i).length;
        const pct = total ? Math.round((n / total) * 100) : 0;
        return (
          <button key={i} type="button" onClick={() => onVote(i)} className={`relative w-full overflow-hidden rounded-lg border px-2.5 py-1.5 text-left text-[13px] ${mine === i ? "border-primary" : "border-border"}`}>
            <span aria-hidden className="absolute inset-y-0 left-0 bg-primary/15" style={{ width: `${pct}%` }} />
            <span className="relative flex items-center gap-2"><span className="min-w-0 flex-1 truncate font-medium">{opt}</span><span className="num text-[11px] text-muted-foreground">{pct}%</span></span>
          </button>
        );
      })}
    </div>
  );
}

function PollBuilder({ onCancel, onCreate }: { onCancel: () => void; onCreate: (q: string, options: string[]) => Promise<void> }) {
  const [q, setQ] = useState("");
  const [opts, setOpts] = useState(["", ""]);
  const ready = q.trim().length > 1 && opts.filter((o) => o.trim()).length >= 2;
  return (
    <div className="mb-1.5 space-y-1.5 rounded-xl border border-border bg-surface-2 p-2.5">
      <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 140))} placeholder="Ask the league…" className="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-[14px]" />
      {opts.map((o, i) => (
        <input key={i} value={o} onChange={(e) => setOpts((cur) => cur.map((x, j) => (j === i ? e.target.value.slice(0, 60) : x)))} placeholder={`Option ${i + 1}`} className="h-8 w-full rounded-lg border border-border bg-background px-2.5 text-[13px]" />
      ))}
      <div className="flex items-center gap-2">
        {opts.length < 4 && <button type="button" onClick={() => setOpts((cur) => [...cur, ""])} className="text-[12px] font-semibold text-primary">+ Option</button>}
        <span className="flex-1" />
        <button type="button" onClick={onCancel} className="text-[12px] text-muted-foreground">Cancel</button>
        <Button size="sm" disabled={!ready} onClick={() => void onCreate(q.trim(), opts.map((o) => o.trim()).filter(Boolean))}>Post poll</Button>
      </div>
    </div>
  );
}

function ChatSearch({ search, onClose }: { search: (q: string) => Promise<ChatMessage[]>; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<ChatMessage[] | null>(null);
  useEffect(() => {
    if (q.trim().length < 2) { setRows(null); return; }
    const t = setTimeout(() => { void search(q).then(setRows); }, 300);
    return () => clearTimeout(t);
  }, [q, search]);
  return (
    <div className="mt-1 rounded-xl border border-border bg-surface p-2">
      <div className="flex items-center gap-2">
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search this chat" className="h-9 flex-1 rounded-lg border border-border bg-surface-2 px-2.5 text-[14px]" />
        <button type="button" onClick={onClose} aria-label="Close search"><X className="h-4 w-4 text-muted-foreground" /></button>
      </div>
      {rows && (
        <div className="mt-2 max-h-60 divide-y divide-border overflow-y-auto">
          {rows.length === 0 && <p className="py-3 text-center text-[12px] text-muted-foreground">No messages match.</p>}
          {rows.map((m) => (
            <div key={m.id} className="py-1.5">
              <p className="text-[11px] text-muted-foreground">{m.displayName} · {formatDayLabel(m.createdAt)} {formatTime(m.createdAt)}</p>
              <p className="text-[13px]">{m.body}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
