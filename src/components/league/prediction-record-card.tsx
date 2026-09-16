import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { useAuth } from "@/lib/auth";
import { myAccuracyQuery } from "@/lib/predictions-queries";
import { isSportKey, sportConfig } from "@/lib/sports-config";
import { Button } from "@/components/ui/button";

/** The user's game-picking record, shown on their profile. */
export function PredictionRecordCard() {
  const { user } = useAuth();
  const { data } = useQuery(myAccuracyQuery(Boolean(user)));
  const rows = data?.rows ?? [];
  const overall = rows.find((r) => r.scope === "overall");
  const bySport = rows.filter((r) => r.scope !== "overall" && isSportKey(r.scope));

  return (
    <section className="panel mt-4 space-y-3 p-4">
      <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Picks record</h2>
      {!overall || overall.correct + overall.incorrect + overall.pending === 0 ? (
        <p className="text-xs text-muted-foreground">
          No picks yet. Call winners, spreads, totals and props on any game in Scores.
        </p>
      ) : (
        <>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-semibold tabular-nums">{overall.pct}%</span>
            <span className="text-xs text-muted-foreground">
              {overall.correct}-{overall.incorrect}
              {overall.pending ? ` · ${overall.pending} pending` : ""}
            </span>
          </div>
          {bySport.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {bySport.map((r) => (
                <div key={r.scope} className="rounded-lg border border-border bg-surface-2 p-2.5">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {sportConfig(r.scope as never).label}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold tabular-nums">
                    {r.pct}% <span className="text-[11px] font-normal text-muted-foreground">{r.correct}-{r.incorrect}</span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      <Button variant="outline" className="h-11 w-full" asChild>
        <Link to="/live/leaderboard">Prediction leaderboard</Link>
      </Button>
    </section>
  );
}
