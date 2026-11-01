import { useMemo } from "react";
import { Cross } from "lucide-react";

import { liveInjuryFeed } from "@/lib/live-injuries";

/** Compact ticker of in-game injuries the feed has reported, newest first. */
export function LiveInjuryRibbon({ plays, live }: { plays: Array<{ text: string; team?: string }>; live: boolean }) {
  const injuries = useMemo(() => liveInjuryFeed(plays), [plays]);
  if (!injuries.length) return null;
  return (
    <div className="mb-2 flex items-center gap-2 overflow-x-auto rounded-md border border-destructive/30 bg-destructive/10 px-2.5 py-1.5 [scrollbar-width:none]">
      <span className="flex shrink-0 items-center gap-1 text-[9px] font-bold uppercase tracking-wide text-destructive">
        <Cross className="size-3.5" strokeWidth={3} aria-hidden />
        {live ? "Injuries" : "Game injuries"}
      </span>
      {injuries.slice(0, 6).map((i) => (
        <span key={i.name} className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[12px] text-foreground">
          {i.team ? <span className="text-[10px] font-semibold uppercase text-muted-foreground">{i.team}</span> : null}
          <span className="font-semibold">{i.name}</span>
          <span className={`rounded px-1 text-[9px] font-bold uppercase leading-4 ${i.status === "out" ? "bg-destructive text-destructive-foreground" : i.status === "injured" ? "bg-destructive/20 text-destructive" : "bg-warning/20 text-warning"}`}>
            {i.status}
          </span>
        </span>
      ))}
    </div>
  );
}
