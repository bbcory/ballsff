import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Radio } from "lucide-react";

/** Frame for the public Live Scores Hub. Works signed out. */
export function LiveShell({
  title,
  subtitle,
  back,
  children,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <header className="sticky top-0 z-20 shrink-0 border-b border-border bg-background pt-[var(--safe-top)]">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-2.5">
          {back ? (
            <Link
              to="/live"
              aria-label="Back to scores"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
          ) : (
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface-2">
              <Radio className="h-4 w-4 text-primary" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-lg uppercase leading-tight">{title}</h1>
            {subtitle && <p className="truncate text-[11px] text-muted-foreground">{subtitle}</p>}
          </div>
          <Link
            to="/"
            className="rounded-full border border-border bg-surface-2 px-3 py-1.5 text-[11px] font-semibold uppercase text-muted-foreground"
          >
            Fantasy
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-[max(2rem,var(--safe-bottom))] pt-4">
        {children}
      </main>
    </div>
  );
}
