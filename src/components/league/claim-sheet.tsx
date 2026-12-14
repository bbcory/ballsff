import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isDynastyFormat } from "@/lib/dynasty";
import { toast } from "sonner";
import { Check, ChevronDown } from "lucide-react";

import { PlayerAvatar } from "@/components/league/player-avatar";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { invalidateRosterMove, leagueBundleQuery, leagueRostersQuery, leagueSettingsQuery, leagueWaiversQuery } from "@/lib/engine-queries";
import { placeWaiverClaim } from "@/lib/engine.functions";
import { haptic } from "@/lib/haptics";
import { emptyMoves, type BundleMoves } from "@/lib/roster-bundle";
import { AddDestination, PlanStatus, planFor, RosterMoveEditor, rosterMovesQuery } from "@/components/league/roster-moves";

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
  // Contract leagues (contracts.ts): the claim becomes a 1-season contract.
  const contracts = Boolean(settings.data?.settings?.dynasty?.contractsEnabled) && isDynastyFormat(settings.data?.settings?.format);
  const budget = Number(waivers.data?.myTeam?.faab ?? 0);
  const mine = useMemo(
    () => (rosters.data?.rows ?? []).filter((r) => r.teamId === myTeamId).sort((a, b) => a.proj - b.proj),
    [rosters.data, myTeamId],
  );
  const limit = (settings.data?.settings.slots ?? []).reduce((sum, s) => sum + s.count, 0);
  const full = limit > 0 && mine.length >= limit;
  const [drop, setDrop] = useState<string>("");
  const [bid, setBid] = useState("0");
  // Football: bundled moves that run with the claim if it wins (IR, taxi, several drops, add to taxi).
  const options = useQuery(rosterMovesQuery(leagueId, myTeamId, player.id));
  const bundleOn = Boolean(options.data);
  const [moves, setMoves] = useState<BundleMoves>(emptyMoves());
  useEffect(() => {
    setDrop("");
    setBid("0");
    setMoves({ ...emptyMoves(), add: { playerId: player.id, name: player.name, to: "roster", yearsExp: null } });
  }, [player.id, player.name]);
  useEffect(() => {
    const yrs = options.data?.target?.yearsExp ?? null;
    setMoves((m) => (m.add ? { ...m, add: { ...m.add, yearsExp: yrs } } : m));
  }, [options.data]);
  // Claims run after games, so today's game locks don't block a move here.
  const plan = options.data && moves.add ? planFor(options.data, moves, true) : null;

  const claim = useMutation({
    meta: { speedLabel: "Waiver claim" },
    mutationFn: () =>
      placeWaiverClaim({
        data: bundleOn && plan?.ok
          ? {
              leagueId,
              playerId: player.id,
              dropPlayerId: moves.drop[0] ?? null,
              bid: faab ? Math.max(0, Math.round(Number(bid) || 0)) : 0,
              moves: plan.simple ? null : { addTo: moves.add?.to ?? "roster", drop: moves.drop, toIr: moves.toIr, toTaxi: moves.toTaxi },
            }
          : { leagueId, playerId: player.id, dropPlayerId: drop || null, bid: faab ? Math.max(0, Math.round(Number(bid) || 0)) : 0 },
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
  const needsDrop = bundleOn ? !plan?.ok : full && !drop;

  return (
    <div className="space-y-3">
      {bundleOn && options.data ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground">Make room — these moves run only if the claim wins</p>
          <AddDestination options={options.data} moves={moves} onChange={setMoves} />
          <RosterMoveEditor options={options.data} moves={moves} onChange={setMoves} ignoreLocks />
          {plan && <PlanStatus options={options.data} plan={plan} />}
        </div>
      ) : options.isLoading && myTeamId ? (
        <p className="py-2 text-xs text-muted-foreground">Loading your roster…</p>
      ) : (
        <DropPicker
          label={full ? "Drop (your roster is full)" : "Drop (optional)"}
          emptyLabel={full ? "Choose who goes" : "Nobody. I have an open spot"}
          allowNone={!full}
          players={mine}
          value={drop}
          onChange={setDrop}
        />
      )}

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
        {claim.isPending ? "Placing claim…" : needsDrop ? (bundleOn ? "Make room first" : "Pick someone to drop") : faab ? `Claim for $${bidNum}` : "Place claim"}
      </Button>
      <p className="text-center text-[11px] text-muted-foreground">
        {player.waiverUntil ? `Settles ${clearsLabel(player.waiverUntil)}. ` : ""}
        {faab ? "Highest bid wins; ties go to waiver priority." : "Lowest waiver priority number wins."} Only you can see your claim.
        {contracts ? ` In this league he signs a 1-season contract at ${faab ? "your bid" : `the $${settings.data?.settings?.dynasty?.minSalary ?? 1} minimum`}, and it has to fit under the salary cap.` : ""}
      </p>
    </div>
  );
}

type DropRow = { playerId: string; name: string; position: string; nflTeam: string; injury?: string | undefined; headshot?: string | null | undefined; rank?: number | undefined };

/**
 * Who to drop: an in-app list with photos, position, team, injury tag and rank
 * (lowest-ranked first), opening in place. Replaces the phone's plain pop-up list.
 */
export function DropPicker({ label, emptyLabel, allowNone, players, value, onChange }: {
  label: string; emptyLabel: string; allowNone: boolean; players: DropRow[]; value: string; onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const picked = players.find((p) => p.playerId === value) ?? null;
  const line = (p: DropRow) => [p.position, p.nflTeam || "FA"].filter(Boolean).join(" · ");
  const pick = (id: string) => { haptic("light"); onChange(id); setOpen(false); };
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <button
        type="button"
        aria-expanded={open}
        aria-label="Player to drop if the claim wins"
        onClick={() => setOpen((o) => !o)}
        className={`mt-1.5 flex min-h-12 w-full items-center gap-2.5 rounded-xl border bg-surface-2 px-2.5 py-1.5 text-left ${open ? "border-primary/60" : "border-border"}`}
      >
        {picked ? <PlayerAvatar playerId={picked.playerId} headshot={picked.headshot} name={picked.name} position={picked.position} proTeam={picked.nflTeam} size={32} /> : null}
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-sm font-semibold ${picked ? "text-foreground" : "text-muted-foreground"}`}>{picked ? picked.name : emptyLabel}</span>
          {picked ? <span className="block truncate text-[11px] text-muted-foreground">{line(picked)}</span> : null}
        </span>
        {picked ? <span className="shrink-0 rounded-md bg-destructive/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-destructive">Drop</span> : null}
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open ? (
        <ul className="mt-1.5 max-h-72 overflow-y-auto overscroll-contain rounded-xl border border-border bg-card" data-no-tab-swipe>
          {allowNone ? (
            <li>
              <button type="button" onClick={() => pick("")} className={`flex min-h-11 w-full items-center px-3 text-left text-sm ${value === "" ? "font-semibold text-primary" : "text-muted-foreground"}`}>Nobody. I have an open spot</button>
            </li>
          ) : null}
          {players.map((p) => {
            const on = p.playerId === value;
            return (
              <li key={p.playerId} className="border-t border-border/50 first:border-t-0">
                <button type="button" onClick={() => pick(p.playerId)} className={`flex min-h-12 w-full items-center gap-2.5 px-2.5 py-1.5 text-left active:bg-surface-2 ${on ? "bg-primary/10" : ""}`}>
                  <PlayerAvatar playerId={p.playerId} headshot={p.headshot} name={p.name} position={p.position} proTeam={p.nflTeam} size={32} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold">{p.name}</span>
                      {p.injury ? <span className="shrink-0 rounded bg-destructive/15 px-1 text-[9px] font-bold uppercase text-destructive">{p.injury.slice(0, 3)}</span> : null}
                    </span>
                    <span className="block truncate text-[11px] text-muted-foreground">{line(p)}</span>
                  </span>
                  {typeof p.rank === "number" && p.rank < 9999 ? <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">Rank {p.rank}</span> : null}
                  {on ? <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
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
