import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, Bell, Settings, User } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { UserAvatar } from "@/components/league/identity";
import { OnlinePill } from "@/components/league/online-pill";
import { WorldToggle } from "@/components/live/world-toggle";
import { BadgeReveal } from "./badge-bits";

const TABS = [
  { to: "/predict", label: "Board" },
  { to: "/predict/mini", label: "Games" },
  { to: "/predict/picks", label: "My picks" },
  { to: "/predict/leaders", label: "Boards" },
  { to: "/predict/shop", label: "Shop" },
] as const;

/** Frame for the Predict side of the app. */
export function PredictShell({
  title,
  subtitle,
  back,
  children,
}: {
  title: string;
  subtitle?: string | undefined;
  back?: string | undefined;
  children: ReactNode;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user, profile } = useAuth();

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <header className="sticky top-0 z-20 shrink-0 border-b border-border/70 bg-background/95 pt-[var(--safe-top)] backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-center px-3 pt-1.5">
          <WorldToggle />
        </div>
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-3 py-1.5">
          {back && (
            <Link
              to={back}
              aria-label="Back"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground active:bg-surface-2"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-[17px] uppercase leading-tight">{title}</h1>
            {subtitle && <p className="truncate text-[11px] text-muted-foreground">{subtitle}</p>}
          </div>
          {user && (
            <div className="flex shrink-0 items-center gap-0.5">
              <OnlinePill />
              <Link
                to="/live/settings/notifications"
                aria-label="Notifications"
                className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground active:bg-surface-2"
              >
                <Bell className="h-4 w-4" />
              </Link>
              <Link to="/profile" aria-label="Your profile" className="flex h-8 w-8 items-center justify-center">
                {profile ? (
                  <UserAvatar
                    name={profile.display_name ?? profile.username ?? "You"}
                    path={profile.avatar_path}
                    size={26}
                  />
                ) : (
                  <User className="h-4 w-4 text-muted-foreground" />
                )}
              </Link>
              <Link
                to="/live/settings"
                aria-label="Settings"
                className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground active:bg-surface-2"
              >
                <Settings className="h-4 w-4" />
              </Link>
            </div>
          )}
        </div>
        <nav className="mx-auto flex max-w-3xl gap-1 overflow-x-auto px-3 pb-1.5">
          {TABS.map((t) => {
            const on = t.to === "/predict" ? pathname === "/predict" : pathname.startsWith(t.to);
            return (
              <Link
                key={t.to}
                to={t.to}
                className={`flex h-7 shrink-0 items-center rounded-md px-3 text-[11px] font-semibold uppercase ${
                  on ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
                }`}
              >
                {t.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto box-border w-full min-w-0 max-w-full flex-1 overflow-x-hidden px-3 pb-[max(2rem,var(--safe-bottom))] pt-2 sm:max-w-3xl">
        {children}
      </main>
      <BadgeReveal />
    </div>
  );
}

/** Shown on Predict screens when nobody is signed in. */
export function PredictSignedOut() {
  return (
    <div className="rounded-xl border border-border/70 bg-surface-2 p-4 text-center">
      <p className="font-display text-lg uppercase">Sign in to play</p>
      <p className="mt-1 text-[12px] text-muted-foreground">
        Predict tracks your points, streaks and badges on your account.
      </p>
      <Link
        to="/login"
        className="mt-3 inline-flex h-10 items-center rounded-md bg-primary px-5 text-[13px] font-semibold text-primary-foreground"
      >
        Sign in
      </Link>
    </div>
  );
}
