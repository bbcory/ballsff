import { askConfirm } from "@/components/confirm-host";
import { TauntButton } from "@/components/taunt-button";
import { under100 } from "@/lib/percents";
import { useKept } from "@/lib/typed";
import { speedOn } from "@/lib/speed-switches";
import { timeSave } from "@/lib/speed-marks";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowDown,
  ArrowUp,
  AtSign,
  Ban,
  BarChart3,
  BellOff,
  BellRing,
  ChevronLeft,
  CornerUpLeft,
  Flag,
  ImagePlus,
  Megaphone,
  MoreHorizontal,
  Pencil,
  Pin,
  Plus,
  Search as SearchIcon,
  Sticker,
  Trash2,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import {
  formatDayLabel,
  formatTime,
  roomKey,
  useChatImages,
  useChatRoom,
  usePollVotes,
  QUICK_REACTIONS,
  type ChatAttachment,
  type ChatIdentity,
  type ChatMessage,
  type ChatRoom,
} from "@/lib/chat";
import { activeLabel, layoutMessages, seenLine } from "@/lib/chat-layout";
import { useChatMute, type MuteLength } from "@/lib/chat-mute";
import { getThreadStatus } from "@/lib/chat-status.functions";
import { markRoomSeen } from "@/lib/chat-unread";
import { loadPeople } from "@/lib/friends";
import { playerPoolQuery } from "@/lib/engine-queries";
import { GifPicker } from "@/components/chat/gif-picker";
import { ReportDialog, type ReportTarget } from "@/components/chat/report-dialog";
import { useBlockedUsers } from "@/lib/moderation";
import { Button } from "@/components/ui/button";
import { BadgeMark } from "@/components/badges/badge-bits";
import { UserAvatar } from "@/components/league/identity";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getBadgeShowcases } from "@/lib/badges.functions";
import { sharePreview } from "@/lib/chat-share";
import { ShareCard } from "@/components/chat/share-card";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export type ChatMember = { userId: string; name: string; teamName: string };

/** league = league room, dm = 1-on-1, group = group chat. Decides avatars, names and badges. */
export type ChatVariant = "league" | "dm" | "group";

/** Messages the app posts into a league room (draft lottery, expansion draft) carry team_name "League". */
function isAppPost(m: ChatMessage) {
  return m.teamName === "League";
}

/** Short text for replies and the composer chip: the note, a share's title, or "photo". */
function snippet(m: ChatMessage): string {
  if (m.attachment?.type === "share") return m.body ? `${m.body} · ${m.attachment.title}` : sharePreview(m.attachment);
  if (m.attachment?.type === "gif") return m.body || "GIF";
  if (m.attachment?.type === "poll") return `Poll: ${m.attachment.question}`;
  return m.body || "photo";
}

/** Long-press (or right-click) opens the reaction / reply menu on shared cards, whose tap opens the item. */
function useLongPress(onLong: () => void) {
  const timer = useRef<number | null>(null);
  const clear = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  return {
    onTouchStart: () => {
      clear();
      timer.current = window.setTimeout(() => {
        timer.current = null;
        onLong();
      }, 420);
    },
    onTouchEnd: clear,
    onTouchMove: clear,
    onTouchCancel: clear,
    onContextMenu: (e: { preventDefault: () => void }) => {
      e.preventDefault();
      onLong();
    },
  };
}

function SharedItem({ m, onLong }: { m: ChatMessage; onLong: () => void }) {
  const press = useLongPress(onLong);
  if (m.attachment?.type !== "share") return null;
  return (
    <div {...press} className="select-none [-webkit-touch-callout:none]">
      <ShareCard share={m.attachment} />
    </div>
  );
}

