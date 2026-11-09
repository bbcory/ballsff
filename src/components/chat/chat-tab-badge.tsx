import { useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getSocialInbox } from "@/lib/social.functions";

import { useActiveLeague } from "@/lib/active-league";
import { useAuth } from "@/lib/auth";
import { formatUnread, useUnreadChat } from "@/lib/chat-unread";

/** Unread pill on the Chat tab; brighter when someone @mentioned you or sent a DM. */
export function ChatTabBadge() {
  const { user } = useAuth();
  const { activeLeagueId } = useActiveLeague();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const unread = useUnreadChat(user?.id ?? null, activeLeagueId, pathname === "/chat");
  const inbox = useQuery({
    queryKey: ["social-inbox", user?.id],
    queryFn: () => getSocialInbox(),
    enabled: Boolean(user),
    refetchInterval: 180_000,
  });
  const total =
    unread.total +
    (inbox.data?.requests.length ?? 0) +
    (inbox.data?.events.filter((e) => e.kind === "follow" && !e.read_at).length ?? 0);

  if (total <= 0) return null;
  return (
    <span
      className={`absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold leading-none ${"bg-primary text-primary-foreground"}`}
    >
      {formatUnread(total)}
    </span>
  );
}
