import type { ReactNode } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { WorldToggle } from "./world-toggle";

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
  backSearch?: { sport: string; date?: string | undefined } | undefined;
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
      search: { sport: backSearch?.sport ?? "nfl", date: backSearch?.date, tab: "scores" } as never,
    });
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <header className="sticky top-0 z-20 shrink-0 border-b border-border/70 bg-background/95 pt-[var(--safe-top)] backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-center px-3 pt-1.5">
          <WorldToggle />
        </div>
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-3 py-1.5">
          {back && (
            <button
              type="button"
              onClick={goBack}
              aria-label="Back"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground active:bg-surface-2"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-[17px] uppercase leading-tight">{title}</h1>
            {subtitle && <p className="truncate text-[11px] text-muted-foreground">{subtitle}</p>}
          </div>
        </div>
      </header>

      <main className="mx-auto box-border w-full min-w-0 max-w-full flex-1 overflow-x-hidden px-3 pb-[max(2rem,var(--safe-bottom))] pt-2 sm:max-w-3xl">
        {children}
      </main>
    </div>
  );
}
