import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { MessagesSquare, Users } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useActiveLeague } from "@/lib/active-league";
import { useAuth } from "@/lib/auth";
import { markRoomSeen } from "@/lib/chat-unread";
import { openDmThread, useLeagueChatMembers } from "@/lib/chat-members";
import { useMyLeagueTeam } from "@/lib/league-hooks";
import { useLeaguePresence } from "@/lib/presence";
import { ChatRoomView } from "@/components/chat/chat-room";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export const Route = createFileRoute("/_league/chat")({
  head: () => ({
    meta: [
      { title: "League Chat — BB Fantasy" },
      { name: "description", content: "Talk trash with your league, react, reply and send GIFs." },
      { property: "og:title", content: "League Chat — BB Fantasy" },
      { property: "og:description", content: "The league group chat and direct messages." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ChatPage,
});

function ChatPage() {
  const { user, profile } = useAuth();
  const { activeLeagueId, activeLeague, isCommish } = useActiveLeague();
  const { online } = usePresenceCount();
  const myTeam = useMyLeagueTeam();
  const members = useLeagueChatMembers(activeLeagueId);
  const navigate = useNavigate();
  const [dmOpen, setDmOpen] = useState(false);
  const [threadUnread, setThreadUnread] = useState(0);

  const me = useMemo(
    () =>
      user
        ? {
            userId: user.id,
            displayName: profile?.display_name ?? profile?.username ?? "Member",
            teamName: myTeam.team?.name ?? "",
          }
        : null,
    [user, profile, myTeam.team?.name],
  );

  useEffect(() => {
    if (user && activeLeagueId) void markRoomSeen(user.id, `league:${activeLeagueId}`);
  }, [user, activeLeagueId]);

  useEffect(() => {
    if (!user) return;
    void supabase
      .from("dm_messages")
      .select("id", { count: "exact", head: true })
      .neq("user_id", user.id)
      .then(({ count }) => setThreadUnread(count ?? 0));
  }, [user]);

  const startDm = async (otherId: string) => {
    if (!user) return;
    const threadId = await openDmThread(user.id, otherId);
    if (!threadId) {
      toast.error("Couldn't open that conversation.");
      return;
    }
    setDmOpen(false);
    void navigate({ to: "/chat/$threadId", params: { threadId } });
  };

  return (
    <>
      <ChatRoomView
        room={activeLeagueId ? { kind: "league", leagueId: activeLeagueId } : null}
        me={me}
        members={members.filter((m) => m.userId !== user?.id)}
        leagueId={activeLeagueId}
        canDeleteAny={isCommish}
        header={
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="truncate font-display text-2xl uppercase leading-none">
                {activeLeague?.name ?? "League"} Chat
              </h1>
              <p className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">
                {members.length} members · {online} online
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDmOpen(true)}
              className="relative flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-3 text-[11px] font-semibold uppercase text-foreground"
            >
              <MessagesSquare className="h-4 w-4" /> DMs
              {threadUnread > 0 && (
                <span className="absolute -right-1.5 -top-1.5 h-2.5 w-2.5 rounded-full bg-emerald-500" />
              )}
            </button>
          </div>
        }
      />

      <Sheet open={dmOpen} onOpenChange={setDmOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[75vh] overflow-y-auto bg-background pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        >
          <SheetHeader>
            <SheetTitle className="uppercase tracking-tight">Direct messages</SheetTitle>
          </SheetHeader>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Private one-on-one with anyone in {activeLeague?.name ?? "the league"}.
          </p>
          <div className="mt-3 space-y-1">
            {members
              .filter((m) => m.userId !== user?.id)
              .map((member) => (
                <button
                  key={member.userId}
                  type="button"
                  onClick={() => void startDm(member.userId)}
                  className="flex w-full items-center gap-3 rounded-xl border border-border bg-surface-1 px-3 py-2.5 text-left"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
                    {member.name.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{member.name}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {member.teamName}
                    </span>
                  </span>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </button>
              ))}
            {members.length <= 1 && (
              <p className="rounded-xl border border-border bg-surface-1 p-3 text-sm text-muted-foreground">
                Nobody else has claimed a team in this league yet.
              </p>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function usePresenceCount() {
  const { count } = useLeaguePresence();
  return { online: count };
}
