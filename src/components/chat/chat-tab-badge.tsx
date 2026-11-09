import { useRouterState } from "@tanstack/react-router";

import { useActiveLeague } from "@/lib/active-league";
import { useAuth } from "@/lib/auth";
import { formatUnread, useUnreadChat } from "@/lib/chat-unread";

/**
 * Unread pill on the Chats icon: unread league and direct messages only.
 * Friend requests and follows live in the Inbox icon next to it.
 */
export function ChatTabBadge() {
  const { user } = useAuth();
  const { activeLeagueId } = useActiveLeague();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // Only an open league room counts as reading it — not the Chats list.
  const viewingLeagueRoom = Boolean(activeLeagueId) && pathname === `/chat/league/${activeLeagueId}`;
  const unread = useUnreadChat(user?.id ?? null, activeLeagueId, viewingLeagueRoom);
  const total = unread.total;

  if (total <= 0) return null;
  return (
    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold leading-none text-primary-foreground">
      {formatUnread(total)}
    </span>
  );
}
