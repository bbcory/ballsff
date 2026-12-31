/** The top bar inside a franchise: the way back, the team, and home. */
import { Link } from "@tanstack/react-router";
import { ArrowLeft, House } from "lucide-react";

export function RebuildBar({ title, subtitle, onBack }: { title: string; subtitle?: string | undefined; onBack?: (() => void) | undefined }) {
  return (
    <header className="rx-head" data-down="1">
      <div>
        {onBack ? (
          <button type="button" onClick={onBack} aria-label="Back" className="rx-round">
            <ArrowLeft className="h-5 w-5" aria-hidden />
          </button>
        ) : (
          <span className="w-[2.6rem]" />
        )}
        <span className="min-w-0 flex-1 text-center leading-none">
          <span data-long={title.length > 14 ? "1" : undefined} className="block truncate font-display text-[1.3rem] leading-none">{title}</span>
          {subtitle && <span className="mt-1 block truncate text-[11px] text-muted-foreground">{subtitle}</span>}
        </span>
        <Link to="/rebuild" aria-label="Gameday home" className="rx-round">
          <House className="h-[1.15rem] w-[1.15rem]" aria-hidden />
        </Link>
      </div>
    </header>
  );
}
