/**
 * Rebuild MLB — the pieces every baseball screen is built from ("the scoreboard in center field").
 * Styles are the `.mb-*` rules at the end of styles.css. Shared with the other sports: team colors as
 * structure, scoreboard numbers, open sections, hairline lists, square plates, one main action a screen.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, X, type LucideIcon } from "lucide-react";
import { readableOn } from "../kit";
import { teamVars } from "../ui";
import type { MlbSave } from "@/lib/rebuild/mlb/season";
import { ageOf } from "@/lib/rebuild/mlb/view";
import type { MPlayer, MTeam } from "@/lib/rebuild/mlb/types";

export function Section({ title, action, children, className = "" }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`mb-sec ${className}`}>
      {title && (
        <header className="mb-sec-h">
          <i className="mb-base" aria-hidden />
          <h2>{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
export function SecLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-8 shrink-0 items-center gap-0.5 text-xs font-semibold text-[var(--tm-ink)]">
      {children}
      <ChevronRight className="h-3.5 w-3.5" aria-hidden />
    </button>
  );
}
export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string; count?: number | undefined }[]; onChange: (v: T) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [value]);
  return (
    <div ref={ref} role="tablist" className="mb-tabs" data-no-pull data-no-swipe-back>
      {options.map((o) => (
        <button key={o.v} type="button" role="tab" aria-selected={value === o.v} onClick={() => onChange(o.v)} className="mb-tab">
          {o.label}
          {o.count ? <span className="ml-1 font-sans text-[11px] font-semibold tabular-nums text-primary">{o.count}</span> : null}
        </button>
      ))}
    </div>
  );
}
export function Cta({ children, onClick, disabled, sub, icon: Icon }: { children: ReactNode; onClick: () => void; disabled?: boolean | undefined; sub?: ReactNode; icon?: LucideIcon }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="mb-cta">
      {Icon && <Icon className="h-5 w-5 shrink-0" aria-hidden />}
      <span className="min-w-0 text-center">
        <span className="block">{children}</span>
        {sub && <span className="mt-1 block font-sans text-[11px] font-semibold leading-tight tracking-normal opacity-80">{sub}</span>}
      </span>
    </button>
  );
}
export function Ghost({ children, onClick, disabled, className = "" }: { children: ReactNode; onClick: () => void; disabled?: boolean | undefined; className?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`inline-flex min-h-11 items-center justify-center gap-1.5 border border-border px-3 text-center text-sm font-semibold leading-tight active:bg-surface-2 disabled:opacity-50 ${className}`}>
      {children}
    </button>
  );
}
/** A row's own action (white), never the gold one. */
export function RowBtn({ children, onClick, disabled, quiet }: { children: ReactNode; onClick: () => void; disabled?: boolean | undefined; quiet?: boolean }) {
  return (
    <button type="button" onClick={(e) => (e.stopPropagation(), onClick())} disabled={disabled} className={`min-h-9 shrink-0 px-3 text-xs font-semibold disabled:opacity-40 ${quiet ? "border border-border text-foreground" : "bg-foreground text-background"}`}>
      {children}
    </button>
  );
}
export function Chips<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none]" data-no-pull data-no-swipe-back>
      {options.map((o) => (
        <button key={o.v} type="button" onClick={() => onChange(o.v)} aria-pressed={value === o.v} className={`h-9 shrink-0 border px-3 text-[13px] font-semibold ${value === o.v ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A number hung on the board, each digit in its own slot. */
export function Slots({ v, size = "2rem", className = "" }: { v: string | number; size?: string; className?: string }) {
  return (
    <span className={`mb-slots ${className}`} style={{ "--slot": size } as React.CSSProperties} role="text" aria-label={String(v)}>
      {[...String(v)].map((c, i) => (/[0-9A-Z]/i.test(c) ? <b key={i} aria-hidden>{c}</b> : <i key={i} aria-hidden>{c === "-" ? "–" : c}</i>))}
    </span>
  );
}

export function Plate({ v, size = "md", className = "" }: { v: number | string; size?: "sm" | "md" | "lg" | "xl"; className?: string }) {
  const n = typeof v === "number" ? v : NaN;
  const tier = n >= 90 ? "elite" : n >= 80 ? "star" : n >= 62 || Number.isNaN(n) ? "reg" : "low";
  const dims = size === "xl" ? "h-14 min-w-14 text-[2.3rem] px-1.5" : size === "lg" ? "h-10 min-w-11 text-[1.6rem] px-1" : size === "sm" ? "h-[1.3rem] min-w-[1.7rem] text-[.92rem] px-1" : "h-7 min-w-8 text-xl px-1";
  return <span data-tier={tier} className={`mb-plate ${dims} ${className}`}>{v}</span>;
}

export function Mark({ team, size = 30 }: { team: MTeam | undefined; size?: number }) {
  if (!team) return null;
  return (
    <span className="inline-flex shrink-0 items-center justify-center font-display leading-none" style={{ width: size * 1.15, height: size, background: team.c, color: readableOn(team.c), fontSize: size * (team.ab.length > 2 ? 0.44 : 0.5), boxShadow: `inset 0 -${Math.max(2, Math.round(size * 0.1))}px 0 ${team.c2}`, paddingTop: "0.04em" }}>
      {team.ab}
    </span>
  );
}
/** Headshot by MLB id. While MLB has its players locked out it serves a blue home plate for them, a hair shorter than a real
    photo (179 tall to 180), so those show initials too and the photos come back by themselves. A generated player shows his initials on the team color. */
export function Face({ p, team, size = 38 }: { p: MPlayer; team?: MTeam | undefined; size?: number }) {
  const [bad, setBad] = useState(false);
  const real = /^\d+$/.test(p.id);
  const bg = team?.c ?? "#444444";
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center overflow-hidden font-display leading-none" style={{ width: size, height: size, background: bg, color: readableOn(bg), fontSize: size * 0.38 }}>
      {real && !bad ? (
        <img src={`https://img.mlbstatic.com/mlb-photos/image/upload/w_${size > 60 ? 240 : 120},q_auto:good/v1/people/${p.id}/headshot/67/current`} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} onLoad={(e) => { const i = e.currentTarget; if (i.naturalHeight / Math.max(1, i.naturalWidth) < 1.495) setBad(true); }} className="h-full w-full object-cover object-top" />
      ) : (
        p.n.split(/\s+/).map((w) => w[0]).slice(0, 2).join("")
      )}
    </span>
  );
}

