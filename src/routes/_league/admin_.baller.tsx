import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { ballerAdminQuery, saveBallerSettings } from "@/lib/baller.functions";
import { AdminShell } from "@/components/admin/admin-shell";
import { BallerOrb } from "@/components/baller/orb";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/admin_/baller")({
  head: () => ({
    meta: [
      { title: "Big Baller — BB Sports Admin" },
      { name: "description", content: "Big Baller spend, usage and daily limits." },
    ],
  }),
  component: BallerAdmin,
});

const usd = (micros: number) => `$${(micros / 1_000_000).toFixed(2)}`;

function BallerAdmin() {
  const { ready, isSiteAdmin } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ ...ballerAdminQuery, enabled: ready && isSiteAdmin, refetchInterval: 60_000 });
  const save = useServerFn(saveBallerSettings);
  const [form, setForm] = useState<{ enabled: boolean; quick: number; deep: number } | null>(null);
  useEffect(() => { if (q.data && !form) setForm(q.data.settings); }, [q.data, form]);
  const m = useMutation({
    mutationFn: (v: { enabled: boolean; quick: number; deep: number }) => save({ data: v }),
    onSuccess: () => { toast.success("Saved"); void qc.invalidateQueries({ queryKey: ["baller"] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't save."),
  });
  const d = q.data;
  const pct = d ? Math.min(100, (d.spentMicros / (d.capUsd * 1_000_000)) * 100) : 0;

  return (
    <AdminShell title="Big Baller" description="Spend, usage and limits. Counts only — what people ask stays private.">
      {q.isLoading ? <LoadingLine className="text-sm text-muted-foreground">Loading…</LoadingLine> : null}
      {q.error ? <p className="text-sm text-destructive">{q.error.message}</p> : null}
      {d && form ? (
        <div className="space-y-3">
          {!d.connected ? (
            <p className="panel border-warning/40 p-3 text-[13px]">The <b>ANTHROPIC_API_KEY</b> secret isn't set, so Big Baller can't answer yet. Add it in Lovable Cloud secrets.</p>
          ) : null}
          {d.failure ? (
            <div className="panel space-y-1.5 border-destructive/40 p-3 text-[13px]">
              <p className="font-semibold text-destructive">Last question failed · {new Date(d.failure.at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</p>
              <p>{d.failure.fix}</p>
              <p className="break-words text-[11px] text-muted-foreground">{d.failure.status ? `Service said (${d.failure.status}): ` : ""}{d.failure.message}</p>
            </div>
          ) : null}
          <section className="panel space-y-2 p-4">
            <label className="flex min-h-11 items-center justify-between gap-3">
              <span className="min-w-0">
                <span className="block text-sm font-semibold">Show Big Baller in the app</span>
                <span className="block text-[12px] leading-snug text-muted-foreground">
                  {!d.connected
                    ? "Hidden everywhere until the API key is added — this switch can't show him without it."
                    : form.enabled ? "Live: the gold orb, ask buttons, onboarding tile and help entry are showing." : "Hidden everywhere: top bar orb, ask buttons, onboarding, welcome page and help."}
                </span>
              </span>
              <input type="checkbox" checked={form.enabled} disabled={m.isPending}
                onChange={(e) => { const next = { ...form, enabled: e.target.checked }; setForm(next); m.mutate(next); }}
                className="h-6 w-11 shrink-0 accent-primary" />
            </label>
          </section>
          <section className="panel space-y-2.5 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Spend · {d.month}</p>
              <BallerOrb size={28} mood={pct >= 100 ? "resting" : "idle"} />
            </div>
            <p className="flex items-baseline gap-2"><span className="font-display text-5xl leading-none">{usd(d.spentMicros)}</span><span className="text-sm text-muted-foreground">of ${d.capUsd} hard stop</span></p>
            <span className="block h-2.5 overflow-hidden rounded-full bg-muted"><span className="baller-gold-btn block h-full rounded-full" style={{ width: `${Math.max(1, pct)}%` }} /></span>
            <p className="text-[13px] text-muted-foreground">On pace for about {usd(d.paceMicros)} this month. Alerts at ${d.alerts.join(" and $")}.</p>
          </section>
          <section className="grid grid-cols-2 gap-2">
            <Stat label="Quick answers" value={d.quick.count.toLocaleString()} sub={usd(d.quick.micros)} />
            <Stat label="Deep breakdowns" value={d.deep.count.toLocaleString()} sub={usd(d.deep.micros)} />
            <Stat label="People using him" value={String(d.people)} sub="this month" />
            <Stat label="Rated helpful" value={d.helpfulPct == null ? "—" : `${d.helpfulPct}%`} sub="of rated answers" />
          </section>
          <section className="panel flex items-center justify-between p-3 text-sm">
            <span>Your own use (no daily limit)</span>
            <b>{d.mine.count} · {d.mine.deep} deep · {usd(d.mine.micros)}</b>
          </section>
          <section className="panel space-y-3 p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Settings</p>
            <label className="flex items-center justify-between gap-3 text-sm">
              <span>Quick questions a day</span>
              <input type="number" min={0} max={50} value={form.quick} onChange={(e) => setForm({ ...form, quick: Math.max(0, Math.min(50, Number(e.target.value) || 0)) })} className="h-10 w-20 rounded-lg border border-border bg-surface-2 px-2 text-right" />
            </label>
            <label className="flex items-center justify-between gap-3 text-sm">
              <span>Deep breakdowns a day</span>
              <input type="number" min={0} max={20} value={form.deep} onChange={(e) => setForm({ ...form, deep: Math.max(0, Math.min(20, Number(e.target.value) || 0)) })} className="h-10 w-20 rounded-lg border border-border bg-surface-2 px-2 text-right" />
            </label>
            <button type="button" disabled={m.isPending} onClick={() => m.mutate(form)} className="min-h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">Save</button>
            <p className="text-[12px] text-muted-foreground">The ${d.capUsd} monthly stop is fixed in code so it can't be raised by accident.</p>
          </section>
        </div>
      ) : null}
    </AdminShell>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="panel p-3">
      <p className="text-[12px] text-muted-foreground">{label}</p>
      <p className="font-display text-3xl leading-none">{value}</p>
      <p className="text-[12px] text-muted-foreground">{sub}</p>
    </div>
  );
}
