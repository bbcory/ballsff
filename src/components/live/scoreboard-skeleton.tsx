/**
 * Loading placeholders shaped like the real Scores board and matchup page,
 * so nothing reflows when the data lands. Premium only; callers keep the
 * classic gray grid in the fallback.
 */
import type { ReactNode } from "react";

import { useDesignMode } from "@/components/design-mode";

const Bar = ({ className = "" }: { className?: string }) => <div className={`animate-pulse rounded-md ${className}`} />;

function GameRowSkeleton() {
  return (
    <div className="flex items-stretch gap-3 px-3.5 py-2.5">
      <div className="min-w-0 flex-1 space-y-2">
        {[0, 1].map((i) => (
          <div key={i} className="flex h-8 items-center gap-2.5">
            <Bar className="h-[26px] w-[26px] rounded-[28%]" />
            <Bar className="h-3.5 w-12" />
            <Bar className="ml-auto h-3 w-8" />
            <Bar className="h-6 w-9" />
          </div>
        ))}
      </div>
      <div className="w-[92px] shrink-0 space-y-1.5 border-l border-border/60 pl-3 pt-1"><Bar className="h-3 w-14" /><Bar className="h-2.5 w-16" /></div>
    </div>
  );
}

export function ScoreboardSkeleton({ fallback }: { fallback?: ReactNode }) {
  const premium = useDesignMode() === "premium";
  if (!premium) return <>{fallback ?? null}</>;
  return (
    <div aria-busy="true" aria-label="Loading scores">
      <div className="panel mb-3 p-4">
        <div className="flex items-center justify-between"><Bar className="h-3 w-24" /><Bar className="h-3 w-12" /></div>
        <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="flex flex-col items-center gap-2"><Bar className="h-[52px] w-[52px] rounded-[28%]" /><Bar className="h-3 w-14" /></div>
          <div className="flex items-center gap-3 px-1"><Bar className="h-12 w-12" /><span className="h-9 w-px bg-border" /><Bar className="h-12 w-12" /></div>
          <div className="flex flex-col items-center gap-2"><Bar className="h-[52px] w-[52px] rounded-[28%]" /><Bar className="h-3 w-14" /></div>
        </div>
        <Bar className="mt-3 h-14 w-full rounded-xl" />
        <Bar className="mt-2.5 h-3 w-3/4" />
        <Bar className="mt-2.5 h-1.5 w-full rounded-full" />
      </div>
      <Bar className="mb-2 ml-1 h-3 w-24" />
      <div className="panel divide-y divide-border/60 overflow-hidden p-0">{[0, 1, 2, 3].map((i) => <GameRowSkeleton key={i} />)}</div>
    </div>
  );
}

export function MatchupSkeleton({ fallback }: { fallback?: ReactNode }) {
  const premium = useDesignMode() === "premium";
  if (!premium) return <>{fallback ?? null}</>;
  return (
    <div aria-busy="true" aria-label="Loading matchup">
      <div className="panel mb-3 p-3.5">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div><div className="flex items-center gap-1.5"><Bar className="h-[22px] w-[22px] rounded-full" /><Bar className="h-3 w-20" /></div><Bar className="mt-2 h-10 w-24" /><Bar className="mt-1.5 h-2.5 w-16" /></div>
          <Bar className="h-3 w-5" />
          <div className="flex flex-col items-end"><div className="flex items-center gap-1.5"><Bar className="h-3 w-20" /><Bar className="h-[22px] w-[22px] rounded-full" /></div><Bar className="mt-2 h-10 w-24" /><Bar className="mt-1.5 h-2.5 w-16" /></div>
        </div>
        <Bar className="mt-3 h-1.5 w-full rounded-full" />
      </div>
      <div className="panel overflow-hidden">
        <div className="border-b border-border px-3 py-2"><Bar className="h-3 w-16" /></div>
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="grid h-12 grid-cols-[minmax(0,1fr)_2rem_minmax(0,1fr)] items-center gap-1 border-b border-border/50 px-1.5 last:border-0">
            <div className="flex items-center gap-1.5"><Bar className="h-[26px] w-[26px] rounded-full" /><div className="flex-1 space-y-1"><Bar className="h-2.5 w-20" /><Bar className="h-2 w-14" /></div><Bar className="h-4 w-8" /></div>
            <Bar className="mx-auto h-4 w-6" />
            <div className="flex flex-row-reverse items-center gap-1.5"><Bar className="h-[26px] w-[26px] rounded-full" /><div className="flex flex-1 flex-col items-end space-y-1"><Bar className="h-2.5 w-20" /><Bar className="h-2 w-14" /></div><Bar className="h-4 w-8" /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** One play card's shape: team rail, face, headline, meta line. */
function PlayRowSkeleton({ wide }: { wide?: boolean }) {
  return (
    <li className="border-b border-l-[3px] border-border/60 border-l-border bg-surface-2/25">
      <div className="flex items-center gap-2 border-b border-border/40 px-2.5 py-1.5"><Bar className="h-2.5 w-10 bg-muted" /><Bar className="h-2.5 w-14 bg-muted" /><Bar className="ml-auto h-2.5 w-8 bg-muted" /></div>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5 px-2.5 py-2.5">
        <Bar className="h-11 w-11 rounded-full bg-muted" />
        <div className="min-w-0 space-y-2 pt-0.5">
          <Bar className={`h-4 bg-muted ${wide ? "w-4/5" : "w-3/5"}`} />
          <Bar className="h-3 w-2/5 bg-muted" />
        </div>
      </div>
    </li>
  );
}

/**
 * Shown in the live feed's place while the first plays are on their way.
 * Shaped like real play cards so the list fills in rather than appears.
 */
export function PlayFeedSkeleton({ fallback }: { fallback?: ReactNode }) {
  const premium = useDesignMode() === "premium";
  if (!premium) return <>{fallback ?? null}</>;
  return (
    <ol aria-busy="true" aria-label="Loading plays" className="overflow-hidden rounded-xl border border-border">
      <PlayRowSkeleton wide />
      <PlayRowSkeleton />
      <PlayRowSkeleton wide />
    </ol>
  );
}
