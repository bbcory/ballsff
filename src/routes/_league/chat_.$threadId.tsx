import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Users } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { useActiveLeague } from "@/lib/active-league";
import { markRoomSeen } from "@/lib/chat-unread";
import { loadThread, loadThreadMembers } from "@/lib/chat-threads";
import { loadPeople, type Person } from "@/lib/friends";
import { useMyLeagueTeam } from "@/lib/league-hooks";
import { ChatRoomView } from "@/components/chat/chat-room";
import { UserAvatar } from "@/components/league/identity";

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
  const [kind, setKind] = useState<"dm" | "group">("dm");
  const [groupName, setGroupName] = useState("Group chat");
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
      setOthers([...people.values()]);
      setKind(thread.kind === "group" ? "group" : "dm");
      if (thread.kind === "group") setGroupName(thread.name || "Group chat");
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

  const other = kind === "dm" ? others[0] : undefined;
  const title = kind === "group" ? groupName : (other?.name ?? "Messages");
  const subtitle =
    kind === "group"
      ? others.length
        ? `You, ${others.slice(0, 3).map((p) => p.name.split(" ")[0]).join(", ")}${others.length > 3 ? ` +${others.length - 3}` : ""}`
        : "Group chat"
      : other?.username
        ? `@${other.username}`
        : "";

  return (
    <ChatRoomView
      room={{ kind: "dm", threadId }}
      me={me}
      members={members}
      leagueId={activeLeagueId}
      canDeleteAny={false}
      variant={kind}
      title={title}
      subtitle={subtitle}
      profileUserId={other?.userId ?? null}
      avatar={
        kind === "group" ? (
          <span className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-primary/15 text-primary">
            <Users className="h-[18px] w-[18px]" />
          </span>
        ) : (
          <UserAvatar name={title} path={other?.avatarPath ?? null} size={38} />
        )
      }
    />
  );
}
