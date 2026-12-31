/**
 * Rebuild visual system (Dec 22, 2026) — the pieces every Rebuild screen is built from. Styles are the
 * `.rb-*` rules at the end of styles.css; the idea and its rules are written there.
 *
 * Use these instead of stacking <Panel>s: a Section for a group, a list of PlayerRows on the page,
 * a StatStrip for the numbers that matter, a CapBar / RankScale / Spark where a picture says it
 * faster, AlertRow for anything that needs the user, and `celebrate()` for moments worth a beat.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import type { Player, Team } from "@/lib/rebuild/types";
import { Face, readableOn } from "./kit";

// ---------------------------------------------------------------- team colors

function rgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return null;
  const n = parseInt(m[1] as string, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const lum = (c: [number, number, number]) => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
const hex = (c: [number, number, number]) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

/**
 * A team's colors as CSS variables for the Rebuild root. `--tm-ink` is the color used for thin
 * marks and text on the dark page: the primary when it's bright enough, else the secondary, else
 * the primary lifted toward white (a navy stripe would vanish on black).
 */
export function teamVars(team: Team | undefined): CSSProperties {
  if (!team) return {};
  const a = rgb(team.c);
  const b = rgb(team.c2);
  let ink = team.c;
  if (a && lum(a) < 0.34) {
    if (b && lum(b) >= 0.34 && lum(b) < 0.93) ink = team.c2;
    else ink = hex(a.map((v) => v + (255 - v) * 0.55) as [number, number, number]);
  }
  // A secondary too close to the primary gives no pinstripe: fall back to white or near-black.
  let two = team.c2;
  if (a && b && Math.abs(lum(a) - lum(b)) < 0.12) two = lum(a) > 0.5 ? "#111111" : "#f4f4f4";
  return { "--tm": team.c, "--tm2": two, "--tm-ink": ink, "--tm-on": readableOn(team.c) } as CSSProperties;
}

// ---------------------------------------------------------------- structure

/** A titled group on the page: stripe tick, title, hash-mark rule. No box. */
export function Section({ title, action, children, className = "" }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rb-sec ${className}`}>
      {(title || action) && (
        <header className="rb-sec-h">
          {title && (
            <>
              <i className="rb-tick" aria-hidden />
              <h2>{title}</h2>
            </>
          )}
          <span className="rb-hash" aria-hidden />
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

/** Small text button for a section's header ("All 53", "Open"). */
export function SecLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-8 shrink-0 items-center gap-0.5 text-xs font-semibold text-primary">
      {children}
      <ChevronRight className="h-3.5 w-3.5" aria-hidden />
    </button>
  );
}

/** Views inside a screen, as underlined tabs (scrolls sideways when they don't fit). */
export function Tabs<T extends string>({ value, options, onChange, className = "" }: { value: T; options: { v: T; label: string; count?: number | undefined }[]; onChange: (v: T) => void; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  // Keep the chosen tab on screen when the row scrolls.
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [value]);
  return (
    <div ref={ref} role="tablist" className={`rb-tabs ${className}`} data-no-pull data-no-swipe-back>
      {options.map((o) => (
        <button key={o.v} type="button" role="tab" aria-selected={value === o.v} onClick={() => onChange(o.v)} className="rb-tab">
          {o.label}
          {o.count != null && <span className="ml-1 font-sans text-[11px] font-semibold tabular-nums text-muted-foreground">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** The one main action of a screen. */
export function Cta({ children, onClick, disabled, icon: Icon, sub, className = "" }: { children: ReactNode; onClick: () => void; disabled?: boolean | undefined; icon?: LucideIcon; sub?: ReactNode; className?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`rb-cta ${className}`}>
      {Icon && <Icon className="h-5 w-5 shrink-0" aria-hidden />}
      <span className="min-w-0 text-center">
        <span className="block">{children}</span>
        {sub && <span className="mt-0.5 block font-sans text-[11px] font-semibold tracking-normal opacity-80">{sub}</span>}
      </span>
    </button>
  );
}

export function Ghost({ children, onClick, disabled, icon: Icon, className = "" }: { children: ReactNode; onClick: () => void; disabled?: boolean | undefined; icon?: LucideIcon; className?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`rb-ghost disabled:opacity-50 ${className}`}>
      {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden />}
      {children}
    </button>
  );
}

// ---------------------------------------------------------------- numbers

/** Up or down, with the sign. Nothing for zero unless `zero` is given. */
export function Delta({ v, unit = "", zero, className = "" }: { v: number; unit?: string; zero?: string; className?: string }) {
  if (!v) return zero ? <span className={`text-xs text-muted-foreground ${className}`}>{zero}</span> : null;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-bold tabular-nums ${v > 0 ? "text-success" : "text-destructive"} ${className}`}>
      <span aria-hidden>{v > 0 ? "▲" : "▼"}</span>
      {Math.abs(v)}
      {unit}
    </span>
  );
}

