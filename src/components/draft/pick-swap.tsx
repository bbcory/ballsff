/**
 * Trade draft picks before (or during) a league's first draft: pick a team,
 * tap the picks each side sends, send when both sides match (1 for 1, 2 for 2…).
 * Rounds don't have to match. Offers go through the normal trade flow, so the
 * other manager accepts or declines in Trades → Offers.
 */
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeftRight, Check, Clock } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { TeamLogo } from "@/components/league/identity";
import { useActiveLeague } from "@/lib/active-league";
import { proposeLeagueTrade } from "@/lib/engine.functions";
import { pickSwapQuery, type PickSwapState } from "@/lib/startup-picks.functions";

type Pick = PickSwapState["picks"][number];

/** The button that opens the sheet. Hidden when the league has no picks to trade. */
export function PickSwapButton({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const { activeLeagueId } = useActiveLeague();
  const q = useQuery(pickSwapQuery(activeLeagueId));
  const [open, setOpen] = useState(false);
  // Hidden once the first draft is over and in auction leagues; shown (with the reason) while the order isn't set yet.
  if (!q.data?.myTeamId || (!q.data.open && /closes|Auction/.test(q.data.closedReason ?? ""))) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`flex items-center gap-3 rounded-2xl border border-primary/40 bg-primary/5 p-3 text-left active:opacity-80 ${className}`}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary"><ArrowLeftRight className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">Trade draft picks</span>
          {!compact && <span className="block text-[11px] text-muted-foreground">{q.data.open ? "Swap picks with another team: 1 for 1, 2 for 2, any rounds." : q.data.closedReason}</span>}
        </span>
      </button>
      {open && <PickSwapSheet data={q.data} onClose={() => setOpen(false)} />}
    </>
  );
}

function pickLine(p: Pick) {
  return `Rd ${p.round} · Pick ${p.inRound}`;
}

function PickSwapSheet({ data, onClose }: { data: PickSwapState; onClose: () => void }) {
  const { activeLeagueId } = useActiveLeague();
  const qc = useQueryClient();
  const propose = useServerFn(proposeLeagueTrade);
  const others = data.teams.filter((t) => t.id !== data.myTeamId);
  const [partner, setPartner] = useState<string | null>(others[0]?.id ?? null);
  const [give, setGive] = useState<Set<string>>(new Set());
  const [get, setGet] = useState<Set<string>>(new Set());
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useMemo(() => new Set(data.pendingPickIds), [data.pendingPickIds]);
  const teamName = (id: string) => data.teams.find((t) => t.id === id)?.name ?? "Team";

  const mine = data.picks.filter((p) => p.currentTeamId === data.myTeamId && !p.used);
  const theirs = partner ? data.picks.filter((p) => p.currentTeamId === partner && !p.used) : [];
  const n = give.size, m = get.size;
  const ready = n > 0 && n === m && Boolean(partner);
  const status = n === 0 && m === 0 ? "Tap the picks each side sends." : n === m ? `Even swap: ${n} for ${m}.` : n > m ? `Pick ${n - m} more of theirs to make it even.` : `Pick ${m - n} more of yours to make it even.`;

  const toggle = (set: Set<string>, setter: (s: Set<string>) => void, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id); else next.add(id);
    setter(next);
  };

  async function send() {
    if (!ready || !partner || !data.myTeamId || !activeLeagueId) return;
    setBusy(true);
    try {
      await propose({ data: { leagueId: activeLeagueId, fromTeamId: data.myTeamId, toTeamId: partner, sendPlayerIds: [], receivePlayerIds: [], sendPickIds: [...give], receivePickIds: [...get], note } });
      toast.success(`Offer sent to ${teamName(partner)}`, { description: "They get a notification and accept or decline in Trades → Offers." });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["engine", "pick-swap", activeLeagueId] }),
        qc.invalidateQueries({ queryKey: ["engine", "trades", activeLeagueId] }),
        qc.invalidateQueries({ queryKey: ["engine", "trade-hub", activeLeagueId] }),
      ]);
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't send that offer.");
    } finally {
      setBusy(false);
    }
  }

  const PickRow = ({ p, on, onTap }: { p: Pick; on: boolean; onTap: () => void }) => (
    <button
      type="button"
      onClick={onTap}
      aria-pressed={on}
      className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${on ? "border-primary bg-primary/10" : "border-border bg-surface-2/50"}`}
    >
      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${on ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{on && <Check className="h-3.5 w-3.5" />}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{pickLine(p)}</span>
        <span className="block truncate text-[11px] text-muted-foreground">
          #{p.overall} overall{p.currentTeamId !== p.originalTeamId ? ` · via ${teamName(p.originalTeamId)}` : ""}
        </span>
      </span>
      {pending.has(p.id) && <span className="flex shrink-0 items-center gap-1 text-[10px] font-semibold text-warning"><Clock className="h-3 w-3" />In an offer</span>}
    </button>
  );

  return (
    <Sheet open onOpenChange={(v) => { if (!v) onClose(); }}>
      <SheetContent side="bottom" className="max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-3xl pb-[max(env(safe-area-inset-bottom),16px)]">
        <SheetHeader className="text-left">
          <SheetTitle>Trade draft picks</SheetTitle>
          <SheetDescription>Both sides send the same number of picks: 1 for 1, 2 for 2, and so on. Rounds don't have to match. The other manager accepts or declines.</SheetDescription>
        </SheetHeader>

        {!data.open ? (
          <p className="mt-4 rounded-xl border border-border bg-surface-2/50 p-4 text-sm text-muted-foreground">{data.closedReason}</p>
        ) : (
          <div className="mt-4 space-y-4">
            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Trade with</p>
              <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                {others.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => { setPartner(t.id); setGet(new Set()); }}
                    className={`flex w-28 shrink-0 flex-col items-center gap-1 rounded-xl border p-2 text-center ${partner === t.id ? "border-primary bg-primary/10" : "border-border bg-surface-2/50"}`}
                  >
                    <TeamLogo name={t.name} path={t.logoUrl} size={32} />
                    <span className="w-full truncate text-[11px] font-semibold">{t.name}</span>
                    <span className="w-full truncate text-[10px] text-muted-foreground">{t.ownerName ?? "Open team"}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <section>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">You give ({n})</p>
                <div className="space-y-1.5">
                  {mine.length ? mine.map((p) => <PickRow key={p.id} p={p} on={give.has(p.id)} onTap={() => toggle(give, setGive, p.id)} />) : <p className="text-xs text-muted-foreground">You have no picks left to trade.</p>}
                </div>
              </section>
              <section>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">You get ({m}){partner ? ` from ${teamName(partner)}` : ""}</p>
                <div className="space-y-1.5">
                  {theirs.length ? theirs.map((p) => <PickRow key={p.id} p={p} on={get.has(p.id)} onTap={() => toggle(get, setGet, p.id)} />) : <p className="text-xs text-muted-foreground">They have no picks left to trade.</p>}
                </div>
              </section>
            </div>

            <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 280))} placeholder="Add a note (optional)" className="h-10 w-full rounded-xl border border-border bg-surface-2 px-3 text-sm" />

            <div className="sticky bottom-0 -mx-6 border-t border-border bg-background/95 px-6 pt-3 backdrop-blur">
              <p className={`mb-2 text-center text-xs font-semibold ${ready ? "text-success" : "text-muted-foreground"}`}>{status}</p>
              <Button className="h-12 w-full" disabled={!ready || busy} onClick={() => void send()}>
                {busy ? "Sending…" : ready ? `Send ${n}-for-${m} offer` : "Send offer"}
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
