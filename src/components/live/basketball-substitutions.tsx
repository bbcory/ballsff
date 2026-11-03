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

  const latest = cleanSubstitution(plays[0]?.text ?? "") || "Substitution";

  return (
    <section className="mb-2 overflow-hidden rounded-md border border-border/70 bg-surface-2/55" aria-label="Latest lineup changes">
      <button
        type="button"
        className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-2.5 py-1.5 text-left"
        onClick={() => setExpanded((current) => !current)}
        aria-expanded={expanded}
        aria-label={expanded ? "Hide lineup changes" : `Show ${plays.length} lineup changes`}
      >
        <UsersRound className="size-3.5 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 truncate text-[10px] font-semibold uppercase text-foreground">
          Lineup changes <span className="font-normal normal-case text-muted-foreground">· {plays.length} · {latest}</span>
        </span>
        {expanded ? (
          <ChevronUp className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        ) : (
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        )}
      </button>
      {expanded ? (
        <ol className="max-h-40 divide-y divide-border/50 overflow-y-auto border-t border-border/60">
          {plays.map((play) => (
            <li key={play.sequence} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 px-2.5 py-1 text-[10px] leading-snug">
              <span className="shrink-0 font-semibold uppercase text-muted-foreground">
                {periodText(sport, play.period, play.periodLabel)} {play.clock}
              </span>
              <span className="min-w-0 break-words text-foreground/85">{cleanSubstitution(play.text) || "Substitution"}</span>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}
