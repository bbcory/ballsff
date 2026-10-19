import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";

import type { SportKey } from "@/lib/sports-config";
import { LEVEL_LABEL, levelTone, returnLabel, type StatusEntry } from "@/lib/status-board";
import { REGION_LABEL, matchInjury, sportFamily } from "@/lib/injury-library";
import { BodyViewer } from "./body-viewer";

/** Bottom sheet: the player's injury lit up on the 3D body, plus the short guide. */
export function StatusBodySheet({ sport, row, onClose }: { sport: SportKey; row: StatusEntry; onClose: () => void }) {
  const entry = matchInjury(row.reason, row.detail);
  const fam = sportFamily(sport);
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className="max-h-[88dvh] w-full overflow-y-auto rounded-t-2xl border-t border-border bg-background pb-[max(1rem,var(--safe-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-border/60 bg-background px-3 py-2.5">
          <span className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-surface-2">
            {row.headshot && <img src={row.headshot} alt="" className="h-full w-full object-cover" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-semibold">{row.name}</span>
            <span className="block truncate text-[11px] text-muted-foreground">
              {[row.position, row.teamCode, LEVEL_LABEL[row.level], returnLabel(row.returnDate)].filter(Boolean).join(" · ")}
            </span>
          </span>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1.5 text-muted-foreground">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-3 px-3 pt-3 text-[13px]">
          {entry ? (
            <BodyViewer height="h-[44dvh]" highlight={{ [entry.region]: levelTone(row.level) }} selected={null} initialView={["upper_back","lower_back","glute","hamstring","calf","achilles"].includes(entry.region) ? "back" : "front"} />
          ) : (
            <p className="rounded-xl border border-border bg-surface-2 p-3 text-muted-foreground">
              The report doesn't say which body part, so there's nothing to highlight.
            </p>
          )}
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-destructive">
              {entry ? `${REGION_LABEL[entry.region]} · ${entry.name}` : row.reason || "Injury"}
            </span>
            {row.detail && <p className="mt-1 text-muted-foreground">{row.detail}</p>}
          </div>
          {entry && (
            <>
              <p>{entry.what}</p>
              <p className="text-muted-foreground"><b className="text-foreground">How it happens:</b> {entry.how}</p>
              {fam && entry.effects[fam] && (
                <p className="text-muted-foreground"><b className="text-foreground">Effect at {row.position || "his position"}:</b> {entry.effects[fam]}</p>
              )}
              <p className="text-[10px] text-muted-foreground">Sources: {entry.sources.slice(0, 2).join(" · ")}</p>
            </>
          )}
          <div className="flex gap-2">
            {row.athleteId && (
              <Link to="/live/player/$sport/$playerId" params={{ sport, playerId: row.athleteId }} search={{ date: undefined }} className="flex-1 rounded-lg bg-primary py-2 text-center text-[12px] font-bold uppercase text-primary-foreground">
                Player page
              </Link>
            )}
            {entry && (
              <Link to="/status/body" search={{ sport, region: entry.region }} className="flex-1 rounded-lg border border-border py-2 text-center text-[12px] font-bold uppercase text-primary">
                All {REGION_LABEL[entry.region].toLowerCase()} injuries
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
