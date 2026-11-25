/** Dynasty taxi squad on My Team: see stashed players, promote them, stash a young bench player, or swap one for the other in a single move. */
import { invalidateRosterMove } from "@/lib/engine-queries";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Crown } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { dynastyOverviewQuery } from "@/lib/dynasty-queries";
import { swapTaxiSpot, toggleTaxiSpot } from "@/lib/dynasty.functions";

export function TaxiSquadCard({
  leagueId,
  teamId,
  roster,
}: {
  leagueId: string | null;
  teamId: string | null;
  roster: { id: string; name: string; position: string }[];
}) {
  const qc = useQueryClient();
  const toggle = useServerFn(toggleTaxiSpot);
  const swapFn = useServerFn(swapTaxiSpot);
  // Swap: which taxi player is being promoted, and who goes down in his place.
  const [swapFor, setSwapFor] = useState<string | null>(null);
  const [swapPick, setSwapPick] = useState("");
  const overview = useQuery(dynastyOverviewQuery(leagueId));
  const [pick, setPick] = useState("");
  const [busy, setBusy] = useState(false);
  const data = overview.data as
    | { enabled?: boolean; rules: { taxiEnabled: boolean; taxiSize: number; taxiMaxYears: number }; taxi?: { id: string; teamId: string; playerId: string; name: string; position: string; nflTeam: string }[] }
    | undefined;
  if (!leagueId || !teamId || !data || data.enabled === false || !data.rules.taxiEnabled) return null;

  const mine = (data.taxi ?? []).filter((t) => t.teamId === teamId);
  const stashed = new Set(mine.map((t) => t.playerId));
  const options = roster.filter((p) => !stashed.has(p.id));
  const run = async (playerId: string, on: boolean) => {
    setBusy(true);
    try {
      await toggle({ data: { leagueId, teamId, playerId, on } });
      toast.success(on ? "Moved to your taxi squad" : "Back on your active roster");
      setPick("");
      await invalidateRosterMove(qc, leagueId);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const swap = async (promoteId: string, stashId: string) => {
    setBusy(true);
    try {
      await swapFn({ data: { leagueId, teamId, promoteId, stashId } });
      const up = mine.find((t) => t.playerId === promoteId)?.name ?? "Player";
      const down = roster.find((p) => p.id === stashId)?.name ?? "player";
      toast.success(`${up} promoted, ${down} to the taxi squad`);
      setSwapFor(null);
      setSwapPick("");
      await invalidateRosterMove(qc, leagueId);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-dynasty/30 bg-card">
      <header className="flex h-9 items-center gap-2 border-b border-border px-3">
        <Crown className="h-3.5 w-3.5 text-dynasty" fill="currentColor" />
        <h2 className="flex-1 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Taxi squad</h2>
        <span className="num text-[11px] text-muted-foreground">{mine.length}/{data.rules.taxiSize}</span>
      </header>
      {mine.length === 0 ? (
        <p className="px-3 py-2 text-[11px] text-muted-foreground">
          Stash {data.rules.taxiMaxYears === 1 ? "rookies" : `players in their first ${data.rules.taxiMaxYears} seasons`} here so they don't take a bench spot.
        </p>
      ) : (
        <ul className="divide-y divide-border/60">
          {mine.map((t) => (
            <li key={t.id} className="px-3 py-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="w-8 font-bold text-dynasty">{t.position}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{t.name}</span>
                <span className="text-muted-foreground">{t.nflTeam}</span>
                {options.length > 0 ? (
                  <Button size="sm" variant="outline" className="h-7 text-[11px]" disabled={busy} onClick={() => { setSwapFor(swapFor === t.playerId ? null : t.playerId); setSwapPick(""); }}>
                    {swapFor === t.playerId ? "Cancel" : "Swap"}
                  </Button>
                ) : null}
                <Button size="sm" variant="outline" className="h-7 text-[11px]" disabled={busy} onClick={() => run(t.playerId, false)}>Promote</Button>
              </div>
              {swapFor === t.playerId ? (
                <div className="mt-2 flex gap-2">
                  <select aria-label={`Player to stash in place of ${t.name}`} value={swapPick} onChange={(e) => setSwapPick(e.target.value)} className="h-8 min-w-0 flex-1 rounded-md border border-border bg-surface-2 px-2 text-xs">
                    <option value="">Send who to the taxi squad?</option>
                    {options.map((p) => <option key={p.id} value={p.id}>{p.position} · {p.name}</option>)}
                  </select>
                  <Button size="sm" className="h-8 text-[11px]" disabled={!swapPick || busy} onClick={() => swap(t.playerId, swapPick)}>Swap them</Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {mine.length < data.rules.taxiSize && options.length > 0 && (
        <div className="flex gap-2 border-t border-border px-3 py-2">
          <select value={pick} onChange={(e) => setPick(e.target.value)} className="h-8 min-w-0 flex-1 rounded-md border border-border bg-surface-2 px-2 text-xs">
            <option value="">Choose a young player…</option>
            {options.map((p) => <option key={p.id} value={p.id}>{p.position} · {p.name}</option>)}
          </select>
          <Button size="sm" className="h-8 text-[11px]" disabled={!pick || busy} onClick={() => run(pick, true)}>Stash</Button>
        </div>
      )}
    </section>
  );
}
