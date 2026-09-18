import { useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Check, MessagesSquare, Plus, Search, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { useActiveLeague } from "@/lib/active-league";
import { openDmThread, useLeagueChatMembers } from "@/lib/chat-members";
import { createGroupThread, useChatThreads, useLeagueRooms } from "@/lib/chat-threads";
import {
  canMessage,
  removeFriend,
  respondToRequest,
  searchPeople,
  sendFriendRequest,
  useFriends,
  useRefreshFriends,
  type Person,
} from "@/lib/friends";
import { useLeaguePresence } from "@/lib/presence";
import { UserAvatar } from "@/components/league/identity";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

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

function timeAgo(iso: string | null) {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

function ChatListPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<"leagues" | "friends">("leagues");
  const rooms = useLeagueRooms(user?.id ?? null);
  const threads = useChatThreads(user?.id ?? null);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader title="Chats" description="League rooms, friends and group chats." />

      <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface-2 p-1">
        {(["leagues", "friends"] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-lg px-3 py-2 text-[12px] font-semibold uppercase tracking-wide ${
              tab === key ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            {key === "leagues" ? "Leagues" : "Friends"}
          </button>
        ))}
      </div>

      {tab === "leagues" ? (
        <div className="panel divide-y divide-border">
          {(rooms.data ?? []).map((room) => (
            <button
              key={room.leagueId}
              type="button"
              onClick={() =>
                void navigate({ to: "/chat/league/$leagueId", params: { leagueId: room.leagueId } })
              }
              className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <MessagesSquare className="h-4.5 w-4.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{room.name}</span>
                <span className="block truncate text-[12px] text-muted-foreground">{room.preview}</span>
              </span>
              <span className="text-[11px] text-muted-foreground">{timeAgo(room.lastMessageAt)}</span>
            </button>
          ))}
          {rooms.isLoading && <p className="px-4 py-6 text-sm text-muted-foreground">Loading…</p>}
          {!rooms.isLoading && (rooms.data ?? []).length === 0 && (
            <p className="px-4 py-6 text-sm text-muted-foreground">
              You're not in a league yet. Join one to get a chat room.
            </p>
          )}
        </div>
      ) : (
        <FriendsTab threads={threads.data ?? []} />
      )}
    </div>
  );
}

