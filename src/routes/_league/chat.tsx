import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState, type ReactNode } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Check, MessageCirclePlus, Search, SquarePen, Trophy, Users, X } from "lucide-react";
import { toast } from "sonner";

import { hideChatThread } from "@/lib/chat-hide.functions";
import { SwipeThreadRow } from "@/components/chat/swipe-thread-row";
import { useAuth } from "@/lib/auth";
import { createGroupThread, useChatThreads, useLeagueRooms } from "@/lib/chat-threads";
import { openDmThread } from "@/lib/chat-members";
import { useChatReads } from "@/lib/chat-unread";
import { isUnread, listTime, mergeConversations, type ConversationRow } from "@/lib/chat-layout";
import { useFriends, type Person } from "@/lib/friends";
import { UserAvatar } from "@/components/league/identity";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/chat")({
  head: () => ({
    meta: [
      { title: "Chats — BB Sports" },
      { name: "description", content: "Your league chats, friends and group messages in one place." },
      { property: "og:title", content: "Chats — BB Sports" },
      { property: "og:description", content: "League chats, direct messages and friends." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ChatListPage,
});

type Row = ConversationRow & { members: Person[] };

function ChatListPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const hideThread = useServerFn(hideChatThread);
  const rooms = useLeagueRooms(user?.id ?? null);
  const threads = useChatThreads(user?.id ?? null);
  const reads = useChatReads(user?.id ?? null);
  const [search, setSearch] = useState("");
  const [composeOpen, setComposeOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);
  const friendsQuery = useFriends(user?.id ?? null);
  const friends = friendsQuery.data?.friends ?? [];

  const rows: Row[] = useMemo(() => {
    const me = user?.id ?? null;
    const league: Row[] = (rooms.data ?? []).map((r) => ({
      key: `league:${r.leagueId}`,
      kind: "league",
      id: r.leagueId,
      title: r.name,
      preview: r.preview,
      lastMessageAt: r.lastMessageAt,
      lastFromMe: r.lastUserId === me,
      unread: isUnread(r.lastMessageAt, r.lastUserId === me, reads[`league:${r.leagueId}`] ?? null),
      members: [],
    }));
    const dms: Row[] = (threads.data ?? []).map((t) => ({
      key: `dm:${t.id}`,
      kind: t.kind,
      id: t.id,
      title: t.title,
      preview: t.lastUserId === me && t.kind === "dm" ? `You: ${t.preview}` : t.preview,
      lastMessageAt: t.lastMessageAt,
      lastFromMe: t.lastUserId === me,
      unread: isUnread(t.lastMessageAt, t.lastUserId === me, reads[`dm:${t.id}`] ?? null),
      members: t.members,
    }));
    return [...league, ...dms];
  }, [rooms.data, threads.data, reads, user?.id]);

  const { pinned, recent } = useMemo(() => mergeConversations(rows, search), [rows, search]);
  const loading = rooms.isLoading || threads.isLoading;
  const nothing = !loading && rows.length === 0;

  const open = (row: Row) => {
    if (row.kind === "league") void navigate({ to: "/chat/league/$leagueId", params: { leagueId: row.id } });
    else void navigate({ to: "/chat/$threadId", params: { threadId: row.id } });
  };

  return (
    <div className="mx-auto max-w-2xl pb-4">
      <div className="flex items-center gap-2 pb-3 pt-1">
        <h1 className="min-w-0 flex-1 font-display text-3xl uppercase leading-none">Chats</h1>
        <Link
          to="/friends"
          aria-label="People"
          className="flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface-1 px-3 text-[13px] font-semibold text-foreground"
        >
          <Users className="h-4 w-4" /> People
        </Link>
        <button
          type="button"
          aria-label="New message"
          onClick={() => setComposeOpen(true)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground"
        >
          <SquarePen className="h-[18px] w-[18px]" />
        </button>
      </div>

      {rows.length > 0 && (
        <div className="mb-3 flex h-10 items-center gap-2 rounded-full border border-border bg-surface-1 px-3.5">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            aria-label="Search chats"
            placeholder="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground"
          />
          {search && (
            <button type="button" aria-label="Clear search" onClick={() => setSearch("")}>
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          )}
        </div>
      )}

      {loading && rows.length === 0 && <LoadingLine className="px-1 py-6 text-sm text-muted-foreground">Loading chats…</LoadingLine>}

      {nothing && (
        <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary">
            <MessageCirclePlus className="h-6 w-6" />
          </span>
          <p className="text-[16px] font-semibold">No chats yet</p>
          <p className="text-sm text-muted-foreground">Join a league to get its chat, or message a friend.</p>
          <Button onClick={() => setComposeOpen(true)}>New message</Button>
        </div>
      )}

      {pinned.length > 0 && (
        <Section label="Leagues">
          {pinned.map((row) => (
            <button key={row.key} type="button" onClick={() => open(row)} className="flex w-full items-center gap-3 px-1 py-2.5 text-left active:bg-surface-1">
              <ConversationBody row={row} />
            </button>
          ))}
        </Section>
      )}

      {recent.length > 0 && (
        <Section label="Messages">
          {recent.map((row) => (
            <SwipeThreadRow
              key={row.key}
              title={row.title}
              onOpen={() => open(row)}
              onDelete={async () => {
                try {
                  await hideThread({ data: { threadId: row.id } });
                  toast.success("Chat deleted.");
                  void queryClient.invalidateQueries({ queryKey: ["chat", "threads"] });
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Couldn't delete that chat.");
                }
              }}
            >
              <ConversationBody row={row} />
            </SwipeThreadRow>
          ))}
        </Section>
      )}

      {search && pinned.length === 0 && recent.length === 0 && rows.length > 0 && (
        <p className="px-1 py-8 text-center text-sm text-muted-foreground">No chats match "{search}".</p>
      )}

      <ComposeSheet
        open={composeOpen}
        onOpenChange={setComposeOpen}
        friends={friends}
        loading={friendsQuery.isLoading}
        onNewGroup={() => { setComposeOpen(false); setGroupOpen(true); }}
        onPick={async (person) => {
          if (!user) return;
          const threadId = await openDmThread(user.id, person.userId);
          if (!threadId) { toast.error("Couldn't start that chat."); return; }
          setComposeOpen(false);
          void navigate({ to: "/chat/$threadId", params: { threadId } });
        }}
      />

      <NewGroupDialog
        open={groupOpen}
        onOpenChange={setGroupOpen}
        friends={friends}
        onCreated={(threadId) => {
          setGroupOpen(false);
          void queryClient.invalidateQueries({ queryKey: ["chat", "threads"] });
          void navigate({ to: "/chat/$threadId", params: { threadId } });
        }}
      />
    </div>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="mb-4">
      <h2 className="px-1 pb-1 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</h2>
      <div className="divide-y divide-border/60">{children}</div>
    </section>
  );
}

function RowAvatar({ row }: { row: Row }) {
  if (row.kind === "league") {
    return (
      <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
        <Trophy className="h-6 w-6" />
      </span>
    );
  }
  if (row.kind === "group") {
    const [a, b] = row.members;
    if (a && b) {
      return (
        <span className="relative h-[52px] w-[52px] shrink-0">
          <UserAvatar name={a.name} path={a.avatarPath} size={36} className="absolute left-0 top-0" />
          <UserAvatar name={b.name} path={b.avatarPath} size={36} className="absolute bottom-0 right-0 ring-2 ring-background" />
        </span>
      );
    }
    return (
      <span className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-surface-2 text-muted-foreground">
        <Users className="h-6 w-6" />
      </span>
    );
  }
  return <UserAvatar name={row.title} path={row.members[0]?.avatarPath ?? null} size={52} />;
}

function ConversationBody({ row }: { row: Row }) {
  return (
    <>
      <RowAvatar row={row} />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className={`min-w-0 flex-1 truncate text-[15.5px] ${row.unread ? "font-bold" : "font-semibold"}`}>{row.title}</span>
          <span className={`shrink-0 text-[12px] ${row.unread ? "font-semibold text-primary" : "text-muted-foreground"}`}>{listTime(row.lastMessageAt)}</span>
        </span>
        <span className="mt-0.5 flex items-center gap-2">
          <span className={`min-w-0 flex-1 truncate text-[13.5px] ${row.unread ? "text-foreground" : "text-muted-foreground"}`}>{row.preview}</span>
          {row.unread && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
        </span>
      </span>
    </>
  );
}

function ComposeSheet({
  open,
  onOpenChange,
  friends,
  loading,
  onPick,
  onNewGroup,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  friends: Person[];
  loading: boolean;
  onPick: (p: Person) => Promise<void>;
  onNewGroup: () => void;
}) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const list = friends.filter((f) => !q || `${f.name} ${f.username}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Sheet open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) setQ(""); }}>
      <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-3xl pb-[max(1rem,var(--safe-bottom))]">
        <SheetHeader className="text-left">
          <SheetTitle>New message</SheetTitle>
        </SheetHeader>
        <div className="mt-3 flex h-10 items-center gap-2 rounded-full border border-border bg-surface-1 px-3.5">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search friends" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none" />
        </div>
        <button
          type="button"
          onClick={onNewGroup}
          disabled={friends.length === 0}
          className="mt-3 flex w-full items-center gap-3 rounded-2xl px-1 py-2 text-left disabled:opacity-50"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/15 text-primary"><Users className="h-5 w-5" /></span>
          <span className="text-[15px] font-semibold">New group</span>
        </button>
        <p className="mt-3 px-1 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">Friends</p>
        <div className="mt-1 divide-y divide-border/60">
          {list.map((person) => (
            <button
              key={person.userId}
              type="button"
              disabled={busy !== null}
              onClick={() => { setBusy(person.userId); void onPick(person).finally(() => setBusy(null)); }}
              className="flex w-full items-center gap-3 px-1 py-2.5 text-left active:bg-surface-1"
            >
              <UserAvatar name={person.name} path={person.avatarPath} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{person.name}</span>
                {person.username && <span className="block truncate text-[12.5px] text-muted-foreground">@{person.username}</span>}
              </span>
              {busy === person.userId && <span className="text-[12px] text-muted-foreground">Opening…</span>}
            </button>
          ))}
        </div>
        {!loading && friends.length === 0 && (
          <div className="px-1 py-6 text-center">
            <p className="text-sm text-muted-foreground">Add friends to message them.</p>
            <Link to="/friends" className="mt-2 inline-block text-[14px] font-semibold text-primary" onClick={() => onOpenChange(false)}>
              Find people
            </Link>
          </div>
        )}
        {friends.length > 0 && list.length === 0 && <p className="px-1 py-6 text-center text-sm text-muted-foreground">No friends match.</p>}
      </SheetContent>
    </Sheet>
  );
}

function NewGroupDialog({
  open,
  onOpenChange,
  friends,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  friends: Person[];
  onCreated: (threadId: string) => void;
}) {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function create() {
    if (!user || picked.length === 0) return;
    setBusy(true);
    try {
      const threadId = await createGroupThread(user.id, name.trim() || "Group chat", picked);
      setName("");
      setPicked([]);
      onCreated(threadId);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create that group.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>New group chat</DialogTitle>
        </DialogHeader>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Group name"
          maxLength={40}
          className="h-11 bg-surface-2 text-[16px]"
        />
        <div className="space-y-1">
          {friends.map((person) => {
            const on = picked.includes(person.userId);
            return (
              <button
                key={person.userId}
                type="button"
                onClick={() =>
                  setPicked((cur) =>
                    cur.includes(person.userId) ? cur.filter((id) => id !== person.userId) : [...cur, person.userId],
                  )
                }
                className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left ${
                  on ? "border-primary bg-primary/10" : "border-border bg-surface-1"
                }`}
              >
                <UserAvatar name={person.name} path={person.avatarPath} size={34} />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{person.name}</span>
                {on && <Check className="h-4 w-4 text-primary" />}
              </button>
            );
          })}
        </div>
        <Button disabled={busy || picked.length === 0} onClick={() => void create()}>
          Create group{picked.length ? ` (${picked.length + 1})` : ""}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
