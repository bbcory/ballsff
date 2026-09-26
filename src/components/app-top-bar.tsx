import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Bell, MessageCircle, Settings2, User as UserIcon } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { UserAvatar } from "@/components/league/identity";
import { WorldToggle } from "@/components/live/world-toggle";
import { ChatTabBadge } from "@/components/chat/chat-tab-badge";
import { OnlinePill } from "@/components/league/online-pill";
import { PointsPill } from "@/components/points-pill";

/**
 * The one header shared by Fantasy, Scores and Predict: world switcher, a
 * middle slot (league picker or page title), then chat, alerts, you, settings.
 */
export function AppTopBar({
  middle,
  title,
  subtitle,
  onBack,
  backTo,
  notificationsTo,
  settingsTo,
}: {
  middle?: ReactNode;
  title?: string;
  subtitle?: string | undefined;
  onBack?: (() => void) | undefined;
  backTo?: string | undefined;
  notificationsTo: string;
  settingsTo: string;
}) {
  const { user, profile } = useAuth();
  const icon =
    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground";

  return (
    <header className="shrink-0 border-b border-border bg-background/95 pt-[var(--safe-top)] backdrop-blur-md">
      <div className="mx-auto flex h-13 max-w-6xl items-center gap-1.5 px-3 py-2">
        {(onBack || backTo) &&
          (onBack ? (
            <button type="button" onClick={onBack} aria-label="Back" className={icon}>
              <ArrowLeft className="h-4 w-4" />
            </button>
          ) : (
            <Link to={backTo!} aria-label="Back" className={icon}>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          ))}

        <WorldToggle compact />

        <div className="min-w-0 flex-1">
          {middle ?? (
            <>
              <h1 className="truncate font-display text-[15px] uppercase leading-tight">{title}</h1>
              {subtitle && <p className="truncate text-[10px] leading-tight text-muted-foreground">{subtitle}</p>}
            </>
          )}
        </div>

        {user ? (
          <div className="flex shrink-0 items-center gap-1">
            <OnlinePill />
            <PointsPill />
            <Link to="/chat" aria-label="Chat" className={`relative ${icon}`} activeProps={{ className: "border-primary/50 text-primary" }}>
              <MessageCircle className="h-4 w-4" />
              <ChatTabBadge />
            </Link>
            <Link
              to={notificationsTo}
              aria-label="Notifications"
              className={icon}
              activeProps={{ className: "border-primary/50 text-primary" }}
            >
              <Bell className="h-4 w-4" />
            </Link>
            <Link to="/profile" aria-label="Your profile" className={icon}>
              {profile ? (
                <UserAvatar
                  name={profile.display_name || profile.username || "You"}
                  path={profile.avatar_path}
                  size={24}
                />
              ) : (
                <UserIcon className="h-4 w-4" />
              )}
            </Link>
            <Link
              to={settingsTo}
              aria-label="Settings"
              className={icon}
              activeProps={{ className: "border-primary/50 text-primary" }}
            >
              <Settings2 className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <Link
            to="/login"
            className="flex h-8 shrink-0 items-center rounded-md border border-border px-2.5 text-[11px] font-semibold uppercase tracking-wide text-primary"
          >
            Sign in
          </Link>
        )}
      </div>
    </header>
  );
}
