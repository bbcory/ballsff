import { useId, type ReactNode } from "react";
import { Bar, BarChart, Cell, PolarAngleAxis, PolarGrid, Radar, RadarChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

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

/** Two-sided win meter: left team vs right team, glowing split. */
export function WinMeter({ left, leftLabel, rightLabel }: { left: number; leftLabel: string; rightLabel: string }) {
  const l = Math.max(0, Math.min(100, Math.round(left)));
  return (
    <div>
      <div className="flex justify-between text-[11px] font-bold">
        <span className="text-primary">{leftLabel} · {l}%</span>
        <span className="text-muted-foreground">{100 - l}% · {rightLabel}</span>
      </div>
      <div className="mt-1 flex h-3 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-l-full bg-primary shadow-[0_0_10px_var(--primary)] transition-[width] duration-500" style={{ width: `${l}%` }} />
        <div className="h-full flex-1 bg-muted-foreground/30" />
      </div>
    </div>
  );
}

/** Ranked value curve; alternating tier colors make the drop-offs obvious. */
export function ValueCurve({ points, height = 110 }: { points: { label: string; value: number; tier: number; tip?: string }[]; height?: number }) {
  return (
    <div style={{ height }} className="-mx-1">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={points} margin={{ top: 4, right: 4, left: -26, bottom: 0 }} barCategoryGap={1}>
          <XAxis dataKey="label" hide />
          <YAxis tickLine={false} axisLine={false} width={40} tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} />
          <Tooltip cursor={{ fill: "color-mix(in oklab, var(--foreground) 6%, transparent)" }} content={<TipBox />} />
          <Bar dataKey="value" radius={[3, 3, 0, 0]} animationDuration={500}>
            {points.map((p, i) => <Cell key={i} fill={p.tier % 2 === 0 ? "var(--lab)" : "var(--chart-1)"} fillOpacity={Math.max(0.45, 1 - p.tier * 0.08)} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Before → now comparison on one track. */
export function ShiftBar({ before, now, max = 100, unit = "%", up }: { before: number | null; now: number | null; max?: number; unit?: string; up: boolean }) {
  const w = (v: number) => `${Math.max(2, Math.min(100, (v / max) * 100))}%`;
  return (
    <div className="flex items-center gap-2">
      <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2">
        {before != null && <div className="absolute inset-y-0 left-0 rounded-full bg-muted-foreground/40" style={{ width: w(before) }} />}
        {now != null && <div className={`absolute inset-y-[3px] left-0 rounded-full ${up ? "bg-success shadow-[0_0_8px_var(--success)]" : "bg-destructive"}`} style={{ width: w(now) }} />}
      </div>
      <span className="w-20 text-right text-[10px] tabular-nums text-muted-foreground">{before ?? "—"}{unit} → <b className="text-foreground">{now ?? "—"}{unit}</b></span>
    </div>
  );
}

/** Split share bar (e.g. lead back vs backup). */
export function SplitBar({ a, b, aLabel, bLabel }: { a: number | null; b: number | null; aLabel: string; bLabel: string }) {
  const av = a ?? 0, bv = b ?? 0, rest = Math.max(0, 100 - av - bv);
  return (
    <div>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full bg-chart-1" style={{ width: `${av}%` }} />
        <div className="h-full bg-lab shadow-[0_0_8px_var(--lab)]" style={{ width: `${bv}%` }} />
        <div className="h-full" style={{ width: `${rest}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
        <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-chart-1" />{aLabel} {a ?? "—"}%</span>
        <span><span className="mr-1 inline-block h-2 w-2 rounded-full bg-lab" />{bLabel} {b ?? "—"}%</span>
      </div>
    </div>
  );
}

/** Floor–ceiling strip with a median dot, on a shared scale. */
export function RangeStrip({ floor, mid, ceiling, max, win }: { floor: number; mid: number; ceiling: number; max: number; win?: boolean }) {
  const p = (v: number) => `${Math.max(0, Math.min(100, (v / (max || 1)) * 100))}%`;
  return (
    <div className="relative h-3 rounded-full bg-surface-2">
      <div className={`absolute inset-y-0.5 rounded-full ${win ? "bg-success/50" : "bg-chart-1/40"}`} style={{ left: p(floor), width: `calc(${p(ceiling)} - ${p(floor)})` }} />
      <div className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background ${win ? "bg-success shadow-[0_0_8px_var(--success)]" : "bg-chart-1"}`} style={{ left: p(mid) }} />
    </div>
  );
}

/** Tappable horizontal bar list. */
export function HBarList({ items, active, onPick }: { items: { key: string; label: string; value: number }[]; active?: string | null; onPick?: (k: string) => void }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="space-y-1.5">
      {items.map((i) => (
        <button key={i.key} type="button" onClick={() => onPick?.(i.key)} className="flex w-full items-center gap-2 text-left">
          <span className={`w-24 shrink-0 truncate text-[11px] font-semibold ${active === i.key ? "text-primary" : "text-muted-foreground"}`}>{i.label}</span>
          <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2">
            <span className={`block h-full rounded-full ${active === i.key ? "bg-primary shadow-[0_0_8px_var(--primary)]" : "bg-destructive/70"}`} style={{ width: `${(i.value / max) * 100}%` }} />
          </span>
          <span className="w-6 text-right font-display text-sm tabular-nums">{i.value}</span>
        </button>
      ))}
    </div>
  );
}

/** Tiny inline sparkline (SVG, no chart lib). Nulls break the line. */
export function Sparkline({ values, className = "text-primary", width = 64, height = 20 }: { values: (number | null)[]; className?: string; width?: number; height?: number }) {
  const nums = values.filter((v): v is number => v != null);
  if (nums.length < 2) return null;
  const max = Math.max(...nums), min = Math.min(...nums), span = max - min || 1;
  const step = width / Math.max(1, values.length - 1);
  let d = "", pen = false;
  values.forEach((v, i) => {
    if (v == null) { pen = false; return; }
    const x = i * step, y = height - 2 - ((v - min) / span) * (height - 4);
    d += `${pen ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`; pen = true;
  });
  return <svg width={width} height={height} className={className} aria-hidden><path d={d} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ filter: "drop-shadow(0 0 3px currentColor)" }} /></svg>;
}

/** Mirrored comparison: left side vs right side share of the combined total. */
export function MirrorBar({ a, b }: { a: number; b: number }) {
  const t = Math.abs(a) + Math.abs(b) || 1;
  const l = (Math.abs(a) / t) * 100;
  return (
    <div className="mx-auto my-1 flex h-1.5 max-w-28 overflow-hidden rounded-full bg-surface-2">
      <div className={`h-full ${a >= b ? "bg-primary" : "bg-muted-foreground/40"}`} style={{ width: `${l}%` }} />
      <div className={`h-full flex-1 ${b > a ? "bg-primary" : "bg-muted-foreground/40"}`} />
    </div>
  );
}

/** Skill/strength shape. Each series is 0–100 per axis. Max 3 series. */
export function ShapeRadar({ axes, series, height = 220 }: { axes: string[]; series: { name: string; values: number[] }[]; height?: number }) {
  const colors = ["var(--primary)", "var(--muted-foreground)", "var(--chart-3)", "var(--chart-4)"];
  const data = axes.map((a, i) => Object.fromEntries([["axis", a], ...series.map((s, j) => [`s${j}`, Math.round(s.values[i] ?? 0)])]));
  return (
    <div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={data} outerRadius="72%">
            <PolarGrid stroke="var(--border)" />
            <PolarAngleAxis dataKey="axis" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} />
            {series.map((s, j) => <Radar key={s.name} name={s.name} dataKey={`s${j}`} stroke={colors[j]} fill={colors[j]} fillOpacity={j === 0 ? 0.3 : 0.12} strokeWidth={2} style={j === 0 ? { filter: `drop-shadow(0 0 4px ${colors[0]})` } : undefined} />)}
          </RadarChart>
        </ResponsiveContainer>
      </div>
      <div className="flex flex-wrap justify-center gap-3 text-[10px] text-muted-foreground">
        {series.map((s, j) => <span key={s.name}><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: colors[j] }} />{s.name}</span>)}
      </div>
    </div>
  );
}