function FriendsTab({ threads }: { threads: ReturnType<typeof useChatThreads>["data"] & object }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { activeLeagueId } = useActiveLeague();
  const leagueMates = useLeagueChatMembers(activeLeagueId);
  const friendsQuery = useFriends(user?.id ?? null);
  const refreshFriends = useRefreshFriends(user?.id ?? null);
  const { isOnline } = useLeaguePresence();
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<Person[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);

  const state = friendsQuery.data;
  const friends = state?.friends ?? [];
  const friendIds = state?.friendIds ?? new Set<string>();

  const suggestions = useMemo(
    () =>
      leagueMates
        .filter((m) => m.userId !== user?.id && !friendIds.has(m.userId))
        .filter((m) => !(state?.outgoing ?? []).some((p) => p.userId === m.userId))
        .filter((m) => !(state?.incoming ?? []).some((p) => p.userId === m.userId))
        .slice(0, 6),
    [leagueMates, friendIds, state, user?.id],
  );

  async function runSearch() {
    if (!user) return;
    setBusy(true);
    try {
      setResults(await searchPeople(term, user.id));
    } finally {
      setBusy(false);
    }
  }

  async function add(otherId: string) {
    if (!user) return;
    try {
      await sendFriendRequest(user.id, otherId);
      toast.success("Friend request sent.");
      refreshFriends();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send that request.");
    }
  }

  async function respond(otherId: string, accept: boolean) {
    if (!user) return;
    try {
      await respondToRequest(user.id, otherId, accept);
      refreshFriends();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update that request.");
    }
  }

  async function openDm(person: Person) {
    if (!user) return;
    if (!canMessage(person, friendIds)) {
      toast.error(`${person.name} only takes messages from friends.`);
      return;
    }
    const threadId = await openDmThread(user.id, person.userId);
    if (!threadId) {
      toast.error("Couldn't open that conversation.");
      return;
    }
    void navigate({ to: "/chat/$threadId", params: { threadId } });
  }

  return (
    <div className="space-y-4">
      {threads.length > 0 && (
        <div className="panel divide-y divide-border">
          {threads.map((thread) => (
            <button
              key={thread.id}
              type="button"
              onClick={() => void navigate({ to: "/chat/$threadId", params: { threadId: thread.id } })}
              className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2"
            >
              {thread.kind === "group" ? (
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-primary">
                  <Users className="h-4.5 w-4.5" />
                </span>
              ) : (
                <UserAvatar name={thread.title} path={thread.members[0]?.avatarPath ?? null} size={40} />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{thread.title}</span>
                <span className="block truncate text-[12px] text-muted-foreground">{thread.preview}</span>
              </span>
              <span className="text-[11px] text-muted-foreground">{timeAgo(thread.lastMessageAt)}</span>
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void runSearch();
            }}
            placeholder="Find people by username"
            className="h-11 bg-surface-2 pl-9"
          />
        </div>
        <Button className="h-11" disabled={busy || term.trim().length < 2} onClick={() => void runSearch()}>
          Search
        </Button>
      </div>

      {results && (
        <div className="panel divide-y divide-border">
          {results.map((person) => (
            <PersonRow
              key={person.userId}
              person={person}
              right={
                friendIds.has(person.userId) ? (
                  <Button size="sm" variant="outline" onClick={() => void openDm(person)}>
                    Message
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => void add(person.userId)}>
                    <UserPlus className="mr-1 h-3.5 w-3.5" /> Add
                  </Button>
                )
              }
            />
          ))}
          {results.length === 0 && (
            <p className="px-4 py-5 text-sm text-muted-foreground">Nobody matched that name.</p>
          )}
        </div>
      )}

      {(state?.incoming ?? []).length > 0 && (
        <Section title="Friend requests">
          {(state?.incoming ?? []).map((person) => (
            <PersonRow
              key={person.userId}
              person={person}
              right={
                <span className="flex gap-1.5">
                  <Button size="sm" onClick={() => void respond(person.userId, true)}>
                    <Check className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void respond(person.userId, false)}>
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </span>
              }
            />
          ))}
        </Section>
      )}

      <Section
        title={`Friends${friends.length ? ` · ${friends.length}` : ""}`}
        action={
          <Button size="sm" variant="outline" onClick={() => setGroupOpen(true)} disabled={friends.length === 0}>
            <Plus className="mr-1 h-3.5 w-3.5" /> Group
          </Button>
        }
      >
        {friends.map((person) => (
          <PersonRow
            key={person.userId}
            person={person}
            online={isOnline(person.userId)}
            onClick={() => void openDm(person)}
            right={
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void (async () => {
                    if (!user) return;
                    await removeFriend(user.id, person.userId);
                    refreshFriends();
                  })();
                }}
                className="text-[11px] uppercase text-muted-foreground"
              >
                Remove
              </button>
            }
          />
        ))}
        {friends.length === 0 && (
          <p className="px-4 py-5 text-sm text-muted-foreground">
            No friends yet. Add a leaguemate below or search for someone.
          </p>
        )}
      </Section>

      {(state?.outgoing ?? []).length > 0 && (
        <Section title="Requests sent">
          {(state?.outgoing ?? []).map((person) => (
            <PersonRow
              key={person.userId}
              person={person}
              right={<span className="text-[11px] uppercase text-muted-foreground">Pending</span>}
            />
          ))}
        </Section>
      )}

      {suggestions.length > 0 && (
        <Section title="From your leagues">
          {suggestions.map((mate) => (
            <PersonRow
              key={mate.userId}
              person={{
                userId: mate.userId,
                name: mate.name,
                username: mate.teamName ?? "",
                avatarPath: null,
                allowMessagesFrom: "friends",
              }}
              right={
                <Button size="sm" variant="outline" onClick={() => void add(mate.userId)}>
                  <UserPlus className="mr-1 h-3.5 w-3.5" /> Add
                </Button>
              }
            />
          ))}
        </Section>
      )}

      <NewGroupDialog
        open={groupOpen}
        onOpenChange={setGroupOpen}
        friends={friends}
        onCreated={(threadId) => {
          setGroupOpen(false);
          void navigate({ to: "/chat/$threadId", params: { threadId } });
        }}
      />
    </div>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          {title}
        </p>
        {action}
      </div>
      <div className="panel divide-y divide-border">{children}</div>
    </div>
  );
}

function PersonRow({
  person,
  right,
  onClick,
  online,
}: {
  person: Person;
  right?: React.ReactNode;
  onClick?: () => void;
  online?: boolean;
}) {
  const Wrapper = onClick ? "button" : "div";
  return (
    <Wrapper
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className="flex w-full items-center gap-3 px-4 py-3 text-left"
    >
      <span className="relative">
        <UserAvatar name={person.name} path={person.avatarPath} size={38} />
        {online && (
          <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-background bg-emerald-500" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{person.name}</span>
        {person.username && (
          <span className="block truncate text-[12px] text-muted-foreground">{person.username}</span>
        )}
      </span>
      {right}
    </Wrapper>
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
          className="h-11 bg-surface-2"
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
                    cur.includes(person.userId)
                      ? cur.filter((id) => id !== person.userId)
                      : [...cur, person.userId],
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
          Create group
        </Button>
      </DialogContent>
    </Dialog>
  );
}
