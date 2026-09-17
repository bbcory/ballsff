import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";

import { bbTier, bbTone } from "@/lib/bb-score";
import { topGradesQuery } from "@/lib/bb-score-queries";
import type { SportKey } from "@/lib/sports-config";
import { FeedSection } from "@/components/live/live-feed-ui";

/** The day's best graded performances. */
export function TopGrades({ sport, date }: { sport: SportKey; date: string }) {
  const grades = useQuery(topGradesQuery(sport, date));
  const rows = (grades.data?.grades ?? []).slice(0, 6);
  if (rows.length === 0) return null;

  return (
    <FeedSection title="Top BB Scores" action={<span className="text-muted-foreground">Today</span>}>
      <div className="grid grid-cols-2 border-y border-border/60">
        {rows.map((row) => (
          <div
            key={row.athleteId}
            className="flex min-w-0 items-center justify-between gap-2 border-b border-border/50 px-2 py-1.5 odd:border-r"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{row.name}</span>
              <span className="block truncate text-[10px] uppercase tracking-wide text-muted-foreground">
                {row.team} {row.position ? `· ${row.position}` : ""} {row.headline ? `· ${row.headline}` : ""}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span
                className={`inline-block rounded border px-1 py-0.5 text-[12px] font-bold tabular-nums ${bbTone(row.score)}`}
              >
                {row.score}
              </span>
              <span className="mt-0.5 block text-[10px] text-muted-foreground">{bbTier(row.score)}</span>
            </span>
          </div>
        ))}
      </div>
    </FeedSection>
  );
}
