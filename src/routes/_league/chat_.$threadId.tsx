import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { useActiveLeague } from "@/lib/active-league";
import { markRoomSeen } from "@/lib/chat-unread";
import { loadThread, loadThreadMembers } from "@/lib/chat-threads";
import { loadPeople, type Person } from "@/lib/friends";
import { useMyLeagueTeam } from "@/lib/league-hooks";
import { ChatRoomView } from "@/components/chat/chat-room";

export const Route = createFileRoute("/_league/chat_/$threadId")({
  head: () => ({
    meta: [
      { title: "Messages — BB Sports" },
      { name: "description", content: "A private conversation with friends." },
      { property: "og:title", content: "Messages — BB Sports" },
      { property: "og:description", content: "Private messaging between friends." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ThreadPage,
});

function ThreadPage() {
  const { threadId } = Route.useParams();
  const { user, profile } = useAuth();
  const { activeLeagueId } = useActiveLeague();
  const myTeam = useMyLeagueTeam();
  const [title, setTitle] = useState("Messages");
  const [subtitle, setSubtitle] = useState("Private conversation");
  const [others, setOthers] = useState<Person[]>([]);

  useEffect(() => {
    if (!user) return;
    void markRoomSeen(user.id, `dm:${threadId}`);
    void (async () => {
      const thread = await loadThread(threadId);
      if (!thread) return;
      const ids =
        thread.kind === "group"
          ? await loadThreadMembers(threadId)
          : [thread.user_low, thread.user_high].filter((id): id is string => Boolean(id));
      const people = await loadPeople(ids.filter((id) => id !== user.id));
      const list = [...people.values()];
      setOthers(list);
      if (thread.kind === "group") {
        setTitle(thread.name || "Group chat");
        setSubtitle(`${list.length + 1} people`);
      } else {
        setTitle(list[0]?.name ?? "Direct message");
        setSubtitle(list[0]?.username ? `@${list[0].username}` : "Private conversation");
      }
    })();
  }, [user, threadId]);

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

  const members = useMemo(
    () => others.map((p) => ({ userId: p.userId, name: p.name, teamName: "" })),
    [others],
  );

  return (
    <ChatRoomView
      room={{ kind: "dm", threadId }}
      me={me}
      members={members}
      leagueId={activeLeagueId}
      canDeleteAny={false}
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
            {others.length === 1 && others[0] ? <Link to="/people/$userId" params={{ userId: others[0].userId }} className="truncate font-display text-xl uppercase leading-none hover:text-primary">{title}</Link> : <h1 className="truncate font-display text-xl uppercase leading-none">{title}</h1>}
            <p className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">{subtitle}</p>
          </div>
        </div>
      }
    />
  );
}
