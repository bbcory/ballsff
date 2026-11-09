import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Users } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { TeamLogo } from "@/components/league/identity";
import { teamOwnersQuery } from "@/lib/engine-queries";
import { claimTeam } from "@/lib/engine.functions";

/**
 * The one step after joining a league, however you joined (invite link or code):
 * pick an open team. One open team is claimed for you. A full league says so
 * and points to the commissioner (co-manager) instead of leaving you teamless.
 */
export function PickTeamSheet({
  open,
  leagueId,
  leagueName,
  onDone,
}: {
  open: boolean;
  leagueId: string | null;
  leagueName: string;
  /** Called after a team is claimed (claimed = true) or the person closes the sheet. */
  onDone: (claimed: boolean) => void;
}) {
  const qc = useQueryClient();
  const claim = useServerFn(claimTeam);
  const owners = useQuery({ ...teamOwnersQuery(leagueId), enabled: open && Boolean(leagueId), staleTime: 0 });
  const [busy, setBusy] = useState<string | null>(null);
  const autoTried = useRef(false);
  const openTeams = (owners.data?.teams ?? []).filter((t) => !t.ownerId);

  async function take(teamId: string, name: string) {
    if (!leagueId) return;
    setBusy(teamId);
    try {
      await claim({ data: { leagueId, teamId } });
      await qc.invalidateQueries({ queryKey: ["engine"] });
      toast.success(`${name} is yours.`);
      onDone(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't claim that team.");
      await owners.refetch();
    } finally {
      setBusy(null);
    }
  }

  // Exactly one team left: no choice to make.
  useEffect(() => {
    if (!open || autoTried.current || !owners.data) return;
    if (openTeams.length === 1) {
      autoTried.current = true;
      void take(openTeams[0]!.id, openTeams[0]!.name);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, owners.data]);

  return (
    <Sheet open={open} onOpenChange={(o) => !o && onDone(false)}>
      <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl pb-[calc(var(--safe-bottom,0px)+1rem)]">
        <SheetHeader className="text-left">
          <SheetTitle>Pick your team in {leagueName}</SheetTitle>
          <SheetDescription>
            {owners.isLoading ? "Loading teams…" : openTeams.length ? `${openTeams.length} open team${openTeams.length === 1 ? "" : "s"}. You can rename it and change the logo after.` : "Every team in this league is taken."}
          </SheetDescription>
        </SheetHeader>
        {owners.isLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        ) : openTeams.length === 0 ? (
          <div className="mt-4 space-y-3 rounded-xl border border-border bg-surface-2 p-4 text-sm">
            <p className="flex items-start gap-2"><Users className="mt-0.5 h-4 w-4 shrink-0 text-primary" />You're in the league, but there's no team for you yet. Ask the commissioner to open a team or add you as a co-manager of an existing one.</p>
            <Button className="h-11 w-full" onClick={() => onDone(false)}>Open the league</Button>
          </div>
        ) : (
          <div className="mt-3 divide-y divide-border">
            {openTeams.map((t) => (
              <div key={t.id} className="flex items-center gap-3 py-2.5">
                <TeamLogo name={t.name} path={t.logo_url} size={38} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{t.name}</span>
                  {t.slot ? <span className="block text-[11px] text-muted-foreground">Draft slot {t.slot}</span> : null}
                </span>
                <Button size="sm" className="h-10 px-4" disabled={busy !== null} onClick={() => void take(t.id, t.name)}>
                  {busy === t.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Claim"}
                </Button>
              </div>
            ))}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
