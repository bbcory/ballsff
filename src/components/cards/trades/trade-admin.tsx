/**
 * Site admin: trading switches (every safeguard starts off) and the trade log with Reverse.
 */
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, ShieldCheck, Undo2 } from "lucide-react";
import { toast } from "sonner";

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { LoadingLine } from "@/components/loading";
import { askConfirm } from "@/components/confirm-host";
import { tradeAdminQuery } from "@/lib/card-trades-queries";
import { useAdminIntent } from "@/lib/admin-intent";
import { reverseCardTrade, saveTradeSettings } from "@/lib/card-trades.functions";
import { TRADE_STATUS_LABEL, type TradeSettings } from "@/lib/card-trade";
import { handleOf, openTrade } from "./trade-ui";

export function TradeAdminButton({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  useAdminIntent("trade-controls", () => setOpen(true));
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`flex h-8 items-center gap-1 rounded-full border border-primary/50 bg-surface-2/80 px-3 text-[11px] font-bold uppercase tracking-wide text-primary ${className}`}>
        <ShieldCheck className="h-3.5 w-3.5" /> Trade controls
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-[94dvh] overflow-y-auto pb-[max(1.25rem,var(--safe-bottom))]">
          <SheetHeader><SheetTitle className="font-display text-2xl uppercase">Trade controls</SheetTitle></SheetHeader>
          {open && <AdminBody />}
        </SheetContent>
      </Sheet>
    </>
  );
}

type NumKey = "minLevel" | "minAccountDays" | "holdHours" | "maxPerDay" | "maxCards";
const NUMS: Array<{ key: NumKey; label: string; help: string; on: number; unit: string }> = [
  { key: "minLevel", label: "BB Level needed", help: "Both people must reach this BB Level to trade.", on: 5, unit: "level" },
  { key: "minAccountDays", label: "Account age", help: "Accounts must be this many days old.", on: 7, unit: "days" },
  { key: "holdHours", label: "Hold on new cards", help: "A pulled or received card waits this long before it can be traded.", on: 48, unit: "hours" },
  { key: "maxPerDay", label: "Offers a day", help: "Most offers one person can send in a day.", on: 5, unit: "a day" },
  { key: "maxCards", label: "Cards per side", help: "Most cards on each side of one trade (20 max either way).", on: 5, unit: "cards" },
];

function AdminBody() {
  const qc = useQueryClient();
  const q = useQuery(tradeAdminQuery());
  const [s, setS] = useState<TradeSettings | null>(null);
  useEffect(() => { if (q.data && !s) setS(q.data.settings); }, [q.data, s]);

  const save = useMutation({
    mutationFn: (next: TradeSettings) => saveTradeSettings({ data: next as unknown as Record<string, unknown> }),
    onSuccess: (r) => { setS(r); toast.success("Saved."); void qc.invalidateQueries({ queryKey: ["cards", "trades"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const reverse = useMutation({
    mutationFn: (tradeId: string) => reverseCardTrade({ data: { tradeId } }),
    onSuccess: () => { toast.success("Trade reversed. Both people were told."); void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (q.isLoading || !s) return <LoadingLine className="py-8 text-center text-sm text-muted-foreground">Loading…</LoadingLine>;
  const set = (patch: Partial<TradeSettings>) => { const next = { ...s, ...patch }; setS(next); save.mutate(next); };

  return (
    <div className="mt-2 space-y-4">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface-2/70 p-3">
        <div>
          <p className="font-semibold">Trading</p>
          <p className="text-[12px] text-muted-foreground">{s.enabled ? "On for everyone." : "Paused — nobody can send or accept trades."}</p>
        </div>
        <Switch checked={s.enabled} onCheckedChange={(v) => set({ enabled: v })} />
      </div>

      <section className="space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Safeguards · all off to start</p>
        {NUMS.map((n) => {
          const on = s[n.key] > 0;
          return (
            <div key={n.key} className="rounded-2xl border border-border bg-surface-2/50 p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{n.label}</p>
                  <p className="text-[11px] text-muted-foreground">{n.help}</p>
                </div>
                <Switch checked={on} onCheckedChange={(v) => set({ [n.key]: v ? n.on : 0 } as Partial<TradeSettings>)} />
              </div>
              {on && (
                <label className="mt-2 flex items-center gap-2 text-[13px]">
                  <input type="number" inputMode="numeric" min={1} defaultValue={s[n.key]} onBlur={(e) => { const v = Math.max(1, Number(e.target.value) || 1); if (v !== s[n.key]) set({ [n.key]: v } as Partial<TradeSettings>); }} className="h-9 w-24 rounded-lg border border-border bg-background px-2 tabular-nums" />
                  <span className="text-muted-foreground">{n.unit}</span>
                </label>
              )}
            </div>
          );
        })}
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface-2/50 p-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold">Both sides give something</p>
            <p className="text-[11px] text-muted-foreground">Blocks one-sided gifts (stops cards being funneled to one account).</p>
          </div>
          <Switch checked={s.requireBothSides} onCheckedChange={(v) => set({ requireBothSides: v })} />
        </div>
        <label className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface-2/50 p-3 text-sm">
          <span><span className="font-semibold">Offers expire after</span><span className="block text-[11px] text-muted-foreground">Unanswered offers close on their own.</span></span>
          <span className="flex items-center gap-1.5"><input type="number" min={1} defaultValue={s.expireHours} onBlur={(e) => { const v = Math.max(1, Number(e.target.value) || 72); if (v !== s.expireHours) set({ expireHours: v }); }} className="h-9 w-20 rounded-lg border border-border bg-background px-2 tabular-nums" /> hours</span>
        </label>
        {save.isPending && <p className="flex items-center gap-1.5 text-[12px] text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving…</p>}
      </section>

      <section>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Trade log</p>
        {(q.data?.log ?? []).length === 0 ? <p className="rounded-xl bg-surface-2 p-4 text-center text-sm text-muted-foreground">No trades yet.</p> : (
          <ul className="divide-y divide-border rounded-2xl border border-border">
            {(q.data?.log ?? []).map((t) => (
              <li key={t.id} className="flex items-center gap-2 p-3">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => openTrade(t.id)}>
                  <p className="truncate text-sm font-semibold">{handleOf(t.from)} ⇄ {handleOf(t.to)}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{TRADE_STATUS_LABEL[t.status]} · {t.give.length} for {t.get.length} · value {t.valueFrom} vs {t.valueTo} · {new Date(t.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</p>
                </button>
                {t.status === "accepted" && (
                  <Button type="button" size="sm" variant="outline" disabled={reverse.isPending} onClick={async () => {
                    if (await askConfirm({ title: "Reverse this trade?", description: "Every card goes back to who had it before. Only works if none of them has moved since.", confirmLabel: "Reverse", destructive: true })) reverse.mutate(t.id);
                  }}><Undo2 className="h-3.5 w-3.5" /> Reverse</Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