export function Flag({ children, tone }: { children: ReactNode; tone?: "bad" | "gold" | "good" | undefined }) {
  const c = tone === "bad" ? "border-destructive/60 text-destructive" : tone === "gold" ? "border-primary/60 text-primary" : tone === "good" ? "border-success/60 text-success" : "border-border text-muted-foreground";
  return <span className={`shrink-0 border px-1 py-px text-[10px] font-bold leading-tight ${c}`}>{children}</span>;
}

/** A player on a list. The name truncates; the second line wraps, so nothing important is cut off. */
export function PlayerRow({ save, p, sub, note, right, onClick, tag, pos, tone, dim }: { save: MlbSave; p: MPlayer; sub?: ReactNode; note?: ReactNode; right?: ReactNode; onClick?: (() => void) | undefined; tag?: ReactNode; pos?: string; tone?: "hurt" | "gold" | "team" | undefined; dim?: boolean }) {
  const body = (
    <>
      <span className="mb-pos" data-tone={tone ?? (p.inj ? "hurt" : undefined)}>{pos ?? p.p}</span>
      <Face p={p} team={save.teams[p.t]} size={36} />
      <span className="min-w-0 flex-1">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className={`min-w-0 truncate text-sm font-semibold ${dim ? "text-muted-foreground" : ""}`}>{p.n}</span>
          {tag}
        </span>
        <span className="block text-xs leading-snug text-muted-foreground">{sub ?? `Age ${ageOf(save, p)}`}</span>
        {note && <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{note}</span>}
      </span>
    </>
  );
  return (
    <div className="flex w-full items-center gap-2 py-2">
      {onClick ? (
        <button type="button" onClick={onClick} className="flex min-w-0 flex-1 items-center gap-2.5 text-left active:opacity-70">{body}</button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-2.5">{body}</div>
      )}
      {right && <div className="flex shrink-0 items-center gap-1.5">{right}</div>}
    </div>
  );
}

