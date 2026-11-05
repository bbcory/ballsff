import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getSocialInbox } from "@/lib/social.functions";
import { hideChatThread } from "@/lib/chat-hide.functions";
import { SwipeThreadRow } from "@/components/chat/swipe-thread-row";
import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Check, MessagesSquare, Plus, Users } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { createGroupThread, useChatThreads, useLeagueRooms } from "@/lib/chat-threads";
import { useFriends, type Person } from "@/lib/friends";
import { FriendsDirectory } from "@/components/account/friends-directory";
import { SocialInbox } from "@/components/account/social-inbox";
import { ActivitySection } from "@/components/inbox/activity-section";
import { LeagueInvitesSection, TradeActionsSection, useInboxCount } from "@/components/inbox/inbox-button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UserAvatar } from "@/components/league/identity";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/chat")({
  head: () => ({
    meta: [
      { title: "Chats — BB Sports" },
      {
        name: "description",
        content: "Your league chats, friends and group messages in one place.",
      },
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
  const [tab, setTab] = useState<"leagues" | "friends" | "requests">("friends");
  const rooms = useLeagueRooms(user?.id ?? null);
  const threads = useChatThreads(user?.id ?? null);
  const inbox = useQuery({
    queryKey: ["social-inbox", user?.id],
    queryFn: () => getSocialInbox(),
    enabled: Boolean(user),
    refetchInterval: 30000,
  });

  const inboxCount = useInboxCount();
  void inbox;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader title="Chats" description="League rooms, friends and group chats." />

      <Tabs
        value={tab}
        onValueChange={(value) => setTab(value as "leagues" | "friends" | "requests")}
      >
        <TabsList className="grid h-11 w-full grid-cols-3">
          <TabsTrigger value="leagues">Leagues</TabsTrigger>
          <TabsTrigger value="friends">People</TabsTrigger>
          <TabsTrigger value="requests">
            Inbox {inboxCount ? `(${inboxCount})` : ""}
          </TabsTrigger>
        </TabsList>
      </Tabs>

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
                <span className="block truncate text-[12px] text-muted-foreground">
                  {room.preview}
                </span>
              </span>
              <span className="text-[11px] text-muted-foreground">
                {timeAgo(room.lastMessageAt)}
              </span>
            </button>
          ))}
          {rooms.isLoading && <LoadingLine className="px-4 py-6 text-sm text-muted-foreground">Loading…</LoadingLine>}
          {!rooms.isLoading && (rooms.data ?? []).length === 0 && (
            <p className="px-4 py-6 text-sm text-muted-foreground">
              You're not in a league yet. Join one to get a chat room.
            </p>
          )}
        </div>
      ) : tab === "requests" ? (
        <div className="space-y-5"><TradeActionsSection /><LeagueInvitesSection /><SocialInbox /><ActivitySection /></div>
      ) : (
        <FriendsTab threads={threads.data ?? []} />
      )}
    </div>
  );
}

function FriendsTab({ threads }: { threads: ReturnType<typeof useChatThreads>["data"] & object }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const friendsQuery = useFriends(user?.id ?? null);
  const [groupOpen, setGroupOpen] = useState(false);
  const [search, setSearch] = useState("");
  const friends = friendsQuery.data?.friends ?? [];

  const hideThread = useServerFn(hideChatThread);
  const queryClient = useQueryClient();

  return (
    <div className="space-y-4">
      {threads.length > 0 && (
        <Input
          aria-label="Search conversations"
          placeholder="Search conversations"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      )}
      {threads.length > 0 && (
        <div className="panel divide-y divide-border">
          {threads
            .filter((thread) =>
              `${thread.title} ${thread.preview}`.toLowerCase().includes(search.toLowerCase()),
            )
            .map((thread) => (
              <SwipeThreadRow
                key={thread.id}
                title={thread.title}
                onOpen={() =>
                  void navigate({ to: "/chat/$threadId", params: { threadId: thread.id } })
                }
                onDelete={async () => {
                  try {
                    await hideThread({ data: { threadId: thread.id } });
                    toast.success("Chat deleted.");
                    void queryClient.invalidateQueries({ queryKey: ["chat", "threads"] });
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Couldn't delete that chat.");
                  }
                }}
              >
                {thread.kind === "group" ? (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-primary">
                    <Users className="h-4.5 w-4.5" />
                  </span>
                ) : (
                  <UserAvatar
                    name={thread.title}
                    path={thread.members[0]?.avatarPath ?? null}
                    size={40}
                  />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{thread.title}</span>
                  <span className="block truncate text-[12px] text-muted-foreground">
                    {thread.preview}
                  </span>
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {timeAgo(thread.lastMessageAt)}
                </span>
              </SwipeThreadRow>
            ))}
        </div>
      )}

      <div className="flex items-center justify-between border-b border-border pb-3">
        <h2 className="text-sm font-semibold">Messages</h2>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setGroupOpen(true)}
          disabled={friends.length === 0}
        >
          <Plus />
          New group
        </Button>
      </div>
      <FriendsDirectory />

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