function Body({ text, highlight }: { text: string; highlight: boolean }) {
  const parts = text.split(/(@[\w.'-]+)/g);
  return (
    <p className="whitespace-pre-wrap break-words text-[15.5px] leading-[1.35]">
      {parts.map((part, i) =>
        part.startsWith("@") ? (
          <span key={i} className={highlight ? "font-semibold underline decoration-2 underline-offset-2" : "font-semibold"}>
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
    <div className="mb-1 flex items-center gap-3 rounded-2xl bg-background/60 px-3 py-2 text-foreground">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-[11px] font-bold uppercase text-primary">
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
  variant,
  title,
  subtitle,
  avatar,
  profileUserId,
}: {
  room: ChatRoom | null;
  me: ChatIdentity | null;
  members: ChatMember[];
  leagueId: string | null;
  canDeleteAny: boolean;
  variant: ChatVariant;
  title: string;
  /** Shown under the name when there's no online / last-active line. */
  subtitle: string;
  avatar: ReactNode;
  /** 1-on-1 chats: the other person (header opens their profile; menu can block / report). */
  profileUserId?: string | null;
}) {
  const navigate = useNavigate();
  const chat = useChatRoom(room, me);
  const blocking = useBlockedUsers(Boolean(me));
  const key = roomKey(room);
  const mute = useChatMute(me?.userId ?? null, key || null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const imageUrls = useChatImages(chat.messages.map((m) => m.imagePath));
  // (The unsent message is kept per person and chat; an old message being edited has a box of its own, so it never takes the draft's place.)
  const [draft, setDraft] = useKept(me?.userId, key ? `chat:${key}` : null, "");
  const [editText, setEditText] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [mentionIds, setMentionIds] = useKept<string[]>(me?.userId, key ? `chat-mentions:${key}` : null, []);
  const [openActions, setOpenActions] = useState<string | null>(null);
  const [gifOpen, setGifOpen] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [viewer, setViewer] = useState<string | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const text = editing ? editText : draft;
  const setText = editing ? setEditText : setDraft;
  const [pollOpen, setPollOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [pinIndex, setPinIndex] = useState(0);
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

  // DMs and groups: read receipts, plus "Online" / "Active 5m ago" for 1-on-1 chats.
  const fetchStatus = useServerFn(getThreadStatus);
  const status = useQuery({
    queryKey: ["chat-status", room?.kind === "dm" ? room.threadId : null],
    enabled: room?.kind === "dm" && Boolean(me),
    refetchInterval: 15_000,
    staleTime: 10_000,
    retry: false,
    queryFn: () => fetchStatus({ data: { threadId: room?.kind === "dm" ? room.threadId : "" } }),
  });

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const textRef = useRef<HTMLTextAreaElement | null>(null);
  const anchorRef = useRef<{ height: number; top: number } | null>(null);

  const playerSearch = useQuery({
    ...playerPoolQuery(leagueId, "ALL", mentionQuery ?? ""),
    enabled: Boolean(leagueId) && (mentionQuery?.length ?? 0) >= 2,
  });

  const senderIds = useMemo(() => [...new Set(chat.messages.map((message) => message.userId))].sort(), [chat.messages]);
  const showPeople = variant !== "dm";
  // One badge next to the name in league and group chats; none in 1-on-1 chats.
  const badgeShowcases = useQuery({
    queryKey: ["badges", "chat", senderIds],
    queryFn: () => getBadgeShowcases({ data: { userIds: senderIds } }),
    enabled: showPeople && senderIds.length > 0,
    staleTime: 60_000,
  });
  const people = useQuery({
    queryKey: ["chat-people", senderIds],
    queryFn: () => loadPeople(senderIds),
    enabled: showPeople && senderIds.length > 0,
    staleTime: 5 * 60_000,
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
    const update = () => setKeyboardOpen(window.innerHeight - viewport.height > 120);
    update();
    viewport.addEventListener("resize", update);
    return () => viewport.removeEventListener("resize", update);
  }, []);

  const scrollToBottom = (smooth = false) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  };

  // Open on the newest message; afterwards follow new messages only when the
  // reader is already parked at the bottom.
  useLayoutEffect(() => {
    const count = chat.messages.length;
    const grew = count > countRef.current;
    countRef.current = count;
    if (anchorRef.current) return;
    if (!didInitialScroll.current && count > 0) {
      didInitialScroll.current = true;
      scrollToBottom();
      // Photos and fonts can settle a beat later; land on the bottom again.
      requestAnimationFrame(() => scrollToBottom());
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

  // Keep the read marker current while the chat is open, so "Seen" and unread dots stay right.
  const lastSeenMark = useRef(0);
  useEffect(() => {
    if (!me || !key || chat.messages.length === 0) return;
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
    const now = Date.now();
    if (now - lastSeenMark.current < 4_000) return;
    lastSeenMark.current = now;
    void markRoomSeen(me.userId, key);
  }, [me, key, chat.messages.length]);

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

  // (Words that were waiting, or a draft coming back after an edit, make the box as tall as they need.)
  useEffect(() => { if (textRef.current?.value) resizeBox(); }, [key, editing]); // eslint-disable-line react-hooks/exhaustive-deps

  const onTextChange = (value: string) => {
    setText(value);
    if (value.trim()) chat.typing();
    const match = /@([\w.'-]*)$/.exec(value.slice(0, textRef.current?.selectionStart ?? value.length));
    setMentionQuery(match ? (match[1] ?? "") : null);
  };

  const resizeBox = () => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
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
      if (ok) { setEditing(null); if (textRef.current) textRef.current.style.height = ""; }
      return;
    }
    if (speedOn("quickSaves")) {
      // Quick saves: the message is already in the list as "sending", so the box clears at once
      // and is ready for the next one. If it fails, the words come back (unless something new was typed).
      const sentText = text;
      const sentReply = replyTo;
      const sentAttachment = gif ?? attachment;
      const sentMentions = mentionIds;
      setText("");
      setReplyTo(null);
      setAttachment(null);
      setMentionIds([]);
      setAtBottom(true);
      atBottomRef.current = true;
      requestAnimationFrame(() => scrollToBottom());
      if (textRef.current) textRef.current.style.height = "";
      textRef.current?.focus();
      const sent = await timeSave("Chat send", chat.send({ body: sentText, imagePath: imagePath ?? null, attachment: sentAttachment, replyToId: sentReply?.id ?? null, mentions: sentMentions }));
      if (!sent) {
        setText((cur) => (cur ? cur : sentText));
        setReplyTo((cur) => cur ?? sentReply);
        setMentionIds((cur) => (cur.length ? cur : sentMentions));
        toast.error("That message didn't send. It's back in the box.");
      }
      return;
    }
    setSending(true);
    const ok = await timeSave("Chat send", chat.send({
      body: text,
      imagePath: imagePath ?? null,
      attachment: gif ?? attachment,
      replyToId: replyTo?.id ?? null,
      mentions: mentionIds,
    }));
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
  const layout = useMemo(() => layoutMessages(visibleMessages), [visibleMessages]);
  const byId = useMemo(() => new Map(visibleMessages.map((m) => [m.id, m])), [visibleMessages]);
  const seen = useMemo(
    () => (status.data ? seenLine(visibleMessages, me?.userId ?? null, status.data.seenAt, variant === "group" ? "group" : "dm") : null),
    [status.data, visibleMessages, me?.userId, variant],
  );

  const canSend = Boolean(text.trim() || attachment);
  const active = variant === "dm" ? activeLabel(status.data?.lastActive) : null;
  const pinList = pins.data ?? [];
  const pin = pinList.length ? pinList[pinIndex % pinList.length] : null;

  const doMute = async (length: MuteLength) => {
    const ok = await mute.mute(length);
    if (ok) toast.success(length === "forever" ? "Muted until you turn it back on." : length === "week" ? "Muted for a week." : "Muted for 8 hours.");
    else toast.error("Couldn't mute this chat.");
  };

  const openPicker = (kind: "photo" | "gif" | "poll" | "player") => {
    setTrayOpen(false);
    if (kind === "photo") fileRef.current?.click();
    if (kind === "gif") setGifOpen(true);
    if (kind === "poll") setPollOpen(true);
    if (kind === "player") {
      setText((prev) => `${prev}${prev && !prev.endsWith(" ") ? " " : ""}@`);
      setMentionQuery("");
      textRef.current?.focus();
    }
  };

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-background" style={{ overscrollBehavior: "contain" }}>
      {/* Header: back, who you're talking to, and the menu. */}
      <header className="z-20 flex shrink-0 items-center gap-1.5 border-b border-border bg-background/95 px-1.5 pb-2 pt-[calc(var(--safe-top)+0.5rem)] backdrop-blur">
        <Link
          to="/chat"
          aria-label="Back to chats"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-foreground active:bg-surface-2"
        >
          <ChevronLeft className="h-6 w-6" />
        </Link>
        <button
          type="button"
          disabled={!profileUserId}
          onClick={() => profileUserId && void navigate({ to: "/people/$userId", params: { userId: profileUserId } })}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl py-0.5 pr-2 text-left disabled:cursor-default"
        >
          <span className="relative shrink-0">
            {avatar}
            {active === "Online" && (
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-background bg-success" aria-hidden />
            )}
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1.5">
              <span className="truncate text-[16px] font-semibold leading-tight">{title}</span>
              {mute.muted && <BellOff className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="Muted" />}
            </span>
            <span className={`block truncate text-[12px] leading-tight ${active === "Online" ? "text-success" : "text-muted-foreground"}`}>
              {chat.typingNames.length > 0 && variant === "dm" ? "typing…" : (active ?? subtitle)}
            </span>
          </span>
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Chat options" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground active:bg-surface-2">
              <MoreHorizontal className="h-5 w-5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuItem onSelect={() => setSearchOpen(true)}>
              <SearchIcon className="h-4 w-4" /> Search this chat
            </DropdownMenuItem>
            {profileUserId && (
              <DropdownMenuItem onSelect={() => void navigate({ to: "/people/$userId", params: { userId: profileUserId } })}>
                <User className="h-4 w-4" /> View profile
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            {mute.muted ? (
              <DropdownMenuItem onSelect={() => void mute.unmute().then((ok) => (ok ? toast.success("Alerts back on.") : toast.error("Couldn't unmute.")))}>
                <BellRing className="h-4 w-4" />
                <span className="min-w-0">
                  Unmute
                  <span className="block text-[11px] text-muted-foreground">
                    {mute.until ? `Muted until ${formatDayLabel(mute.until)} ${formatTime(mute.until)}` : "Muted until you turn it back on"}
                  </span>
                </span>
              </DropdownMenuItem>
            ) : (
              <>
                <DropdownMenuLabel className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Mute alerts</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => void doMute("8h")}><BellOff className="h-4 w-4" /> For 8 hours</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void doMute("week")}><BellOff className="h-4 w-4" /> For a week</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void doMute("forever")}><BellOff className="h-4 w-4" /> Until I turn it back on</DropdownMenuItem>
              </>
            )}
            {profileUserId && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => {
                    const last = [...visibleMessages].reverse().find((m) => m.userId === profileUserId);
                    if (!last) { toast.error("There's no message from them to report yet."); return; }
                    setReportTarget({ messageId: last.id, userId: last.userId, displayName: last.displayName, body: last.body, leagueId, kind: "dm" });
                  }}
                >
                  <Flag className="h-4 w-4" /> Report
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onSelect={() =>
                    blocking.block.mutate(profileUserId, {
                      onSuccess: () => { toast.success(`${title} blocked.`); void navigate({ to: "/chat" }); },
                      onError: () => toast.error("Couldn't block that person."),
                    })
                  }
                >
                  <Ban className="h-4 w-4" /> Block {title}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {pin && (
        <div className="z-10 flex shrink-0 items-center gap-2 border-b border-border bg-surface-1 px-3 py-2 text-[13px]">
          <Pin className="h-3.5 w-3.5 shrink-0 text-primary" />
          <button
            type="button"
            className="min-w-0 flex-1 truncate text-left"
            onClick={() => setPinIndex((i) => i + 1)}
            aria-label={pinList.length > 1 ? "Next pinned message" : "Pinned message"}
          >
            <span className="font-semibold">{pin.display_name}:</span> {pin.body || "photo"}
          </button>
          {pinList.length > 1 && <span className="num shrink-0 text-[11px] text-muted-foreground">{(pinIndex % pinList.length) + 1}/{pinList.length}</span>}
          {canDeleteAny && (
            <button type="button" aria-label="Unpin" onClick={() => { void chat.pin(pin.id, false).then(() => pins.refetch()); }} className="shrink-0 text-muted-foreground">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {searchOpen && <ChatSearch search={chat.search} onClose={() => setSearchOpen(false)} />}

      <div className="relative min-h-0 flex-1">
        <div ref={scrollRef} onScroll={onScroll} className="h-full overflow-y-auto overscroll-contain px-3" onClick={() => trayOpen && setTrayOpen(false)}>
          {!chat.connected && (
            <p className="sticky top-2 z-10 mx-auto mt-2 w-fit rounded-full bg-warning/15 px-3 py-1 text-center text-[11px] font-semibold text-warning">
              Reconnecting…
            </p>
          )}
          {chat.loadingOlder && (
            <p className="py-3 text-center text-[11px] text-muted-foreground">Loading older messages…</p>
          )}
          {!chat.loading && visibleMessages.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center gap-3 pb-10 text-center">
              {avatar}
              <p className="text-[15px] font-semibold">{title}</p>
              <p className="text-sm text-muted-foreground">No messages yet. Say something.</p>
            </div>
          )}

          <div className="pb-3 pt-2">
            {visibleMessages.map((m, i) => {
              const l = layout[i]!;
              const mine = m.userId === me?.userId;
              const reacted = chat.reactionsByMessage.get(m.id) ?? [];
              const mentionsMe = Boolean(me && m.mentions.includes(me.userId));
              const parent = m.replyToId ? byId.get(m.replyToId) : null;
              const selected = openActions === m.id;
              const media = Boolean(m.imagePath || m.attachment?.type === "gif");
              const person = people.data?.get(m.userId);
              const badge = showPeople && !mine ? (badgeShowcases.data?.[m.userId] ?? [])[0] : undefined;

              const timeLabel = l.showTime && (
                <p className="pb-1 pt-4 text-center text-[11px] font-medium text-muted-foreground">
                  {l.newDay ? <span className="font-semibold text-foreground/80">{formatDayLabel(m.createdAt)}</span> : null}
                  {l.newDay ? " " : ""}
                  {formatTime(m.createdAt)}
                </p>
              );

              if (isAppPost(m)) {
                return (
                  <div key={m.id}>
                    {timeLabel}
                    <div className="mx-auto my-2 flex max-w-[88%] items-start gap-2.5 rounded-2xl border border-primary/25 bg-primary/10 px-3.5 py-2.5">
                      <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-primary">{m.displayName}</p>
                        <p className="text-[14px] leading-snug">{m.body}</p>
                      </div>
                    </div>
                  </div>
                );
              }

              // Corners: runs stack with tight inner corners; the last bubble of a run gets the tail corner.
              const corners = mine
                ? `${l.startsRun ? "" : "rounded-tr-[6px]"} ${l.endsRun ? "rounded-br-[4px]" : "rounded-br-[6px]"}`
                : `${l.startsRun ? "" : "rounded-tl-[6px]"} ${l.endsRun ? "rounded-bl-[4px]" : "rounded-bl-[6px]"}`;

              return (
                <div key={m.id}>
                  {timeLabel}
                  <div className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"} ${l.startsRun ? "mt-2" : "mt-[3px]"}`}>
                    {!mine && showPeople && (
                      <span className="w-7 shrink-0">
                        {l.endsRun && (
                          <Link to="/people/$userId" params={{ userId: m.userId }} aria-label={m.displayName}>
                            <UserAvatar name={m.displayName} path={person?.avatarPath ?? null} size={28} />
                          </Link>
                        )}
                      </span>
                    )}
                    <div className={`flex max-w-[76%] flex-col ${mine ? "items-end" : "items-start"}`}>
                      {!mine && showPeople && l.startsRun && (
                        <span className="mb-1 flex max-w-full items-center gap-1.5 pl-3 text-[12px] text-muted-foreground">
                          <span className="truncate font-semibold text-foreground/85">{m.displayName}</span>
                          {m.teamName && <span className="truncate">{m.teamName}</span>}
                          {badge && <BadgeMark name={badge.name} tier={badge.tier} source={badge.source} icon={badge.icon} size="chip" />}
                        </span>
                      )}
                      {parent && (
                        <span className={`mb-[-6px] max-w-full truncate rounded-2xl border border-border bg-surface-1 px-3 pb-2.5 pt-1.5 text-[12px] text-muted-foreground ${mine ? "mr-1" : "ml-1"}`}>
                          <CornerUpLeft className="mr-1 inline h-3 w-3" />
                          {parent.userId === me?.userId ? "You" : parent.displayName}: {snippet(parent)}
                        </span>
                      )}
                      {m.attachment?.type === "share" && (
                        <div className={`flex flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
                          {m.body && (
                            <button
                              type="button"
                              onClick={() => setOpenActions((cur) => (cur === m.id ? null : m.id))}
                              className={`chat-bubble rounded-[20px] px-3.5 py-2 text-left ${mine ? "rounded-br-[6px] bg-primary text-primary-foreground" : "rounded-bl-[6px] bg-surface-2 text-foreground"}`}
                            >
                              <Body text={m.body} highlight={mentionsMe} />
                            </button>
                          )}
                          <SharedItem m={m} onLong={() => setOpenActions(m.id)} />
                        </div>
                      )}
                      {m.attachment?.type !== "share" && (
                      <button
                        type="button"
                        onClick={() => setOpenActions((cur) => (cur === m.id ? null : m.id))}
                        className={`chat-bubble relative rounded-[20px] text-left transition-transform active:scale-[0.98] ${corners} ${
                          media && !m.body ? "overflow-hidden p-0" : "px-3.5 py-2"
                        } ${mine ? "bg-primary text-primary-foreground" : "bg-surface-2 text-foreground"} ${
                          mentionsMe && !mine ? "ring-1 ring-primary/70" : ""
                        } ${selected ? "brightness-110" : ""} ${m.status === "failed" ? "opacity-60" : ""}`}
                      >
                        {m.imagePath && imageUrls[m.imagePath] && (
                          <img decoding="async"
                            src={imageUrls[m.imagePath]}
                            alt="Shared photo"
                            loading="lazy"
                            onLoad={onMediaLoad}
                            onClick={(e) => {
                              e.stopPropagation();
                              setViewer(imageUrls[m.imagePath!] ?? null);
                            }}
                            className={`max-h-72 w-full object-cover ${m.body ? "mb-1.5 rounded-2xl" : ""}`}
                          />
                        )}
                        {m.attachment?.type === "gif" && (
                          <img decoding="async"
                            src={m.attachment.url}
                            alt="GIF"
                            loading="lazy"
                            onLoad={onMediaLoad}
                            className={`max-h-64 ${m.body ? "mb-1.5 rounded-2xl" : ""}`}
                          />
                        )}
                        {m.attachment?.type === "player" && <PlayerCard card={m.attachment} />}
                        {m.body && m.attachment?.type !== "poll" && <Body text={m.body} highlight={mentionsMe} />}
                        {m.attachment?.type === "poll" && <p className="text-[15px] font-semibold">📊 {m.attachment.question}</p>}
                      </button>
                      )}

                      {m.attachment?.type === "poll" && !m.id.startsWith("tmp-") && (
                        <PollCard poll={m.attachment} votes={polls.votes[m.id] ?? []} myId={me?.userId ?? null} onVote={(idx) => void polls.vote(m.id, idx)} />
                      )}

                      {reacted.length > 0 && (
                        <div className={`relative z-[1] -mt-1.5 flex flex-wrap gap-1 ${mine ? "mr-2 justify-end" : "ml-2"}`}>
                          {reacted.map((r) => (
                            <button
                              key={r.emoji}
                              type="button"
                              title={r.names.join(", ")}
                              onClick={() => void chat.toggleReaction(m.id, r.emoji)}
                              className={`flex h-6 items-center gap-1 rounded-full border px-1.5 text-[12px] shadow-sm ${
                                r.mine ? "border-primary/60 bg-surface-1" : "border-border bg-surface-1"
                              }`}
                            >
                              <span>{r.emoji}</span>
                              {r.count > 1 && <span className="num text-[11px] font-semibold">{r.count}</span>}
                            </button>
                          ))}
                        </div>
                      )}

                      {(m.editedAt || m.status === "pending") && (
                        <span className="mt-0.5 px-2 text-[10.5px] text-muted-foreground">
                          {m.status === "pending" ? "Sending…" : "Edited"}
                        </span>
                      )}
                      {m.status === "failed" && (
                        <button type="button" onClick={() => void chat.retry(m.id)} className="mt-0.5 px-2 text-[11px] font-semibold text-destructive">
                          Not sent · Tap to retry
                        </button>
                      )}
                      {seen?.messageId === m.id && (
                        <span className="mt-0.5 px-2 text-[11px] font-medium text-muted-foreground">{seen.label}</span>
                      )}

                      {selected && (
                        <div className={`mt-1.5 w-max max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-surface-1 p-1 shadow-xl ${mine ? "self-end" : "self-start"}`}>
                          <div className="flex items-center">
                            {QUICK_REACTIONS.map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => {
                                  void chat.toggleReaction(m.id, emoji);
                                  setOpenActions(null);
                                }}
                                className="flex h-9 w-9 items-center justify-center rounded-full text-lg active:bg-surface-2"
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                          <div className="mt-1 flex items-center gap-0.5 border-t border-border pt-1">
                            <span className="px-2 text-[11px] text-muted-foreground">{formatDayLabel(m.createdAt)} {formatTime(m.createdAt)}</span>
                            <span className="flex-1" />
                            <ActionIcon label="Reply" onClick={() => { setReplyTo(m); setOpenActions(null); textRef.current?.focus(); }}><CornerUpLeft className="h-4 w-4" /></ActionIcon>
                            {mine && !m.id.startsWith("tmp-") && !m.imagePath && !m.attachment && Date.now() - Date.parse(m.createdAt) < 15 * 60_000 && (
                              <ActionIcon label="Edit" onClick={() => { setEditing(m); setEditText(m.body); setReplyTo(null); setOpenActions(null); textRef.current?.focus(); }}><Pencil className="h-4 w-4" /></ActionIcon>
                            )}
                            {room?.kind === "league" && canDeleteAny && !m.id.startsWith("tmp-") && (
                              <ActionIcon label={m.pinnedAt ? "Unpin" : "Pin"} active={Boolean(m.pinnedAt)} onClick={() => { void chat.pin(m.id, !m.pinnedAt).then(() => pins.refetch()); setOpenActions(null); }}><Pin className="h-4 w-4" /></ActionIcon>
                            )}
                            {!mine && (
                              <ActionIcon label="Report" onClick={() => { setReportTarget({ messageId: m.id, userId: m.userId, displayName: m.displayName, body: m.body, leagueId, kind: room?.kind === "dm" ? "dm" : "chat" }); setOpenActions(null); }}><Flag className="h-4 w-4" /></ActionIcon>
                            )}
                            {!mine && variant !== "dm" && (
                              <ActionIcon label="Block" onClick={() => { blocking.block.mutate(m.userId, { onSuccess: () => toast.success(`${m.displayName} blocked.`), onError: () => toast.error("Couldn't block that person.") }); setOpenActions(null); }}><Ban className="h-4 w-4" /></ActionIcon>
                            )}
                            {(mine || canDeleteAny) && (
                              <ActionIcon label="Delete" danger onClick={async () => { setOpenActions(null); if (await askConfirm({ title: "Delete this message?", confirmLabel: "Delete message", cancelLabel: "Keep it", destructive: true })) void chat.remove(m.id); }}><Trash2 className="h-4 w-4" /></ActionIcon>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            {chat.typingNames.length > 0 && (
              <div className="mt-2 flex items-center gap-2 pl-1">
                <span className="flex h-8 items-center gap-1 rounded-[18px] rounded-bl-[4px] bg-surface-2 px-3" aria-hidden>
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.2s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.1s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground" />
                </span>
                {variant !== "dm" && (
                  <span className="text-[11px] text-muted-foreground">
                    {chat.typingNames.slice(0, 2).join(" and ")}{chat.typingNames.length > 2 ? " and others" : ""}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {!atBottom && (
          <button
            type="button"
            aria-label="Jump to newest"
            onClick={() => {
              setAtBottom(true);
              atBottomRef.current = true;
              scrollToBottom(true);
            }}
            className="absolute bottom-3 right-3 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface-1 text-foreground shadow-lg"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Composer */}
      <div className={`relative z-20 shrink-0 border-t border-border bg-background/95 px-2 pt-2 backdrop-blur ${keyboardOpen ? "pb-2" : "pb-[max(0.5rem,var(--safe-bottom))]"}`}>
        {mentionQuery !== null && (mentionMembers.length > 0 || mentionPlayers.length > 0) && (
          <div className="absolute inset-x-2 bottom-full mb-2 max-h-60 overflow-y-auto rounded-2xl border border-border bg-surface-1 p-1 shadow-xl">
            {mentionMembers.map((member) => (
              <button
                key={member.userId}
                type="button"
                onClick={() => applyMention(member.name, member.userId)}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left active:bg-surface-2"
              >
                <UserAvatar name={member.name} path={people.data?.get(member.userId)?.avatarPath ?? null} size={30} />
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
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left active:bg-surface-2"
              >
                <span className="flex h-[30px] w-[30px] items-center justify-center rounded-lg bg-surface-2 text-[10px] font-bold uppercase text-muted-foreground">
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

        {editing && (
          <ComposerChip icon={<Pencil className="h-3.5 w-3.5 text-primary" />} onClose={() => setEditing(null)} closeLabel="Cancel edit">
            Editing your message
          </ComposerChip>
        )}
        {replyTo && (
          <ComposerChip icon={<CornerUpLeft className="h-3.5 w-3.5 text-primary" />} onClose={() => setReplyTo(null)} closeLabel="Cancel reply">
            <span className="font-semibold text-foreground">{replyTo.userId === me?.userId ? "You" : replyTo.displayName}</span> {snippet(replyTo)}
          </ComposerChip>
        )}
        {attachment && (
          <div className="mb-2 flex items-center gap-2 rounded-2xl bg-surface-1 p-2">
            {attachment.type === "gif" ? (
              <img loading="lazy" decoding="async" src={attachment.preview ?? attachment.url} alt="" className="h-14 rounded-xl" />
            ) : (
              <span className="px-1 text-sm font-medium">{attachment.type === "player" ? attachment.name : attachment.type === "poll" ? attachment.question : ""}</span>
            )}
            <button type="button" aria-label="Remove attachment" className="ml-auto p-1" onClick={() => setAttachment(null)}>
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        )}
        {pollOpen && room?.kind === "league" && (
          <PollBuilder onCancel={() => setPollOpen(false)} onCreate={async (question, options) => {
            const ok = await chat.send({ body: question, attachment: { type: "poll", question, options } });
            if (ok) setPollOpen(false);
          }} />
        )}

        {trayOpen && (
          <div className="mb-2 flex items-center gap-1 overflow-x-auto rounded-2xl border border-border bg-surface-1 p-1.5">
            <TrayButton label="Photo" onClick={() => openPicker("photo")}><ImagePlus className="h-5 w-5" /></TrayButton>
            <TrayButton label="GIF" onClick={() => openPicker("gif")}><Sticker className="h-5 w-5" /></TrayButton>
            {leagueId && <TrayButton label="Player" onClick={() => openPicker("player")}><AtSign className="h-5 w-5" /></TrayButton>}
            {room?.kind === "league" && <TrayButton label="Poll" onClick={() => openPicker("poll")}><BarChart3 className="h-5 w-5" /></TrayButton>}
            {leagueId && room?.kind === "league" && (
              <span className="flex w-16 shrink-0 flex-col items-center gap-1 py-1 text-[11px] text-muted-foreground">
                <TauntButton leagueId={leagueId} context="chat" />
                Taunt
              </span>
            )}
          </div>
        )}

        <div className="flex items-end gap-2">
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
            aria-label={trayOpen ? "Close attachments" : "Add a photo, GIF, player or poll"}
            onClick={() => setTrayOpen((o) => !o)}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-transform ${trayOpen ? "rotate-45 bg-surface-2 text-foreground" : "bg-surface-2 text-muted-foreground"}`}
          >
            <Plus className="h-5 w-5" />
          </button>
          <div className="flex min-h-10 flex-1 items-end rounded-[22px] border border-border bg-surface-1 pl-4 pr-1 focus-within:border-primary/50">
            <textarea
              ref={textRef}
              value={text}
              rows={1}
              onChange={(e) => {
                onTextChange(e.target.value);
                resizeBox();
              }}
              onFocus={() => {
                setTrayOpen(false);
                setAtBottom(true);
                atBottomRef.current = true;
                window.setTimeout(() => scrollToBottom(), 300);
              }}
              placeholder={editing ? "Edit message" : "Message"}
              aria-label="Message"
              className="max-h-32 min-h-10 flex-1 resize-none bg-transparent py-[9px] text-[16px] leading-snug outline-none placeholder:text-muted-foreground"
            />
            {(canSend || sending) && (
              <button
                type="button"
                className="mb-1 ml-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-50"
                disabled={sending || !canSend}
                onClick={() => void doSend()}
                aria-label={editing ? "Save edit" : "Send message"}
              >
                <ArrowUp className="h-4.5 w-4.5" strokeWidth={2.5} />
              </button>
            )}
          </div>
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
          <img loading="lazy" decoding="async" src={viewer} alt="" className="max-h-full max-w-full rounded-xl" />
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

function ActionIcon({ label, onClick, children, active, danger }: { label: string; onClick: () => void; children: ReactNode; active?: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-full active:bg-surface-2 ${danger ? "text-destructive" : active ? "text-primary" : "text-muted-foreground"}`}
    >
      {children}
    </button>
  );
}

function TrayButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="flex w-16 shrink-0 flex-col items-center gap-1 rounded-xl py-1 text-[11px] text-muted-foreground active:bg-surface-2">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-foreground">{children}</span>
      {label}
    </button>
  );
}

function ComposerChip({ icon, children, onClose, closeLabel }: { icon: ReactNode; children: ReactNode; onClose: () => void; closeLabel: string }) {
  return (
    <div className="mb-2 flex items-center gap-2 rounded-2xl border-l-2 border-primary bg-surface-1 px-3 py-2">
      {icon}
      <span className="min-w-0 flex-1 truncate text-[12.5px] text-muted-foreground">{children}</span>
      <button type="button" aria-label={closeLabel} onClick={onClose} className="p-0.5">
        <X className="h-4 w-4 text-muted-foreground" />
      </button>
    </div>
  );
}

function PollCard({ poll, votes, myId, onVote }: { poll: Extract<ChatAttachment, { type: "poll" }>; votes: { option: number; userId: string }[]; myId: string | null; onVote: (i: number) => void }) {
  const total = votes.length;
  const mine = votes.find((v) => v.userId === myId)?.option ?? null;
  const shares = under100(poll.options.map((_, i) => (total ? (votes.filter((v) => v.option === i).length / total) * 100 : 0)));
  return (
    <div className="mt-1 w-64 max-w-full space-y-1.5 rounded-2xl border border-border bg-surface-1 p-2.5">
      <p className="text-[11px] font-bold uppercase tracking-widest text-primary">Poll · {total} vote{total === 1 ? "" : "s"}</p>
      {poll.options.map((opt, i) => {
        const pct = shares[i]!;
        return (
          <button key={i} type="button" onClick={() => onVote(i)} className={`relative w-full overflow-hidden rounded-xl border px-2.5 py-2 text-left text-[13px] ${mine === i ? "border-primary" : "border-border"}`}>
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
    <div className="mb-2 space-y-1.5 rounded-2xl border border-border bg-surface-1 p-2.5">
      <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 140))} placeholder="Ask the league…" className="h-10 w-full rounded-xl border border-border bg-background px-3 text-[16px]" />
      {opts.map((o, i) => (
        <input key={i} value={o} onChange={(e) => setOpts((cur) => cur.map((x, j) => (j === i ? e.target.value.slice(0, 60) : x)))} placeholder={`Option ${i + 1}`} className="h-9 w-full rounded-xl border border-border bg-background px-3 text-[16px]" />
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
    <div className="z-10 shrink-0 border-b border-border bg-surface-1 px-3 py-2">
      <div className="flex items-center gap-2">
        <div className="flex h-10 flex-1 items-center gap-2 rounded-full border border-border bg-background px-3">
          <SearchIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search this chat" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none" />
        </div>
        <button type="button" onClick={onClose} className="px-1 text-[14px] font-medium text-primary">Done</button>
      </div>
      {rows && (
        <div className="mt-2 max-h-60 divide-y divide-border overflow-y-auto">
          {rows.length === 0 && <p className="py-3 text-center text-[12px] text-muted-foreground">No messages match.</p>}
          {rows.map((m) => (
            <div key={m.id} className="py-2">
              <p className="text-[11px] text-muted-foreground">{m.displayName} · {formatDayLabel(m.createdAt)} {formatTime(m.createdAt)}</p>
              <p className="text-[14px]">{m.body}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