export function StatRow({ cells }: { cells: { label: string; v: ReactNode; sub?: ReactNode; tone?: "good" | "bad" | undefined }[] }) {
  return (
    <div className="grid" style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}>
      {cells.map((c) => (
        <div key={c.label} className="min-w-0 border-l border-border/70 px-2.5 py-0.5 first:border-0 first:pl-0">
          <div className="text-[11px] font-semibold leading-tight text-muted-foreground">{c.label}</div>
          <div className={`mb-num mt-1 text-[1.5rem] ${c.tone === "bad" ? "text-destructive" : c.tone === "good" ? "text-success" : ""}`}>{c.v}</div>
          {c.sub != null && <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{c.sub}</div>}
        </div>
      ))}
    </div>
  );
}
/** A rating as a bar on the 20-99 scale with the big-league average marked. */
export function RatingBar({ label, v, right }: { label: string; v: number; right?: ReactNode }) {
  const at = (x: number) => `${((x - 20) / 79) * 100}%`;
  return (
    <div className="grid grid-cols-[8.2rem_minmax(0,1fr)_auto] items-center gap-2.5 py-1">
      <span className="text-xs leading-tight text-muted-foreground">{label}</span>
      <span className="relative h-2 bg-surface-2">
        <i className="absolute inset-y-0 left-0" style={{ width: at(v), background: v >= 80 ? "var(--primary)" : "var(--tm-ink)" }} />
        <i className="absolute -inset-y-0.5 w-px bg-foreground/60" style={{ left: at(60) }} />
      </span>
      <span className="mb-num min-w-7 text-right text-base">{right ?? v}</span>
    </div>
  );
}
export function Lamps({ total, at }: { total: number; at: number }) {
  return (
    <span className="inline-flex items-center gap-1.5" role="img" aria-label={`Step ${at + 1} of ${total}`}>
      {Array.from({ length: total }, (_, i) => <i key={i} className="mb-lamp" data-on={i < at ? "1" : i === at ? "now" : "0"} />)}
    </span>
  );
}
export function Empty({ title, hint, action }: { title: string; hint?: ReactNode; action?: ReactNode }) {
  return (
    <div className="border border-dashed border-border px-4 py-7 text-center">
      <div className="font-display text-lg leading-tight">{title}</div>
      {hint && <p className="mx-auto mt-1.5 max-w-xs text-sm text-muted-foreground">{hint}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
/** The rule in plain words, where it matters. */
export function Rule({ children }: { children: ReactNode }) {
  return <p className="mt-2 border-l-2 border-border pl-2.5 text-xs leading-relaxed text-muted-foreground">{children}</p>;
}
export function Toggle({ on, onChange, label, note }: { on: boolean; onChange: (v: boolean) => void; label: string; note?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center gap-3 py-2.5 text-left">
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        {note && <span className="block text-xs leading-snug text-muted-foreground">{note}</span>}
      </span>
      <span className={`flex h-6 w-11 shrink-0 items-center border p-0.5 ${on ? "justify-end border-foreground bg-foreground" : "justify-start border-border"}`}>
        <i className={`h-full w-4 ${on ? "bg-background" : "bg-muted-foreground"}`} />
      </span>
    </button>
  );
}

/** A full-height sheet over the screen. */
export function Sheet({ open, onClose, title, children, team, footer }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; team?: MTeam | undefined; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="rebuild mb fixed inset-0 z-50 flex flex-col bg-background pt-[var(--safe-top,0px)] text-foreground" style={teamVars(team as never)} role="dialog" aria-modal="true">
      <div className="mx-auto flex w-full max-w-xl items-center gap-2 border-b-[3px] border-[var(--tm-ink)] px-3 py-1.5 desk:max-w-2xl">
        <div className="min-w-0 flex-1 truncate font-display text-xl leading-none">{title}</div>
        <button type="button" aria-label="Close" onClick={onClose} className="flex h-11 w-11 shrink-0 items-center justify-center text-muted-foreground"><X className="h-5 w-5" /></button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-xl px-3 pb-[calc(2rem+var(--safe-bottom,0px))] pt-3 desk:max-w-2xl">{children}</div>
      </div>
      {footer && <div className="mx-auto w-full max-w-xl border-t border-border px-3 pb-[calc(.75rem+var(--safe-bottom,0px))] pt-3 desk:max-w-2xl">{footer}</div>}
    </div>,
    document.body,
  );
}

/** Innings across, runs, hits and errors at the end. Extra innings slide the window so it always fits a phone. */
export function LineScore({ save, a, h, line, hits, errors, score, live }: { save: MlbSave; a: number; h: number; line: [number[], number[]]; hits?: [number, number] | undefined; errors?: [number, number] | undefined; score: [number, number]; live?: { inning: number; half: 0 | 1 } | undefined }) {
  const last = Math.max(9, line[0].length, line[1].length, live?.inning ?? 0);
  const inns = Array.from({ length: 9 }, (_, i) => last - 8 + i);
  return (
    <table className="mb-line table-fixed">
      <colgroup>
        <col style={{ width: "2.9rem" }} />
        {inns.map((n) => <col key={n} />)}
        <col style={{ width: "2rem" }} /><col style={{ width: "1.7rem" }} />{errors && <col style={{ width: "1.5rem" }} />}
      </colgroup>
      <thead>
        <tr><th />{inns.map((n) => <th key={n}>{n}</th>)}<th>R</th><th>H</th>{errors && <th>E</th>}</tr>
      </thead>
      <tbody>
        {([0, 1] as const).map((s) => {
          const t = save.teams[s === 0 ? a : h];
          return (
            <tr key={s}>
              <td data-t="1" style={{ background: t?.c, color: readableOn(t?.c ?? "#000000") }}>{t?.ab}</td>
              {inns.map((n) => <td key={n} data-live={live && live.inning === n && live.half === s ? "1" : undefined}>{line[s][n - 1] ?? (live || s === 0 ? "" : "x")}</td>)}
              <td data-k="r">{score[s]}</td>
              <td>{hits?.[s] ?? ""}</td>
              {errors && <td>{errors[s]}</td>}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
