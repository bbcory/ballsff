import { LineChart } from "lucide-react";

import type { WinChance } from "@/lib/win-probability";

/** Live win chance for a matchup, shown as a two-sided bar. */
export function WinBar({
  chance,
  mineLabel,
  themLabel,
  compact = false,
  onOpenHistory,
}: {
  chance: WinChance;
  mineLabel: string;
  themLabel: string;
  compact?: boolean;
  onOpenHistory?: () => void;
}) {
  const mine = chance.mine;
  const Wrapper = onOpenHistory ? "button" : "div";
  return (
    <Wrapper
      {...(onOpenHistory
        ? {
            type: "button" as const,
            onClick: (e: React.MouseEvent) => {
              e.stopPropagation();
              e.preventDefault();
              onOpenHistory();
            },
            "aria-label": "See how this matchup has moved",
          }
        : {})}
      className="w-full text-left"
    >
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0 flex-1 basis-0">
          <p className="font-display text-lg leading-none tabular-nums text-primary">{mine}%</p>
          <p className="mt-0.5 truncate text-[10px] uppercase tracking-widest text-muted-foreground">{mineLabel}</p>
        </div>
        <p className="flex shrink-0 items-center gap-1 whitespace-nowrap pb-0.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Win chance
          {onOpenHistory && <LineChart className="h-3 w-3 text-primary" />}
        </p>
        <div className="min-w-0 flex-1 basis-0 text-right">
          <p className="font-display text-lg leading-none tabular-nums text-muted-foreground">{chance.theirs}%</p>
          <p className="mt-0.5 truncate text-[10px] uppercase tracking-widest text-muted-foreground">{themLabel}</p>
        </div>
      </div>

      <div className="mt-1.5 flex h-2 w-full overflow-hidden rounded-full bg-surface-2">
        <span
          className="h-full rounded-l-full bg-primary transition-[width] duration-700 ease-out"
          style={{ width: `${mine}%` }}
        />
        <span className="h-full flex-1 rounded-r-full bg-muted-foreground/30" />
      </div>

      {!compact && (
        <p className="mt-1 text-center text-[11px] leading-tight text-muted-foreground">
          {chance.note}
          {!chance.decided && (
            <>
              {" "}
              Projected to finish{" "}
              <strong className={chance.margin >= 0 ? "text-success" : "text-destructive"}>
                {chance.margin >= 0 ? "+" : ""}
                {chance.margin.toFixed(1)}
              </strong>
              .
            </>
          )}
          {onOpenHistory && <span className="ml-1 text-primary">Tap for the timeline.</span>}
        </p>
      )}
    </Wrapper>
  );
}
