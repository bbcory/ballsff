import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { gradeBackfillQuery } from "@/lib/bb-leaders-queries";
import { controlGradeBackfill } from "@/lib/bb-leaders.functions";
import { Button } from "@/components/ui/button";

/** Owner-only: harvest historical BB Scores so the leaderboards have depth. */
export function GradeBackfillPanel() {
  const qc = useQueryClient();
  const status = useQuery(gradeBackfillQuery(true));
  const [note, setNote] = useState("");

  const run = useMutation({
    mutationFn: (action: "start" | "restart" | "pause" | "resume" | "run") =>
      controlGradeBackfill({ data: { action } }),
    onSuccess: (res, action) => {
      qc.setQueryData(["grade-backfill"], res);
      setNote(action === "run" ? "Processed a batch." : "Updated.");
    },
    onError: (err) => setNote(err instanceof Error ? err.message : "Something went wrong."),
  });

  const rows = status.data?.rows ?? [];
  const anyRunning = rows.some((r) => r.status === "running");

  return (
    <section className="rounded-xl border border-border bg-surface-2 p-3">
      <h3 className="text-sm font-semibold">BB Score history</h3>
      <p className="mt-0.5 text-[12px] text-muted-foreground">
        Grades the last three seasons of games so the leaderboards go back further. It works through
        the calendar a day at a time and can be paused at any point.
      </p>

      <div className="mt-2 space-y-1.5">
        {rows.map((r) => {
          const pct = Math.min(100, Math.round((r.daysDone / Math.max(1, r.daysTotal)) * 100));
          return (
            <div key={r.sport} className="rounded-md border border-border/60 bg-background/40 p-2">
              <div className="flex items-center justify-between text-[12px] font-semibold uppercase">
                <span>{r.sport}</span>
                <span className="text-muted-foreground">{r.status}</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded bg-border/60">
                <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {r.daysDone}/{r.daysTotal} days · {r.gamesDone} games · {r.graded} graded
                {r.cursor ? ` · at ${r.cursor}` : ""}
                {r.lastError ? ` · last issue: ${r.lastError}` : ""}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5">
        <Button size="sm" disabled={run.isPending} onClick={() => run.mutate("start")}>
          Start / resume
        </Button>
        <Button size="sm" variant="secondary" disabled={run.isPending} onClick={() => run.mutate("run")}>
          Run a batch now
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={run.isPending || !anyRunning}
          onClick={() => run.mutate("pause")}
        >
          Pause
        </Button>
        <Button size="sm" variant="ghost" disabled={run.isPending} onClick={() => run.mutate("restart")}>
          Start over
        </Button>
      </div>
      {note ? <p className="mt-1.5 text-[11px] text-muted-foreground">{note}</p> : null}
    </section>
  );
}
