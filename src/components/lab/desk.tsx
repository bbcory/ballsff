/**
 * The Lab "data desk" kit (Nov 2026 rework). Dense, terminal-style pieces every Lab screen
 * shares: section heads with a hairline rule, desk panels, tables with aligned numbers,
 * sparklines, up/down deltas, stat strips and range bars.
 *
 * Rules: numbers are tabular and right-aligned; the Lab accent (--lab) marks what's selected
 * or leading; green/red (success/destructive) only ever mean good/bad. No other colors.
 */
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

/** Mono kicker with a hairline rule, optional link on the right ("All →"). */
export function DeskHead({ label, to, more = "All", right, className }: { label: ReactNode; to?: string | undefined; more?: string | undefined; right?: ReactNode; className?: string | undefined }) {
  return (
    <div className={cn("desk-head", className)}>
      <span className="desk-kicker">{label}</span>
      <span className="desk-rule" aria-hidden="true" />
      {right}
      {to ? (
        <Link to={to as never} className="desk-more">
          {more}<ChevronRight className="h-3 w-3" />
        </Link>
      ) : null}
    </div>
  );
}

/** A desk panel: hairline border, no glow. */
export function Desk({ children, className, flush }: { children: ReactNode; className?: string | undefined; flush?: boolean | undefined }) {
  return <section className={cn("desk-panel", flush ? "" : "p-3", className)}>{children}</section>;
}

export interface DeskCol<T> {
  key: string;
  label: ReactNode;
  /** Numbers right-aligned by default. */
  align?: "left" | "right" | "center";
  /** Tailwind width class, e.g. "w-12". */
  w?: string;
  cell: (row: T, i: number) => ReactNode;
  /** Hide this column on narrow phones. */
  wide?: boolean;
}

