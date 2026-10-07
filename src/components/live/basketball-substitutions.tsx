import { useState } from "react";
import { ChevronDown, ChevronUp, UsersRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { periodText, type SportKey } from "@/lib/sports-config";
import type { LivePlay } from "@/components/live/play-row";

function cleanSubstitution(text: string) {
  return text
    .replace(/^substitution[:\s-]*/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function BasketballSubstitutions({ sport, plays }: { sport: SportKey; plays: LivePlay[] }) {
  const [expanded, setExpanded] = useState(false);
  if (plays.length === 0) return null;

  const visible = expanded ? plays.slice(0, 8) : plays.slice(0, 2);
  const hiddenCount = Math.max(0, plays.length - visible.length);

  return (
    <section className="mb-2 overflow-hidden rounded-md border border-border/70 bg-surface-2/55" aria-label="Latest lineup changes">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-border/60 px-2.5 py-1.5">
        <UsersRound className="size-3.5 shrink-0 text-primary" aria-hidden />
        <h2 className="min-w-0 truncate text-[10px] font-bold uppercase text-foreground">Lineup changes</h2>
        {plays.length > 2 ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-6 shrink-0 text-muted-foreground"
            onClick={() => setExpanded((current) => !current)}
            aria-label={expanded ? "Collapse lineup changes" : `Show ${hiddenCount} more lineup changes`}
          >
            {expanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          </Button>
        ) : <span />}
      </div>
      <ol className="divide-y divide-border/50">
        {visible.map((play) => (
          <li key={play.sequence} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 px-2.5 py-1.5 text-[10px] leading-snug">
            <span className="shrink-0 font-semibold uppercase text-muted-foreground">
              {periodText(sport, play.period, play.periodLabel)} {play.clock}
            </span>
            <span className="min-w-0 break-words text-foreground/85">{cleanSubstitution(play.text) || "Substitution"}</span>
          </li>
        ))}
      </ol>
      {!expanded && hiddenCount > 0 ? (
        <Button type="button" variant="ghost" className="h-7 w-full rounded-none border-t border-border/50 px-2.5 text-[9px] font-semibold uppercase text-primary" onClick={() => setExpanded(true)}>
          {hiddenCount} more
        </Button>
      ) : null}
    </section>
  );
}