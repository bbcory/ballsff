import { useEffect, useMemo, useState } from "react";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { Check, ChevronRight, Coins, Store } from "lucide-react";

import { claimScoresCheckin, myPoints } from "@/lib/points.functions";
import { DAILY_CAP, goalStatus, periodStarts, earnedSince, pointsReasonLabel } from "@/lib/points";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export const myPointsQuery = () =>
  queryOptions({ queryKey: ["points", "me"], queryFn: () => myPoints(), staleTime: 30_000 });

function short(n: number) {
  if (n >= 10_000) return `${Math.round(n / 1000)}k`;
  if (n >= 1_000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function when(iso: string) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const m = Math.round((Date.now() - t) / 60_000);
  if (m < 60) return `${Math.max(1, m)}m ago`;
  if (m < 1440) return `${Math.round(m / 60)}h ago`;
  return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Balance chip; tap to open your BB Points: this week's goals, recent earnings and the shop. */
export function PointsPill({ className = "" }: { className?: string }) {
  const { data } = useQuery(myPointsQuery());
  const [open, setOpen] = useState(false);
  const goals = useMemo(() => goalStatus(data?.history ?? []), [data]);
  const left = goals.filter((g) => !g.done).length;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`BB Points: ${data?.balance ?? 0}${left ? `, ${left} goals left this week` : ""}`}
        className={`relative flex h-8 shrink-0 items-center gap-0.5 rounded-full border border-warning/40 bg-surface-2 px-1.5 text-[11px] font-bold tabular-nums text-warning ${className}`}
      >
        <Coins className="h-3.5 w-3.5" />
        {data ? short(data.balance) : "–"}
        {data && left > 0 && <span aria-hidden className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-background bg-primary" />}
      </button>
      <PointsSheet open={open} onOpenChange={setOpen} />
    </>
  );
}

/** Your BB Points at a glance. */
export function PointsSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { data, isLoading } = useQuery({ ...myPointsQuery(), enabled: open });
  const history = data?.history ?? [];
  const goals = useMemo(() => goalStatus(history), [history]);
  const week = useMemo(() => earnedSince(history, periodStarts().week), [history]);
  const today = data?.todayEarned ?? 0;
  const done = goals.filter((g) => g.done).length;
  const close = () => onOpenChange(false);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-2xl pb-[max(1rem,var(--safe-bottom))]">
        <SheetHeader className="text-left">
          <SheetTitle className="flex items-center gap-2 font-display text-xl uppercase tracking-tight">
            <Coins className="h-5 w-5 text-warning" /> BB Points
          </SheetTitle>
        </SheetHeader>

        <div className="mt-3 grid grid-cols-3 gap-1.5">
          <Tile label="Balance" value={data ? data.balance.toLocaleString() : "–"} strong />
          <Tile label="This week" value={`+${week}`} />
          <Tile label="Today" value={`+${today}`} sub={`of ${DAILY_CAP}`} />
        </div>

        <section className="mt-4">
          <div className="mb-1.5 flex items-baseline justify-between">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">This week's goals</h3>
            <span className="text-[11px] font-semibold tabular-nums text-primary">{done}/{goals.length}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(done / Math.max(1, goals.length)) * 100}%` }} />
          </div>
          <ul className="mt-2 divide-y divide-border/60 overflow-hidden rounded-xl border border-border bg-surface-1">
            {goals.map((g) => (
              <li key={g.key}>
                <Link to={g.to} onClick={close} className="flex items-center gap-3 px-3 py-2.5">
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${g.done ? "border-success/50 bg-success/15 text-success" : "border-border text-muted-foreground"}`}>
                    {g.done ? <Check className="h-3.5 w-3.5" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-[13px] font-semibold ${g.done ? "text-muted-foreground line-through decoration-muted-foreground/50" : ""}`}>{g.label}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{g.how}{g.every === "day" ? " · daily" : ""}</span>
                  </span>
                  <span className={`shrink-0 text-[12px] font-bold tabular-nums ${g.done ? "text-success" : "text-warning"}`}>+{g.amount}</span>
                  {!g.done && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-[10px] text-muted-foreground">League goals count once per league each week. Superlatives, Stubs and Predict pay too.</p>
        </section>

        <section className="mt-4">
          <h3 className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Recent</h3>
          {isLoading ? (
            <div className="h-24 animate-pulse rounded-xl bg-surface-2" />
          ) : history.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-[12px] text-muted-foreground">Nothing yet. Knock out a goal above to get started.</p>
          ) : (
            <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border bg-surface-1">
              {history.slice(0, 12).map((h) => (
                <li key={h.id} className="flex items-center gap-3 px-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px]">{pointsReasonLabel(h.reason)}</span>
                    <span className="block text-[10px] text-muted-foreground">{when(h.at)}</span>
                  </span>
                  <span className={`shrink-0 text-[13px] font-semibold tabular-nums ${h.amount >= 0 ? "text-success" : "text-muted-foreground"}`}>{h.amount >= 0 ? "+" : ""}{h.amount}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <Link to="/shop" onClick={close} className="mt-4 flex h-11 items-center justify-center gap-2 rounded-xl bg-primary text-[13px] font-bold uppercase text-primary-foreground">
          <Store className="h-4 w-4" /> Spend in the shop
        </Link>
        <p className="mt-2 text-center text-[10px] text-muted-foreground">BB Points are free, have no cash value and never change fantasy or live results.</p>
      </SheetContent>
    </Sheet>
  );
}

function Tile({ label, value, sub, strong }: { label: string; value: string; sub?: string; strong?: boolean }) {
  return (
    <div className={`rounded-xl border px-2 py-2 text-center ${strong ? "border-warning/40 bg-warning/10" : "border-border bg-surface-2/70"}`}>
      <p className={`font-display text-xl leading-none tabular-nums ${strong ? "text-warning" : ""}`}>{value}</p>
      <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{label}{sub ? ` ${sub}` : ""}</p>
    </div>
  );
}

/** Opening Scores signed in pays the daily check-in once per Eastern day (the server enforces it too). */
export function useScoresCheckin(signedIn: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!signedIn) return;
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
    const key = `bb-scores-checkin-${day}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch { /* storage unavailable: the server still pays only once */ }
    void claimScoresCheckin().then((r) => {
      if (r.amount > 0) {
        toast.success(`+${r.amount} BB Points`, { description: "Daily Scores check-in" });
        void qc.invalidateQueries({ queryKey: ["points"] });
      }
    }).catch(() => undefined);
  }, [signedIn, qc]);
}
