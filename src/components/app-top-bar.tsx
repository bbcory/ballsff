import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, MessageCircle, Settings2, User as UserIcon } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { UserAvatar } from "@/components/league/identity";
import { WorldToggle } from "@/components/live/world-toggle";
import { ChatTabBadge } from "@/components/chat/chat-tab-badge";
import { OnlinePill } from "@/components/league/online-pill";

/**
 * The one header shared by every section: top row = back, optional picker
 * (or brand), chat, settings, you; second row = even section tabs.
 * title/subtitle are accepted for callers but intentionally not shown.
 */
export function AppTopBar({
  middle,
  title,
  subtitle,
  onBack,
  backTo,
  settingsTo,
}: {
  middle?: ReactNode;
  title?: string;
  subtitle?: string | undefined;
  onBack?: (() => void) | undefined;
  backTo?: string | undefined;
  settingsTo: string;
}) {
  void title; void subtitle;
  const { user, profile } = useAuth();
  const icon =
    "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground";

  return (
    <header className="shrink-0 border-b border-border bg-background/95 pt-[var(--safe-top)] backdrop-blur-md">
      <div className="mx-auto flex h-12 max-w-6xl items-center gap-2 px-3">
        {(onBack || backTo) &&
          (onBack ? (
            <button type="button" onClick={onBack} aria-label="Back" className={icon}>
              <ArrowLeft className="h-4 w-4" />
            </button>
          ) : (
            <Link to={backTo ?? "/start"} aria-label="Back" className={icon}>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          ))}
        <div className="min-w-0 flex-1">
          {middle ?? <Link to="/start" aria-label="Home" className="font-display text-lg uppercase leading-none tracking-tight">BB <span className="text-primary">Sports</span></Link>}
        </div>
        {user ? (
          <div className="flex shrink-0 items-center gap-1.5">
            <OnlinePill />
            <Link to="/chat" aria-label="People and messages" className={`relative ${icon}`} activeProps={{ className: "border-primary/50 text-primary" }}>
              <MessageCircle className="h-4 w-4" />
              <ChatTabBadge />
            </Link>
            <Link to={settingsTo} aria-label="Settings" className={icon} activeProps={{ className: "border-primary/50 text-primary" }}>
              <Settings2 className="h-4 w-4" />
            </Link>
            <Link to="/profile" aria-label="Your profile" className={`${icon} overflow-hidden`}>
              {profile ? <UserAvatar name={profile.display_name || profile.username || "You"} path={profile.avatar_path} size={30} /> : <UserIcon className="h-4 w-4" />}
            </Link>
          </div>
        ) : (
          <Link to="/login" className="flex h-9 shrink-0 items-center rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground">Sign in</Link>
        )}
      </div>
      <div className="mx-auto max-w-6xl px-2 pb-1.5">
        <WorldToggle />
      </div>
    </header>
  );
}