export interface StatCell {
  label: string;
  /** Beside the number: the "?" of a hard word (hard.tsx). The label has no room for it. */
  help?: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "bad" | "good" | "gold" | undefined;
  onClick?: (() => void) | undefined;
}

/** The few numbers that matter on a screen, side by side with hairlines between. No boxes. */
export function StatStrip({ cells, className = "" }: { cells: StatCell[]; className?: string }) {
  return (
    <div className={`ps-paper ps-strip grid divide-x divide-border/70 ${className}`} style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}>
      {cells.map((c) => {
        const body = (
          <>
            <span className="block truncate text-[11px] font-semibold text-muted-foreground">{c.label}</span>
            <span className={`rb-num mt-1 block truncate text-[1.7rem] ${c.tone === "bad" ? "text-destructive" : c.tone === "good" ? "text-success" : c.tone === "gold" ? "text-primary" : ""}`}>
              {c.value}
              {c.help}
            </span>
            {c.sub != null && <span className="ps-sub mt-0.5 block truncate text-[11px] text-muted-foreground">{c.sub}</span>}
          </>
        );
        return c.onClick ? (
          <button key={c.label} type="button" onClick={c.onClick} className="min-w-0 px-2.5 py-1 text-left first:pl-0 active:opacity-70">
            {body}
          </button>
        ) : (
          <div key={c.label} className="min-w-0 px-2.5 py-1 first:pl-0">
            {body}
          </div>
        );
      })}
    </div>
  );
}

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
export { ordinal };

/** Where something ranks among the 32 teams: a 32-tick scale with a marker, best on the left. */
export function RankScale({ label, value, rank, of = 32, className = "" }: { label: string; value?: ReactNode; rank: number; of?: number; className?: string }) {
  const tone = rank <= Math.ceil(of / 4) ? "text-success" : rank > of - Math.ceil(of / 4) ? "text-destructive" : "text-muted-foreground";
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="truncate text-xs font-semibold">{label}</span>
        <span className="shrink-0 text-xs tabular-nums">
          {value != null && <span className="rb-num mr-1.5 text-base">{value}</span>}
          <span className={`font-semibold ${tone}`}>{ordinal(rank)}</span>
        </span>
      </div>
      <div className="rb-rank">
        <i style={{ left: `${((rank - 1) / Math.max(1, of - 1)) * 100}%` }} />
      </div>
    </div>
  );
}

export interface BarPart {
  label: string;
  v: number;
  /** A CSS color (a token var or a team var). */
  color: string;
}

/** One stacked bar: where a total goes. Parts under 1.5% of the total are drawn but not labelled. */
export function StackBar({ parts, total, height = 14, className = "" }: { parts: BarPart[]; total: number; height?: number; className?: string }) {
  const sum = Math.max(total, parts.reduce((s, p) => s + Math.max(0, p.v), 0), 1);
  return (
    <div className={className}>
      <div className="ps-bar flex w-full overflow-hidden bg-surface-2" style={{ height }}>
        {parts.map((p) => (p.v > 0 ? <div key={p.label} title={p.label} style={{ width: `${(p.v / sum) * 100}%`, background: p.color }} className="h-full border-r border-background last:border-0" /> : null))}
      </div>
    </div>
  );
}

export function Legend({ parts, fmt }: { parts: BarPart[]; fmt: (v: number) => string }) {
  return (
    <div className="ps-legend mt-2 flex flex-wrap gap-x-3.5 gap-y-1">
      {parts
        .filter((p) => p.v > 0)
        .map((p) => (
          <span key={p.label} className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <i className="h-2 w-2 shrink-0" style={{ background: p.color }} aria-hidden />
            {p.label} <span className="font-semibold tabular-nums text-foreground">{fmt(p.v)}</span>
          </span>
        ))}
    </div>
  );
}

/** A thin 0–100 meter. */
export function Meter({ v, max = 100, color = "var(--tm-ink)", className = "" }: { v: number; max?: number; color?: string; className?: string }) {
  return (
    <div className={`ps-bar h-1 w-full bg-surface-2 ${className}`}>
      <div className="h-full" style={{ width: `${Math.max(0, Math.min(100, (v / max) * 100))}%`, background: color }} />
    </div>
  );
}

