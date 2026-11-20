/**
 * Where a rookie pick projects in the league's draft ("~1.04"), shown small next
 * to a pick. Tap it for why: the order rule, the team's record, who holds it and
 * the player this month's mock puts there. Only next-class picks in dynasty
 * leagues have one; every chip in a league shares one cached read.
 */
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useActiveLeague } from "@/lib/active-league";
import type { LeagueMockPick } from "@/lib/scouting";
import { leagueRookieMockQuery } from "@/lib/scouting.functions";
import { cn } from "@/lib/utils";

/** pickId → projected pick, for the league (empty outside dynasty leagues). */
export function usePickSlots(leagueId: string | null | undefined) {
  const { leagues } = useActiveLeague();
  const dynasty = Boolean(leagueId && leagues.find((l) => l.id === leagueId)?.isDynasty);
  const { data } = useQuery({ ...leagueRookieMockQuery(leagueId ?? null), enabled: dynasty });
  return new Map<string, LeagueMockPick>((data?.picks ?? []).map((p) => [p.pickId, p]));
}

export const slotText = (p: LeagueMockPick | undefined) => (p && p.slot != null ? `${p.final ? "" : "~"}${p.label}` : "");

export function PickSlotChip({ leagueId, pickId, className }: { leagueId: string | null | undefined; pickId: string; className?: string }) {
  const pick = usePickSlots(leagueId).get(pickId);
  const [open, setOpen] = useState(false);
  if (!pick || pick.slot == null) return null;
  return (
    <>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); e.preventDefault(); setOpen(true); }}
        aria-label={`Projected pick ${pick.label}. Tap for why.`}
        className={cn("inline-flex h-6 items-center rounded-md border border-dynasty/40 bg-dynasty/10 px-1.5 font-mono text-[10px] font-bold text-dynasty", className)}
      >
        {slotText(pick)}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm" onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle className="text-base">{pick.final ? "Pick" : "Projected pick"} {pick.label}</DialogTitle>
          </DialogHeader>
          <p className="-mt-2 text-xs text-muted-foreground">Round {pick.round} · held by {pick.teamName}{pick.traded ? ` (from ${pick.originalTeamName})` : ""}</p>
          {pick.rookie && (
            <div className="rounded-lg border border-border bg-surface-2 px-3 py-2">
              <p className="text-[10px] font-bold uppercase text-muted-foreground">Who goes here this month</p>
              <p className="text-sm font-semibold">{pick.rookie.name} <span className="font-normal text-muted-foreground">{pick.rookie.pos} · {pick.rookie.team}</span></p>
            </div>
          )}
          <ul className="space-y-1.5 text-[13px] leading-snug text-muted-foreground">
            {pick.why.map((line) => <li key={line}>{line}</li>)}
          </ul>
          <Link to={"/scouting" as never} search={{ league: leagueId ?? undefined, tab: "rookie-mock" } as never} onClick={() => setOpen(false)} className="flex h-10 items-center justify-center rounded-lg border border-border text-[11px] font-semibold uppercase tracking-widest text-primary">
            See the whole rookie mock
          </Link>
        </DialogContent>
      </Dialog>
    </>
  );
}
