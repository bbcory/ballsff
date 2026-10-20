import { useId, type ReactNode } from "react";
import { Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { RANGE_LABEL, type ChartRange } from "@/lib/chart-series";

/* Shared chart kit: glowing lines, bold bars, quiet grid. Missing values render as gaps. */

export function ChartCard({ title, takeaway, right, children }: { title: string; takeaway?: string | null; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="chart-card rounded-2xl border border-border bg-surface-1 p-3">
      <div className="mb-2 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">{title}</h3>
          {takeaway && <p className="mt-0.5 text-[13px] font-semibold leading-snug">{takeaway}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function RangeTabs({ value, onChange, options = ["l5", "l10", "season"] }: { value: ChartRange; onChange: (r: ChartRange) => void; options?: ChartRange[] }) {
  return (
    <div className="flex shrink-0 rounded-full bg-surface-2 p-0.5 text-[10px] font-bold uppercase">
      {options.map((o) => (
        <button key={o} type="button" onClick={() => onChange(o)} className={`rounded-full px-2 py-1 transition-colors ${value === o ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
          {RANGE_LABEL[o]}
        </button>
      ))}
    </div>
  );
}

function TipBox({ active, payload }: { active?: boolean; payload?: { payload: { tip?: string; label: string; value: number | null } }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0]!.payload;
  return (
    <div className="rounded-lg border border-border bg-popover px-2 py-1.5 text-[11px] shadow-lg">
      <span className="block font-semibold">{p.tip ?? p.label}</span>
      <span className="block font-display text-base tabular-nums text-primary">{p.value ?? "—"}</span>
    </div>
  );
}

export type BarPoint = { label: string; value: number | null; tip?: string; muted?: boolean };

/** Bold bars with a dashed average line. Null values leave an empty slot. */
export function TrendBars({ data, average, height = 150 }: { data: BarPoint[]; average?: number | null; height?: number }) {
  const id = useId().replace(/:/g, "");
  return (
    <div style={{ height }} className="-mx-1">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: -22, bottom: 0 }}>
          <defs>
            <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={1} />
              <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.35} />
            </linearGradient>
            <filter id={`f${id}`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" /></filter>
          </defs>
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} />
          <YAxis tickLine={false} axisLine={false} width={40} tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} />
          <Tooltip cursor={{ fill: "color-mix(in oklab, var(--foreground) 6%, transparent)" }} content={<TipBox />} />
          {average != null && <ReferenceLine y={average} stroke="var(--chart-3)" strokeDasharray="4 4" strokeOpacity={0.9} style={{ filter: `url(#f${id})` }} />}
          {average != null && <ReferenceLine y={average} stroke="var(--chart-3)" strokeDasharray="4 4" />}
          <Bar dataKey="value" radius={[5, 5, 2, 2]} maxBarSize={22} animationDuration={500}>
            {data.map((d, i) => <Cell key={i} fill={`url(#g${id})`} fillOpacity={d.muted ? 0.4 : 1} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Horizontal range band: fast → typical → slow, with a "now" marker. */
export function RangeBand({ low, mid, high, now, unit, nowLabel = "Now" }: { low: number; mid: number; high: number; now?: number | null; unit: string; nowLabel?: string }) {
  const max = Math.max(high, now ?? 0) * 1.15 || 1;
  const pct = (v: number) => `${Math.min(100, (v / max) * 100)}%`;
  return (
    <div className="pt-5">
      <div className="relative h-3 rounded-full bg-surface-2">
        <div className="absolute inset-y-0 rounded-full bg-gradient-to-r from-success/70 via-warning/70 to-destructive/70" style={{ left: pct(low), width: `calc(${pct(high)} - ${pct(low)})` }} />
        <div className="absolute -top-1 h-5 w-0.5 rounded bg-foreground" style={{ left: pct(mid) }} />
        {now != null && (
          <div className="absolute -top-5 -translate-x-1/2 text-center" style={{ left: pct(now) }}>
            <span className="block whitespace-nowrap rounded bg-primary px-1 text-[9px] font-bold uppercase text-primary-foreground">{nowLabel} {now}{unit}</span>
            <span className="mx-auto block h-6 w-0.5 bg-primary shadow-[0_0_8px_var(--primary)]" />
          </div>
        )}
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] text-muted-foreground tabular-nums">
        <span>Fast {low}{unit}</span><span className="font-semibold text-foreground">Typical {mid}{unit}</span><span>Slow {high}{unit}</span>
      </div>
    </div>
  );
}

/** Three-stage comparison (e.g. before → while hurt → back). */
export function StageBars({ stages }: { stages: { label: string; value: number | null }[] }) {
  const max = Math.max(1, ...stages.map((s) => s.value ?? 0));
  return (
    <div className="grid grid-cols-3 items-end gap-2">
      {stages.map((s, i) => (
        <div key={s.label} className="text-center">
          <span className="block font-display text-base tabular-nums">{s.value ?? "—"}</span>
          <div className="mx-auto flex h-16 w-full max-w-12 items-end rounded-md bg-surface-2">
            {s.value != null && <div className={`w-full rounded-md ${i === 1 ? "bg-destructive/80" : "bg-primary"}`} style={{ height: `${Math.max(6, (s.value / max) * 100)}%` }} />}
          </div>
          <span className="mt-1 block text-[10px] uppercase tracking-wide text-muted-foreground">{s.label}</span>
        </div>
      ))}
    </div>
  );
}

/** Percentile bar vs position, raw value second. */
export function PercentileBar({ label, pct, raw, barClass = "bg-primary" }: { label: string; pct: number | null; raw?: string | null; barClass?: string }) {
  return (
    <div>
      <div className="flex items-baseline gap-2 text-[11px]">
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {raw && <span className="max-w-[45%] truncate text-muted-foreground">{raw}</span>}
        <span className="w-12 text-right font-bold tabular-nums">{pct == null ? "—" : `${pct}th`}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
        {pct != null && <div className={`h-full rounded-full ${barClass}`} style={{ width: `${pct}%` }} />}
      </div>
    </div>
  );
}