/** Two sides compared on one line: bars grow out from the middle toward the bigger number. */
export function Versus({ label, a, b, fmt = String, lowerWins = false }: { label: ReactNode; a: number; b: number; fmt?: (v: number) => string; lowerWins?: boolean }) {
  // A negative number (yards lost) gets no bar: a bar means how much, never how little.
  const top = Math.max(a, b, 1);
  const wide = (v: number) => `${(Math.max(0, v) / top) * 100}%`;
  const aw = lowerWins ? a < b : a > b;
  const bw = lowerWins ? b < a : b > a;
  return (
    <div className="grid grid-cols-[2.6rem_minmax(0,1fr)_auto_minmax(0,1fr)_2.6rem] items-center gap-2 py-1">
      <span className={`rb-num text-right text-lg ${aw ? "" : "text-muted-foreground"}`}>{fmt(a)}</span>
      <span className="flex h-1.5 justify-end bg-surface-2">
        <i className="h-full" style={{ width: wide(a), background: aw ? "var(--foreground)" : "var(--muted-foreground)", opacity: aw ? 1 : 0.45 }} />
      </span>
      <span className="w-[4.9rem] text-center text-[11px] font-semibold leading-tight text-muted-foreground">{label}</span>
      <span className="flex h-1.5 bg-surface-2">
        <i className="h-full" style={{ width: wide(b), background: bw ? "var(--foreground)" : "var(--muted-foreground)", opacity: bw ? 1 : 0.45 }} />
      </span>
      <span className={`rb-num text-lg ${bw ? "" : "text-muted-foreground"}`}>{fmt(b)}</span>
    </div>
  );
}

/** A tiny line of a number over time (ratings by year, cap by year). */
export function Spark({ points, w = 64, h = 22, className = "" }: { points: number[]; w?: number; h?: number; className?: string }) {
  if (points.length < 2) return null;
  const lo = Math.min(...points);
  const hi = Math.max(...points);
  const span = Math.max(1, hi - lo);
  const xy = points.map((v, i) => [2 + (i / (points.length - 1)) * (w - 4), h - 3 - ((v - lo) / span) * (h - 6)] as const);
  const up = (points.at(-1) as number) >= (points[0] as number);
  const last = xy.at(-1) as readonly [number, number];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className={`shrink-0 ${className}`} aria-hidden>
      <polyline points={xy.map((p) => p.join(",")).join(" ")} fill="none" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" className={up ? "stroke-success" : "stroke-destructive"} />
      <circle cx={last[0]} cy={last[1]} r="2.2" className={up ? "fill-success" : "fill-destructive"} />
    </svg>
  );
}

/** Last results as blocks, oldest first: win filled, loss hollow, tie half. */
export function Form({ results, className = "" }: { results: ("W" | "L" | "T")[]; className?: string }) {
  if (!results.length) return null;
  return (
    <span className={`inline-flex items-center gap-[3px] ${className}`} aria-label={`Last ${results.length}: ${results.join(" ")}`}>
      {results.map((r, i) => (
        <i key={i} className={`h-3 w-[7px] ${r === "W" ? "bg-success" : r === "T" ? "bg-muted-foreground" : "border border-destructive/80"}`} style={{ transform: "skewX(-18deg)" }} />
      ))}
    </span>
  );
}

// ---------------------------------------------------------------- players

/** Overall as a plate off the depth board. */
export function Plate({ v, size = "md", className = "" }: { v: number | string; size?: "sm" | "md" | "lg" | "xl"; className?: string }) {
  const n = typeof v === "number" ? v : NaN;
  const tier = !Number.isFinite(n) ? "starter" : n >= 90 ? "elite" : n >= 82 ? "star" : n >= 74 ? "starter" : "depth";
  const dims = size === "xl" ? "h-14 min-w-14 text-[2.4rem] px-1.5" : size === "lg" ? "h-10 min-w-11 text-[1.7rem] px-1" : size === "sm" ? "h-[1.35rem] min-w-[1.7rem] text-[.95rem] px-0.5" : "h-7 min-w-8 text-xl px-0.5";
  return (
    <span data-tier={tier} className={`rb-plate ${dims} ${className}`}>
      {v}
    </span>
  );
}

export type RowTone = "hurt" | "gold" | "team" | undefined;

/**
 * A player on a list: position tab (its left edge carries a flag: red = hurt, gold = needs a
 * decision), face, name with one quiet line under it, and whatever the screen decides goes right.
 */
