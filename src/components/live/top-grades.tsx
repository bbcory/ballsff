import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { bbTone } from "@/lib/bb-score";
import { topGradesQuery } from "@/lib/bb-score-queries";
import type { SportKey } from "@/lib/sports-config";
import { BBScoreInfo } from "@/components/live/bb-score-info";

/** Compact one-line strip of the day's best graded performances. */
export function TopGrades({ sport, date, hideTeams = [] }: { sport: SportKey; date: string; hideTeams?: string[] }) {
  const grades = useQuery(topGradesQuery(sport, date));
  // Spoiler shield: no grades from a game the viewer hid (rows carry a team, not a game).
  const rows = (grades.data?.grades ?? []).filter((r) => !hideTeams.includes(r.team)).slice(0, 5);

  if (rows.length === 0) return null;

  return (
    <div className="mb-2">
      <div className="mb-1 flex items-center gap-1">
        <span className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
          Top BB Scores
        </span>
        <BBScoreInfo />
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {rows.map((row, index) => (
          <Link
            key={row.athleteId}
            to="/live/grades"
            search={{ sport, date } as never}
            className="flex shrink-0 items-center gap-1.5 rounded-md border border-border/70 bg-surface-2/60 px-2 py-1"
          >
            <span className="text-[9px] tabular-nums text-muted-foreground">{index + 1}</span>
            <span className="max-w-[104px] truncate text-[11px] font-semibold">{row.name}</span>
            <span
              className={`rounded border px-1 text-[10px] font-bold tabular-nums ${bbTone(row.score)}`}
            >
              {row.score}
            </span>
          </Link>
        ))}
        <Link
          to="/live/grades"
          search={{ sport, date } as never}
          className="flex shrink-0 items-center rounded-md border border-border/70 bg-surface-2/60 px-2 py-1 text-[10px] font-semibold text-muted-foreground"
        >
          All
        </Link>
      </div>
    </div>
  );
}
