import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useActiveLeague } from "@/lib/active-league";
import { useAuth } from "@/lib/auth";
import { markRoomSeen } from "@/lib/chat-unread";
import { useLeagueChatMembers } from "@/lib/chat-members";
import { useMyLeagueTeam } from "@/lib/league-hooks";
import { ChatRoomView } from "@/components/chat/chat-room";

export const Route = createFileRoute("/_league/chat_/$threadId")({
  head: () => ({
    meta: [
      { title: "Direct Message — BB Fantasy" },
      { name: "description", content: "A private one-on-one conversation with a league mate." },
      { property: "og:title", content: "Direct Message — BB Fantasy" },
      { property: "og:description", content: "Private league messaging." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DmPage,
});

function DmPage() {
  const { threadId } = Route.useParams();
  const { user, profile } = useAuth();
  const { activeLeagueId } = useActiveLeague();
  const myTeam = useMyLeagueTeam();
  const members = useLeagueChatMembers(activeLeagueId);
  const [otherId, setOtherId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    void markRoomSeen(user.id, `dm:${threadId}`);
    void supabase
      .from("dm_threads")
      .select("user_low, user_high")
      .eq("id", threadId)
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return;
        setOtherId(data.user_low === user.id ? data.user_high : data.user_low);
      });
  }, [user, threadId]);

  const other = members.find((m) => m.userId === otherId) ?? null;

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
      room={{ kind: "dm", threadId }}
      me={me}
      members={members.filter((m) => m.userId !== user?.id)}
      leagueId={activeLeagueId}
      canDeleteAny={false}
      header={
        <div className="flex items-center gap-3">
          <Link
            to="/chat"
            aria-label="Back to league chat"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface-2 text-muted-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate font-display text-2xl uppercase leading-none">
              {other?.name ?? "Direct message"}
            </h1>
            <p className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">
              {other?.teamName || "Private conversation"}
            </p>
          </div>
        </div>
      }
    />
  );
}
