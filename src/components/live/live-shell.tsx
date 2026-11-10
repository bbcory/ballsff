import type { ReactNode } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";

import { AppTopBar } from "@/components/app-top-bar";
import { smartBack } from "@/lib/nav-history";
import { PageTransition } from "@/components/page-transition";

/** Frame for the public Live Scores area. Works signed out. */
export function LiveShell({
  title,
  subtitle,
  back,
  backSearch,
  wide = false,
  children,
}: {
  title: string;
  subtitle?: string | undefined;
  back?: boolean;
  backSearch?: { sport: string; competition?: string | undefined; date?: string | undefined } | undefined;
  /** Kept for callers; the shared top bar always shows the account controls. */
  controls?: boolean;
  /** Computer only: use the full content width (screens with a side panel). */
  wide?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const navigate = useNavigate();

  const goBack = () =>
    // Back to the previous different screen (game → team → scores),
    // otherwise land on the live scores home for this sport.
    smartBack(router, () =>
      void navigate({
        to: "/live",
        search: { sport: backSearch?.sport ?? "nfl", competition: backSearch?.competition, date: backSearch?.date, tab: "scores" } as never,
      }),
    );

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

      <main className={`mx-auto box-border w-full min-w-0 max-w-full flex-1 overflow-x-clip px-3 [html[data-design=premium]_&]:px-4 pb-[max(2rem,var(--safe-bottom))] pt-2 sm:max-w-3xl ${wide ? "desk:max-w-6xl" : "desk:max-w-5xl"}`}>
        {/* No pull-to-refresh here: Scores screens are full of sideways swipes (sport chips,
            card carousels, stat comparisons) that a vertical pull gesture fights with. Live
            data already refreshes on its own. */}
        <PageTransition>{children}</PageTransition>
      </main>
    </div>
  );
}
