import { useState } from "react";
import { Activity, Database, ShieldCheck, TrendingDown, TrendingUp } from "lucide-react";

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { gradeLabel, gradeTone } from "@/lib/grade-tone";
import type { MatchupGradeDetail } from "@/lib/matchup-grade.server";

export function MatchupGradeChip({
  detail,
  compact = true,
  interactive = true,
}: {
  detail: MatchupGradeDetail;
  compact?: boolean;
  /** Off inside the lineup editor, where the whole row is a move target. */
  interactive?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const trendUp = detail.recentScore > detail.seasonScore + 0.25;
  const trendDown = detail.recentScore < detail.seasonScore - 0.25;

  return (
    <>
      <span
        role={interactive ? "button" : undefined}
        tabIndex={interactive ? 0 : undefined}
        aria-label={interactive ? `Open ${detail.position} matchup grade details` : undefined}
        onClick={(event) => {
          if (!interactive) return;
          event.preventDefault();
          event.stopPropagation();
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (!interactive) return;
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          event.stopPropagation();
          setOpen(true);
        }}
        className={`inline-flex items-center justify-center rounded border font-bold tabular-nums ${interactive ? "cursor-pointer" : ""} ${compact ? "min-w-5 px-1 text-[10px]" : "min-w-9 px-2 py-1 text-sm"} ${gradeTone(detail.grade)}`}
      >
        {detail.grade}
      </span>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-[82vh] overflow-y-auto rounded-t-2xl px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          <SheetHeader className="pr-8 text-left">
            <SheetTitle>{detail.opponent} vs {detail.position}</SheetTitle>
            <p className="text-xs text-muted-foreground">Position-specific matchup difficulty</p>
          </SheetHeader>

          <div className="mt-4 grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3">
            <div className={`grid h-[4.5rem] place-items-center rounded-lg border ${gradeTone(detail.grade)}`}>
              <span className="text-3xl font-bold tabular-nums">{detail.grade}</span>
              <span className="-mt-3 text-[9px] font-bold uppercase">of 10</span>
            </div>
            <div className="min-w-0 self-center">
              <p className="text-lg font-semibold">{gradeLabel(detail.grade)}</p>
              <p className="text-sm text-muted-foreground">
                {detail.positionRank === 1 ? "Hardest" : `${ordinal(detail.positionRank)}-hardest`} defense against {detail.position}s
              </p>
              <p className="mt-1 text-xs text-muted-foreground">Confidence: <span className="font-semibold text-foreground">{detail.confidence}</span></p>
            </div>
          </div>

          <p className="mt-4 rounded-lg border border-border bg-surface-2 px-3 py-2.5 text-sm leading-relaxed">{detail.explanation}</p>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <Evidence label="Vs expectation" value={`${signed(detail.vsAverage)} pts`} icon={Activity} />
            <Evidence label="Recent trend" value={trendUp ? "Easier lately" : trendDown ? "Harder lately" : "Holding steady"} icon={trendUp ? TrendingUp : trendDown ? TrendingDown : Activity} />
            <Evidence label="Current season" value={detail.currentGames ? `${detail.currentGames} games` : "No finals yet"} icon={ShieldCheck} />
            <Evidence label="Prior season" value={`${detail.priorGames} games`} icon={Database} />
          </div>

          <div className="mt-3 space-y-1 border-t border-border pt-3 text-[11px] text-muted-foreground">
            <p>Completed through Week {detail.completedThroughWeek || "—"} · updated {new Date(detail.updatedAt).toLocaleString()}</p>
            <p>Model {detail.modelVersion} · {detail.stale ? "Source may be stale" : "Source verified"}</p>
            <p>Scale: 1 is easiest/green; 10 is hardest/red.</p>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function Evidence({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Activity }) {
  return <div className="rounded-lg border border-border bg-card p-2.5"><div className="flex items-center gap-1.5 text-[10px] uppercase text-muted-foreground"><Icon className="h-3 w-3" />{label}</div><p className="mt-1 text-sm font-semibold">{value}</p></div>;
}

function ordinal(value: number) {
  const suffix = value % 10 === 1 && value % 100 !== 11 ? "st" : value % 10 === 2 && value % 100 !== 12 ? "nd" : value % 10 === 3 && value % 100 !== 13 ? "rd" : "th";
  return `${value}${suffix}`;
}

function signed(value: number) {
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}`;
}