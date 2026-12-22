/**
 * The top bar everywhere in Rebuild. It isn't BB Sports' bar: inside a franchise it's the team, on
 * the front page it's the way back out.
 */
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronLeft } from "lucide-react";
import { HalfSwitch } from "@/components/gameday/parts";

const ICON = "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-foreground active:bg-surface-3";

export function RebuildBar({ title, subtitle, onBack, home = false }: { title: string; subtitle?: string | undefined; onBack?: (() => void) | undefined; /** The front page: "BB Sports" on the left instead of a back arrow. */ home?: boolean }) {
  return (
    <header data-app-bar className="border-b border-border bg-background/95 pt-[var(--safe-top)] backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-xl items-center gap-3 px-3 desk:max-w-4xl">
        {home ? (
          <Link to="/" className="-ml-1 flex h-10 items-center gap-0.5 pr-2 text-[13px] font-semibold text-muted-foreground active:text-foreground">
            <ChevronLeft className="h-4 w-4" aria-hidden />
            BB Sports
          </Link>
        ) : (
          onBack && (
            <button type="button" onClick={onBack} aria-label="Back" className={ICON}>
              <ArrowLeft className="h-4 w-4" />
            </button>
          )
        )}
        <div className="min-w-0 flex-1 leading-none">
          {!home && <span className="block truncate font-display text-xl leading-none">{title}</span>}
          {!home && subtitle && <span className="mt-1 block truncate text-[11px] text-muted-foreground">{subtitle}</span>}
        </div>
        {home && <HalfSwitch on="franchise" />}
        {!home && (
          <Link to="/rebuild" aria-label="Rebuild home" className="ra-mini shrink-0">
            <span aria-hidden className="ra-letter">
              <span className="ra-low">R</span>
              <span className="ra-top">R</span>
            </span>
          </Link>
        )}
      </div>
    </header>
  );
}
