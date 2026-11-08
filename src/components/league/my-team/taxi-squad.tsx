/** Dynasty taxi squad on My Team: see stashed players, promote them, or stash a young bench player. */
import { invalidateRosterMove } from "@/lib/engine-queries";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Crown } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { dynastyOverviewQuery } from "@/lib/dynasty-queries";
import { toggleTaxiSpot } from "@/lib/dynasty.functions";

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
            <li key={t.id} className="flex items-center gap-2 px-3 py-2 text-xs">
              <span className="w-8 font-bold text-dynasty">{t.position}</span>
              <span className="min-w-0 flex-1 truncate font-semibold">{t.name}</span>
              <span className="text-muted-foreground">{t.nflTeam}</span>
              <Button size="sm" variant="outline" className="h-7 text-[11px]" disabled={busy} onClick={() => run(t.playerId, false)}>Promote</Button>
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
