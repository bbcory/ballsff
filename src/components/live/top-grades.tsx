import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";

import { bbTier, bbTone } from "@/lib/bb-score";
import { topGradesQuery } from "@/lib/bb-score-queries";
import type { SportKey } from "@/lib/sports-config";

/** The day's best graded performances. */
export function TopGrades({ sport, date }: { sport: SportKey; date: string }) {
  const grades = useQuery(topGradesQuery(sport, date));
  const rows = (grades.data?.grades ?? []).slice(0, 6);
  if (rows.length === 0) return null;

  return (
    <section className="panel p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
          <Sparkles className="h-3.5 w-3.5" /> Top BB Scores
        </p>
        <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Today</span>
      </div>
      <div className="space-y-1.5">
        {rows.map((row) => (
          <div
            key={row.athleteId}
            className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{row.name}</span>
              <span className="block truncate text-[10px] uppercase tracking-wide text-muted-foreground">
                {row.team} {row.position ? `· ${row.position}` : ""} {row.headline ? `· ${row.headline}` : ""}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span
                className={`inline-block rounded-md border px-1.5 py-0.5 text-sm font-bold tabular-nums ${bbTone(row.score)}`}
              >
                {row.score}
              </span>
              <span className="mt-0.5 block text-[10px] text-muted-foreground">{bbTier(row.score)}</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
