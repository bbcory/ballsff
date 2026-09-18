import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { markRoomSeen } from "@/lib/chat-unread";
import { useLeagueChatMembers } from "@/lib/chat-members";
import { useActiveLeague } from "@/lib/active-league";
import { useMyLeagueTeam } from "@/lib/league-hooks";
import { useLeaguePresence } from "@/lib/presence";
import { ChatRoomView } from "@/components/chat/chat-room";

export const Route = createFileRoute("/_league/chat_/league/$leagueId")({
  head: () => ({
    meta: [
      { title: "League Chat — BB Sports" },
      { name: "description", content: "Talk trash with your league, react, reply and send GIFs." },
      { property: "og:title", content: "League Chat — BB Sports" },
      { property: "og:description", content: "The league group chat." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LeagueChatPage,
});

function LeagueChatPage() {
  const { leagueId } = Route.useParams();
  const { user, profile } = useAuth();
  const { isCommish, activeLeagueId } = useActiveLeague();
  const myTeam = useMyLeagueTeam();
  const members = useLeagueChatMembers(leagueId);
  const { count: online } = useLeaguePresence();
  const [leagueName, setLeagueName] = useState("League");

  useEffect(() => {
    if (user) void markRoomSeen(user.id, `league:${leagueId}`);
    void supabase
      .from("leagues")
      .select("name")
      .eq("id", leagueId)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.name) setLeagueName(data.name);
      });
  }, [user, leagueId]);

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

  return (
    <ChatRoomView
      room={{ kind: "league", leagueId }}
      me={me}
      members={members.filter((m) => m.userId !== user?.id)}
      leagueId={leagueId}
      canDeleteAny={isCommish && activeLeagueId === leagueId}
      header={
        <div className="flex items-center gap-3">
          <Link
            to="/chat"
            aria-label="Back to chats"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface-2 text-muted-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate font-display text-2xl uppercase leading-none">{leagueName}</h1>
            <p className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">
              {members.length} members · {online} online
            </p>
          </div>
        </div>
      }
    />
  );
}
