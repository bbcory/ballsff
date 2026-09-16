import { Link, useRouterState } from "@tanstack/react-router";

/** Switches between the fantasy side of the app and the live scores side. */
export function WorldToggle() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const scores = pathname.startsWith("/live");

  const base =
    "flex h-7 items-center rounded-full px-3 text-[11px] font-semibold uppercase tracking-wide transition-colors";

  return (
    <div className="flex items-center gap-0.5 rounded-full border border-border bg-surface-2 p-0.5">
      <Link
        to="/"
        className={`${base} ${scores ? "text-muted-foreground" : "bg-primary text-primary-foreground"}`}
      >
        Fantasy
      </Link>
      <Link
        to="/live"
        search={{ sport: "nfl" as const, date: undefined, tab: "scores" as const }}
        className={`${base} ${scores ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
      >
        Scores
      </Link>
    </div>
  );
}
