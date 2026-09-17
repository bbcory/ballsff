import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { bbTier, bbTone } from "@/lib/bb-score";
import { topGradesQuery } from "@/lib/bb-score-queries";
import type { SportKey } from "@/lib/sports-config";
import { FeedSection, ViewAllLabel } from "@/components/live/live-feed-ui";
import { BBScoreInfo } from "@/components/live/bb-score-info";

/** The day's best graded performances. */
export function TopGrades({ sport, date }: { sport: SportKey; date: string }) {
  const grades = useQuery(topGradesQuery(sport, date));
  const rows = (grades.data?.grades ?? []).slice(0, 5);

  return (
    <FeedSection
      title={<span className="flex items-center gap-0.5">Today&apos;s Top 5 BB Scores <BBScoreInfo /></span>}
      action={
        <Link to="/live/grades" search={{ sport, date } as never}>
          <ViewAllLabel>See all</ViewAllLabel>
        </Link>
      }
    >
      {rows.length === 0 ? (
        <p className="border-y border-border/60 py-2.5 text-[12px] text-muted-foreground">
          BB Scores appear here once today&apos;s games get underway.
        </p>
      ) : (
        <div className="grid grid-cols-2 border-y border-border/60">
          {rows.map((row, index) => (
          <div
            key={row.athleteId}
            className="flex min-w-0 items-center justify-between gap-2 border-b border-border/50 px-2 py-1.5 odd:border-r"
          >
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="w-3 shrink-0 text-[10px] tabular-nums text-muted-foreground">{index + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{row.name}</span>
              <span className="block truncate text-[10px] uppercase tracking-wide text-muted-foreground">
                {row.team} {row.position ? `· ${row.position}` : ""} {row.headline ? `· ${row.headline}` : ""}
              </span>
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
      )}
    </FeedSection>
  );
}
