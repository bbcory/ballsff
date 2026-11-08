import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { invalidateRosterMove, leagueBundleQuery, leagueRostersQuery, leagueSettingsQuery, leagueWaiversQuery } from "@/lib/engine-queries";
import { placeWaiverClaim } from "@/lib/engine.functions";
import { haptic } from "@/lib/haptics";

/** "Wed 3:00 AM" — the format every waiver time uses. */
export function clearsLabel(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  return d.toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
}

export type ClaimTarget = { id: string; name: string; position?: string; team?: string; waiverUntil?: string | null };

/**
 * The waiver claim form: who to drop (required when the roster is full),
 * and a bid only in FAAB leagues. Used from the Players tab, the player card
 * and the Waivers screen so a claim works the same everywhere.
 */
export function ClaimForm({ leagueId, player, onDone }: { leagueId: string; player: ClaimTarget; onDone?: () => void }) {
  const qc = useQueryClient();
  const bundle = useQuery(leagueBundleQuery(leagueId));
  const waivers = useQuery(leagueWaiversQuery(leagueId));
  const rosters = useQuery(leagueRostersQuery(leagueId));
  const settings = useQuery(leagueSettingsQuery(leagueId));
  const myTeamId = bundle.data?.myTeamId ?? null;
  const faab = waivers.data?.type === "faab";
  const budget = Number(waivers.data?.myTeam?.faab ?? 0);
  const mine = useMemo(
    () => (rosters.data?.rows ?? []).filter((r) => r.teamId === myTeamId).sort((a, b) => a.proj - b.proj),
    [rosters.data, myTeamId],
  );
  const limit = (settings.data?.settings.slots ?? []).reduce((sum, s) => sum + s.count, 0);
  const full = limit > 0 && mine.length >= limit;
  const [drop, setDrop] = useState<string>("");
  const [bid, setBid] = useState("0");
  useEffect(() => {
    setDrop("");
    setBid("0");
  }, [player.id]);

  const claim = useMutation({
    mutationFn: () =>
      placeWaiverClaim({
        data: { leagueId, playerId: player.id, dropPlayerId: drop || null, bid: faab ? Math.max(0, Math.round(Number(bid) || 0)) : 0 },
      }),
    onSuccess: () => {
      haptic("success");
      toast.success(`Claim in for ${player.name}.`, { description: player.waiverUntil ? `Settles ${clearsLabel(player.waiverUntil)}.` : undefined });
      void invalidateRosterMove(qc, leagueId);
      onDone?.();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!myTeamId && bundle.isFetched) return <p className="text-sm text-muted-foreground">You don't have a team in this league.</p>;
  const bidNum = Number(bid) || 0;
  const overBudget = faab && bidNum > budget;
  const needsDrop = full && !drop;

  return (
    <div className="space-y-3">
      <label className="block text-xs font-semibold text-muted-foreground">
        {full ? "Drop (your roster is full)" : "Drop (optional)"}
        <select
          aria-label="Player to drop if the claim wins"
          value={drop}
          onChange={(e) => setDrop(e.target.value)}
          className="mt-1.5 h-11 w-full rounded-md border border-border bg-surface-2 px-3 text-sm text-foreground"
        >
          <option value="">{full ? "Choose who goes…" : "Nobody — I have an open spot"}</option>
          {mine.map((p) => (
            <option key={p.playerId} value={p.playerId}>
              {p.name} · {p.position}{p.nflTeam ? ` · ${p.nflTeam}` : ""}
            </option>
          ))}
        </select>
      </label>

      {faab && (
        <div>
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
            <span>Bid</span>
            <span className="tabular-nums">${budget} left</span>
          </div>
          <div className="mt-1.5 flex gap-2">
            <Input inputMode="numeric" value={bid} onChange={(e) => setBid(e.target.value.replace(/[^0-9]/g, ""))} className="h-11 w-24 bg-surface-2" aria-label="Waiver bid" />
            {[1, Math.round(budget * 0.05), Math.round(budget * 0.15)].filter((v, i, a) => v > 0 && a.indexOf(v) === i).map((v) => (
              <Button key={v} type="button" variant="outline" className="h-11 flex-1" onClick={() => setBid(String(v))}>${v}</Button>
            ))}
          </div>
          {overBudget && <p className="mt-1 text-[11px] text-destructive">That's more than your remaining budget.</p>}
        </div>
      )}

      <Button className="h-11 w-full" disabled={claim.isPending || needsDrop || overBudget || !myTeamId} onClick={() => claim.mutate()}>
        {claim.isPending ? "Placing claim…" : needsDrop ? "Pick someone to drop" : faab ? `Claim for $${bidNum}` : "Place claim"}
      </Button>
      <p className="text-center text-[11px] text-muted-foreground">
        {player.waiverUntil ? `Settles ${clearsLabel(player.waiverUntil)}. ` : ""}
        {faab ? "Highest bid wins; ties go to waiver priority." : "Lowest waiver priority number wins."} Only you can see your claim.
      </p>
    </div>
  );
}

export function ClaimSheet({ leagueId, player, onOpenChange }: { leagueId: string | null; player: ClaimTarget | null; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={Boolean(player && leagueId)} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl pb-[calc(var(--safe-bottom)+1rem)]">
        <SheetHeader className="px-0 text-left">
          <SheetTitle>Claim {player?.name}</SheetTitle>
          <SheetDescription>{[player?.position, player?.team].filter(Boolean).join(" · ")}{player ? " · on waivers" : ""}</SheetDescription>
        </SheetHeader>
        {player && leagueId ? <div className="mt-3"><ClaimForm leagueId={leagueId} player={player} onDone={() => onOpenChange(false)} /></div> : null}
      </SheetContent>
    </Sheet>
  );
}
