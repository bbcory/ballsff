import { Link, useRouterState } from "@tanstack/react-router";

import { usePredictEnabled } from "@/lib/predict-flag";

/** Switches between the fantasy side, the live scores side and Predict. */
export function WorldToggle({ compact = false }: { compact?: boolean }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const scores = pathname.startsWith("/live");
  const predict = pathname.startsWith("/predict");
  const fantasy = !scores && !predict;
  const showPredict = usePredictEnabled();

  const base = `flex items-center rounded-md font-semibold uppercase transition-colors ${
    compact ? "h-6 px-2 text-[9px] tracking-tight" : "h-6 px-2.5 text-[10px]"
  }`;
  const on = "bg-primary text-primary-foreground";
  const off = "text-muted-foreground";

  return (
    <div className="flex shrink-0 items-center gap-0.5 rounded-md border border-border/70 bg-surface-2 p-0.5">
      <Link to="/" className={`${base} ${fantasy ? on : off}`}>
        Fantasy
      </Link>
      <Link
        to="/live"
        search={{ sport: "nfl" as const, date: undefined, tab: "scores" as const }}
        className={`${base} ${scores ? on : off}`}
      >
        Scores
      </Link>
      {showPredict && (
        <Link to="/predict" className={`${base} ${predict ? on : off}`}>
          Predict
        </Link>
      )}
    </div>
  );
}
