import { useQuery } from "@tanstack/react-query";

import { bbTier, bbTone } from "@/lib/bb-score";
import { gameGradesQuery } from "@/lib/bb-score-queries";
import type { SportKey } from "@/lib/sports-config";

/** Every player in this game, ranked by BB Score. */
export function GameGrades({ sport, gameId, live }: { sport: SportKey; gameId: string; live: boolean }) {
  const { data, isPending } = useQuery(gameGradesQuery(sport, gameId, live));
  const rows = data?.grades ?? [];

  if (isPending && rows.length === 0) {
    return (
      <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
        Grading this game…
      </p>
    );
  }
  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
        No grades yet. They appear once the game is underway.
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface-2">
      {rows.map((row, index) => (
        <div
          key={row.athleteId}
          className={`flex items-center gap-3 px-3 py-2 ${index > 0 ? "border-t border-border/60" : ""}`}
        >
          <span className="w-5 shrink-0 text-[11px] tabular-nums text-muted-foreground">{index + 1}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold">{row.name}</span>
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
      <p className="border-t border-border/60 px-3 py-2 text-[10px] text-muted-foreground">
        BB Score grades every performance on one 0-100 scale across all sports.
      </p>
    </div>
  );
}
