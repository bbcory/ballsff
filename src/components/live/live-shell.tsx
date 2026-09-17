import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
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
  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <header className="sticky top-0 z-20 shrink-0 border-b border-border bg-background pt-[var(--safe-top)]">
        <div className="mx-auto flex max-w-3xl items-center justify-center px-4 pt-2">
          <WorldToggle />
        </div>
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-2">
          {back && (
            <Link
              to="/live"
              search={{ sport: backSearch?.sport ?? "nfl", date: backSearch?.date, tab: "scores" } as never}
              aria-label="Back to scores"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-lg uppercase leading-tight">{title}</h1>
            {subtitle && <p className="truncate text-[11px] text-muted-foreground">{subtitle}</p>}
          </div>
        </div>
      </header>

      <main className="mx-auto box-border w-full min-w-0 max-w-full flex-1 overflow-x-hidden px-4 pb-[max(2rem,var(--safe-bottom))] pt-3 sm:max-w-3xl">
        {children}
      </main>
    </div>
  );
}
