import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Target } from "lucide-react";
import { toast } from "sonner";

import { accuracyPublishedQuery, projectionAccuracyQuery, SOURCE_LABELS } from "@/lib/projection-accuracy-queries";
import { runProjectionAccuracy, setAccuracyPublished } from "@/lib/projection-accuracy.functions";
import { Button } from "@/components/ui/button";

/** Owner-only: how close our projections land next to Sleeper and ESPN. */
export function ProjectionAccuracyPanel() {
  const queryClient = useQueryClient();
  const run = useServerFn(runProjectionAccuracy);
  const publish = useServerFn(setAccuracyPublished);
  const [busy, setBusy] = useState(false);

  const { data } = useQuery(projectionAccuracyQuery);
  const { data: published = false } = useQuery(accuracyPublishedQuery);

  const summary = data?.summary ?? null;
  const totals = summary?.season_totals ?? [];

  async function compare() {
    setBusy(true);
    try {
      const result = await run({ data: {} });
      toast.success(
        result.weeksScored.length
          ? `Scored ${result.weeksScored.length} week${result.weeksScored.length === 1 ? "" : "s"}.`
          : "No finished weeks to score yet.",
      );
      if (!result.espnAvailable) toast.message("ESPN's numbers didn't come through this time.");
      await queryClient.invalidateQueries({ queryKey: ["projection-accuracy"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not run the comparison.");
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish() {
    setBusy(true);
    try {
      await publish({ data: { enabled: !published } });
      await queryClient.invalidateQueries({ queryKey: ["site-settings"] });
      toast.success(!published ? "Members can see it now." : "Hidden from members.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel space-y-3 p-4">
      <div className="flex items-center gap-2">
        <Target className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-bold">Projection accuracy</h2>
      </div>
      <p className="text-xs text-muted-foreground">
        Scores our projections against Sleeper and ESPN on the same players. A week that still has games left
        is scored too and marked in progress, so you can check yesterday's games without waiting for Monday night.
      </p>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={compare} disabled={busy}>
          {busy ? "Working…" : "Run comparison"}
        </Button>
        <Button size="sm" variant={published ? "default" : "outline"} onClick={togglePublish} disabled={busy}>
          {published ? "Published to leagues" : "Publish to leagues"}
        </Button>
      </div>

      {totals.length > 0 ? (
        <div className="space-y-2">
          {totals.map((t, i) => (
            <div
              key={t.source}
              className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 ${
                i === 0 ? "border-primary/50 bg-primary/5" : "border-border bg-surface-2"
              }`}
            >
              <span className="text-sm font-semibold">
                {SOURCE_LABELS[t.source] ?? t.source}
                {i === 0 && <span className="ml-2 text-[10px] uppercase text-primary">closest</span>}
              </span>
              <span className="num text-right text-xs text-muted-foreground">
                miss {t.mae} pts · within 3 {t.hitRate3}% · best in {t.weeksWon}/{t.weeksScored} wk
              </span>
            </div>
          ))}
          {summary?.weeks.length ? (
            <div className="divide-y divide-border rounded-lg border border-border">
              {summary.weeks.map((w) => (
                <div key={w.week} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                  <span className="font-semibold">
                    Week {w.week}
                    {w.partial && <span className="ml-1.5 text-[10px] uppercase text-amber-400">in progress</span>}
                  </span>
                  <span className="num text-right text-muted-foreground">
                    {w.rows.map((r) => `${SOURCE_LABELS[r.source] ?? r.source} ${r.mae}`).join(" · ")}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          <p className="text-[11px] text-muted-foreground">
            Average miss per player in PPR points, lower is better. Sample: startable players every source projected.
            Weeks still in progress are listed but left out of the season averages.
          </p>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No comparison yet — run one to see the numbers.</p>
      )}
    </div>
  );
}
