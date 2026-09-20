import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Brain, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { projectionLearningQuery } from "@/lib/projection-learning-queries";
import { revertProjectionLearning, runProjectionLearning } from "@/lib/projection-learning.functions";
import { Button } from "@/components/ui/button";

/** Owner-only: the engine teaching itself from weeks that already finished. */
export function ProjectionLearningPanel() {
  const queryClient = useQueryClient();
  const learn = useServerFn(runProjectionLearning);
  const revert = useServerFn(revertProjectionLearning);
  const [busy, setBusy] = useState(false);

  const { data } = useQuery(projectionLearningQuery);
  const history = data?.history ?? [];

  const byWeek = new Map<number, typeof history>();
  for (const row of history) {
    const list = byWeek.get(row.week) ?? [];
    list.push(row);
    byWeek.set(row.week, list);
  }
  const weeks = [...byWeek.entries()].sort((a, b) => b[0] - a[0]);

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["projection-learning"] }),
      queryClient.invalidateQueries({ queryKey: ["projection-accuracy"] }),
    ]);
  }

  async function run() {
    setBusy(true);
    try {
      const result = await learn({ data: {} });
      const improved = result.positions.filter((p) => p.accepted);
      toast.success(
        improved.length
          ? `Learned from ${result.weeksUsed.length} week${result.weeksUsed.length === 1 ? "" : "s"} — tightened ${improved
              .map((p) => p.position)
              .join(", ")}.`
          : "Nothing beat the current settings — left them alone.",
      );
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not run the learning pass.");
    } finally {
      setBusy(false);
    }
  }

  async function undo(season: number, week: number) {
    setBusy(true);
    try {
      await revert({ data: { season, week } });
      toast.success("Rolled that week's learning back out.");
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not roll that back.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel space-y-3 p-4">
      <div className="flex items-center gap-2">
        <Brain className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-bold">Engine learning</h2>
      </div>
      <p className="text-xs text-muted-foreground">
        Replays our own picks against finished weeks and keeps the settings that would have landed closer. A change only
        sticks if it actually helped.
      </p>

      <Button size="sm" onClick={run} disabled={busy}>
        {busy ? "Working…" : "Learn from finished weeks"}
      </Button>

      {weeks.length ? (
        <div className="space-y-2">
          {weeks.map(([week, rows]) => (
            <div key={week} className="rounded-lg border border-border bg-surface-2 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">Learned for week {week}</span>
                <button
                  type="button"
                  onClick={() => undo(rows[0]!.season, week)}
                  disabled={busy || !rows.some((r) => r.accepted)}
                  className="flex items-center gap-1 text-[11px] text-muted-foreground disabled:opacity-40"
                >
                  <RotateCcw className="h-3 w-3" />
                  Undo
                </button>
              </div>
              <div className="mt-2 space-y-1">
                {rows.map((r) => (
                  <div key={r.position} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold">{r.position}</span>
                    <span className="num text-muted-foreground">
                      miss {r.baselineMae ?? "–"} → {r.fittedMae ?? "–"} · {r.sampleSize} players
                      {r.accepted ? "" : " · not used"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Nothing learned yet. Run a pass once a week has finished and the engine starts tuning itself.
        </p>
      )}
    </div>
  );
}
