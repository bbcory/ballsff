import { useRouterState } from "@tanstack/react-router";

import { useActiveLeague } from "@/lib/active-league";
import { useAuth } from "@/lib/auth";
import { formatUnread, useUnreadChat } from "@/lib/chat-unread";

/** Unread pill on the Chat tab; brighter when someone @mentioned you or sent a DM. */
export function ChatTabBadge() {
  const { user } = useAuth();
  const { activeLeagueId } = useActiveLeague();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const unread = useUnreadChat(user?.id ?? null, activeLeagueId, pathname === "/chat");

  if (unread.total <= 0) return null;
  return (
    <span
      className={`absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold leading-none ${
        unread.mention ? "bg-emerald-500 text-black" : "bg-primary text-primary-foreground"
      }`}
    >
      {formatUnread(unread.total)}
    </span>
  );
}