export function PlayerRow({ p, team, sub, note, right, onClick, tone, dim, tag, size = 36 }: { p: Player; team?: Team | undefined; sub?: ReactNode; /** A second line that wraps instead of cutting off (reasons, explanations). */ note?: ReactNode; right?: ReactNode; onClick?: (() => void) | undefined; tone?: RowTone; dim?: boolean | undefined; tag?: ReactNode; size?: number }) {
  const hurt = !!(p.inj && p.inj.w > 0);
  const body = (
    <>
      <span className="rb-pos" data-tone={tone ?? (hurt ? "hurt" : undefined)}>
        {p.p}
      </span>
      <Face p={p} team={team} size={size} className="!rounded-md" />
      <span className="min-w-0 flex-1">
        <span className="fr-line flex min-w-0 items-center gap-1.5 overflow-hidden">
          <span className={`fr-name min-w-0 truncate text-sm font-semibold ${dim ? "text-muted-foreground" : ""}`}>{p.n}</span>
          {tag}
        </span>
        {sub != null && <span className="block truncate text-xs text-muted-foreground">{sub}</span>}
        {note != null && note !== "" && <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{note}</span>}
      </span>
      {right}
    </>
  );
  const cls = "flex w-full items-center gap-2.5 py-2 text-left";
  return onClick ? (
    <button type="button" onClick={onClick} className={`${cls} active:bg-surface-2/60`}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** A small flag next to a name ("Contract year", "IR", "Rookie"). */
export function Flag({ children, tone }: { children: ReactNode; tone?: "bad" | "gold" | "good" | undefined }) {
  const c = tone === "bad" ? "border-destructive/60 text-destructive" : tone === "gold" ? "border-primary/60 text-primary" : tone === "good" ? "border-success/60 text-success" : "border-border text-muted-foreground";
  return <span data-tone={tone} className={`ps-flag shrink-0 border px-1 py-px text-[10px] font-bold leading-tight ${c}`}>{children}</span>;
}

// ---------------------------------------------------------------- alerts

export function AlertRow({ tone, icon: Icon, title, detail, onClick, right }: { tone?: "bad" | "warn" | "good" | "team" | undefined; icon?: LucideIcon | undefined; title: ReactNode; detail?: ReactNode; onClick?: (() => void) | undefined; right?: ReactNode }) {
  const body = (
    <>
      {Icon && <Icon className={`h-4 w-4 shrink-0 ${tone === "bad" ? "text-destructive" : tone === "warn" ? "text-warning" : tone === "good" ? "text-success" : "text-muted-foreground"}`} aria-hidden />}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold leading-snug">{title}</span>
        {detail != null && <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{detail}</span>}
      </span>
      {right}
      {onClick && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} data-tone={tone} className="rb-alert active:bg-surface-2">
      {body}
    </button>
  ) : (
    <div data-tone={tone} className="rb-alert">
      {body}
    </div>
  );
}

export function Empty({ title, hint, action }: { title: string; hint?: ReactNode; action?: ReactNode }) {
  return (
    <div className="border border-dashed border-border px-4 py-8 text-center">
      <div className="font-display text-lg">{title}</div>
      {hint != null && <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">{hint}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- moments

export interface Moment {
  /** The stamp: "Signed", "Traded", "Drafted", "Win". */
  tag: string;
  title: string;
  sub?: string | undefined;
  tone?: "team" | "gold" | "bad" | undefined;
}

let seq = 0;
const listeners = new Set<(m: (Moment & { id: number }) | null) => void>();

/** Mark a moment that matters (a signing, a trade, a pick, a win). Shows for under two seconds and never blocks a tap. */
export function celebrate(m: Moment) {
  const item = { ...m, id: ++seq };
  for (const l of listeners) l(item);
}

/** Mounted once in the Rebuild shell. */
export function MomentHost() {
  const [m, setM] = useState<(Moment & { id: number }) | null>(null);
  useEffect(() => {
    listeners.add(setM);
    return () => void listeners.delete(setM);
  }, []);
  useEffect(() => {
    if (!m) return;
    const t = window.setTimeout(() => setM((cur) => (cur?.id === m.id ? null : cur)), 1750);
    return () => window.clearTimeout(t);
  }, [m]);
  if (!m) return null;
  return (
    <div className="rb-moment" role="status" aria-live="polite">
      <div key={m.id} className="rb-moment-in">
        <span className="rb-moment-tag" data-tone={m.tone === "team" ? undefined : m.tone}>
          {m.tag}
        </span>
        <span className="min-w-0 px-3 py-1.5">
          <span className="block truncate text-sm font-bold">{m.title}</span>
          {m.sub && <span className="block truncate text-xs text-muted-foreground">{m.sub}</span>}
        </span>
      </div>
    </div>
  );
}

/** A number that rolls to its new value when it changes (rating jumps, cap space). Instant under reduced motion. */
export function CountUp({ v, fmt = (n: number) => String(Math.round(n)), ms = 450, className = "" }: { v: number; fmt?: (n: number) => string; ms?: number; className?: string }) {
  const [shown, setShown] = useState(v);
  const from = useRef(v);
  useEffect(() => {
    const start = from.current;
    if (start === v) return;
    if (typeof window === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      from.current = v;
      setShown(v);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = 1 - (1 - k) ** 3;
      setShown(start + (v - start) * e);
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = v;
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      from.current = v;
    };
  }, [v, ms]);
  return <span className={className}>{fmt(shown)}</span>;
}