/** Dense table: sticky mono header, hairline rows, tap a row to open it. */
export function DeskTable<T>({ cols, rows, rowKey, onRow, empty = "Nothing here yet.", rank, className }: {
  cols: DeskCol<T>[];
  rows: T[];
  rowKey: (row: T, i: number) => string;
  onRow?: (row: T) => void;
  empty?: ReactNode;
  /** Show a rank number column. */
  rank?: boolean;
  className?: string;
}) {
  if (!rows.length) return <p className="desk-empty">{empty}</p>;
  const align = (c: DeskCol<T>) => (c.align === "left" ? "text-left" : c.align === "center" ? "text-center" : "text-right");
  return (
    <div className={cn("desk-table-wrap", className)}>
      <table className="desk-table">
        <thead>
          <tr>
            {rank ? <th className="w-6 text-right">#</th> : null}
            {cols.map((c) => <th key={c.key} className={cn(align(c), c.w, c.wide && "max-sm:hidden")}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={rowKey(r, i)} onClick={onRow ? () => onRow(r) : undefined} className={onRow ? "desk-row-tap" : undefined} tabIndex={onRow ? 0 : undefined}
              onKeyDown={onRow ? (e) => { if (e.key === "Enter") onRow(r); } : undefined}>
              {rank ? <td className="desk-dim text-right">{i + 1}</td> : null}
              {cols.map((c) => <td key={c.key} className={cn(align(c), c.w, c.wide && "max-sm:hidden")}>{c.cell(r, i)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Tiny line (or bars) of recent values. The last point is marked. */
export function Spark({ values, w = 52, h = 16, bars, tone = "lab", label }: { values: Array<number | null>; w?: number | undefined; h?: number | undefined; bars?: boolean | undefined; tone?: "lab" | "good" | "bad" | "dim" | undefined; label?: string | undefined }) {
  const v = values.map((x) => (x == null || !Number.isFinite(x) ? null : x));
  const nums = v.filter((x): x is number => x != null);
  if (nums.length < 2) return <span className="desk-dim text-[10px]">—</span>;
  const max = Math.max(...nums), min = bars ? 0 : Math.min(...nums);
  const span = max - min || 1;
  const step = v.length > 1 ? w / (v.length - 1) : w;
  const y = (x: number) => h - 2 - ((x - min) / span) * (h - 4);
  const cls = `desk-spark desk-spark-${tone}`;
  if (bars) {
    const bw = Math.max(2, w / v.length - 2);
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={cls} role="img" aria-label={label ?? `Last ${nums.length}: ${nums.join(", ")}`}>
        {v.map((x, i) => x == null ? null : <rect key={i} x={i * (w / v.length) + 1} y={y(x)} width={bw} height={h - y(x)} rx={1} className={i === v.length - 1 ? "desk-spark-last" : undefined} />)}
      </svg>
    );
  }
  const pts = v.map((x, i) => (x == null ? null : `${(i * step).toFixed(1)},${y(x).toFixed(1)}`)).filter(Boolean).join(" ");
  const lastI = v.length - 1 - [...v].reverse().findIndex((x) => x != null);
  const last = v[lastI];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={cls} role="img" aria-label={label ?? `Last ${nums.length}: ${nums.join(", ")}`}>
      <polyline points={pts} fill="none" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      {last != null ? <circle cx={lastI * step} cy={y(last)} r={2} className="desk-spark-last" /> : null}
    </svg>
  );
}

/** ▲/▼ change. Green when it's good news (invert for things where lower is better). */
export function Delta({ v, suffix = "", digits = 1, invert, zero = "—" }: { v: number | null | undefined; suffix?: string | undefined; digits?: number | undefined; invert?: boolean | undefined; zero?: string | undefined }) {
  if (v == null || !Number.isFinite(v) || Math.abs(v) < 10 ** -digits / 2) return <span className="desk-dim">{zero}</span>;
  const up = v > 0;
  const good = invert ? !up : up;
  return <span className={good ? "desk-up" : "desk-down"}>{up ? "▲" : "▼"}{Math.abs(v).toFixed(digits)}{suffix}</span>;
}

/** One cell of a stat strip. */
export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "good" | "bad" | "lab" | undefined }) {
  return (
    <div className="desk-stat">
      <span className="desk-stat-label">{label}</span>
      <span className={cn("desk-stat-value", tone === "good" && "desk-up", tone === "bad" && "desk-down", tone === "lab" && "desk-lab")}>{value}</span>
      {sub != null ? <span className="desk-stat-sub">{sub}</span> : null}
    </div>
  );
}

/** A row of stats split by hairlines; wraps to two rows on phones. */
export function StatStrip({ children, cols = 3 }: { children: ReactNode; cols?: 2 | 3 | 4 | 6 }) {
  return <div className={cn("desk-strip", cols === 2 ? "grid-cols-2" : cols === 4 ? "grid-cols-2 sm:grid-cols-4" : cols === 6 ? "grid-cols-3 sm:grid-cols-6" : "grid-cols-3")}>{children}</div>;
}

/** Position tag in the desk style. */
export function PosTag({ pos }: { pos: string }) {
  return <span className="desk-pos">{pos}</span>;
}

/** Floor – projection – ceiling on one line, scaled to `max`. */
export function RangeBar({ floor, median, ceiling, max }: { floor: number | null; median: number; ceiling: number | null; max: number }) {
  const at = (x: number) => `${Math.max(0, Math.min(100, (x / Math.max(1, max)) * 100))}%`;
  return (
    <div className="desk-range" role="img" aria-label={`Floor ${floor ?? "—"}, projection ${median}, ceiling ${ceiling ?? "—"}`}>
      {floor != null && ceiling != null ? <span className="desk-range-band" style={{ left: at(floor), width: `calc(${at(ceiling)} - ${at(floor)})` }} /> : null}
      <span className="desk-range-mid" style={{ left: at(median) }} />
    </div>
  );
}

/** Mono number, one decimal by default. */
export function Num({ v, digits = 1, dim }: { v: number | null | undefined; digits?: number | undefined; dim?: boolean | undefined }) {
  if (v == null || !Number.isFinite(v)) return <span className="desk-dim">—</span>;
  return <span className={cn("desk-num", dim && "desk-dim")}>{v.toFixed(digits)}</span>;
}
