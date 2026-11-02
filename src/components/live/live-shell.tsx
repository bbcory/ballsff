import type { ReactNode } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";

import { AppTopBar } from "@/components/app-top-bar";
import { smartBack } from "@/lib/nav-history";

/** Frame for the public Live Scores area. Works signed out. */
export function LiveShell({
  title,
  subtitle,
  back,
  backSearch,
  children,
}: {
  title: string;
  subtitle?: string | undefined;
  back?: boolean;
  backSearch?: { sport: string; competition?: string | undefined; date?: string | undefined } | undefined;
  /** Kept for callers; the shared top bar always shows the account controls. */
  controls?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const navigate = useNavigate();

  const goBack = () => {
    // Step back through history when we can (e.g. game → team → scores),
    // otherwise land on the live scores home for this sport.
    const idx = (router.state.location.state as { __TSR_index?: number }).__TSR_index ?? 0;
    if (idx > 0) {
      router.history.back();
      return;
    }
    void navigate({
      to: "/live",
      search: { sport: backSearch?.sport ?? "nfl", competition: backSearch?.competition, date: backSearch?.date, tab: "scores" } as never,
    });
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <div className="sticky top-0 z-40">
        <AppTopBar
          title={title}
          subtitle={subtitle}
          onBack={back ? goBack : undefined}
          settingsTo="/live/settings"
        />
      </div>

      <main className="mx-auto box-border w-full min-w-0 max-w-full flex-1 overflow-x-clip px-3 pb-[max(2rem,var(--safe-bottom))] pt-2 sm:max-w-3xl">
        {children}
      </main>
    </div>
  );
}
