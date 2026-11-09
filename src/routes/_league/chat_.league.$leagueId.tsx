import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { markRoomSeen } from "@/lib/chat-unread";
import { useLeagueChatMembers } from "@/lib/chat-members";
import { useActiveLeague } from "@/lib/active-league";
import { useMyLeagueTeam } from "@/lib/league-hooks";
import { ChatRoomView } from "@/components/chat/chat-room";
import { Trophy } from "lucide-react";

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
      variant="league"
      title={leagueName}
      subtitle={`League chat · ${members.length} members`}
      avatar={
        <span className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-primary/15 text-primary">
          <Trophy className="h-[18px] w-[18px]" />
        </span>
      }
    />
  );
}
