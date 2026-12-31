/**
 * Rebuild NHL — the pieces every hockey screen is built from ("ice level"). Styles are the `.nh-*` rules
 * at the end of styles.css. Shared with the other sports: team colors as structure, scoreboard numbers,
 * open sections, hairline lists, square plates, one main action a screen.
 */
import { TeamBadge } from "@/components/rebuild/app/stage";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, X, type LucideIcon } from "lucide-react";
import { readableOn } from "../kit";
import { teamVars } from "../ui";
import type { HSave } from "@/lib/rebuild/nhl/season";
import { POS_SHORT, type HPlayer, type HTeam } from "@/lib/rebuild/nhl/types";
import { otText } from "@/lib/rebuild/nhl/view";
import "./poster-nhl.css";
import { arcadeOn } from "@/lib/rebuild/arcade";

export function Section({ title, action, children, className = "" }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`nh-sec ${className}`}>
      {title && (
        <header className="nh-sec-h">
          <i className="nh-dot" aria-hidden />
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
    <div ref={ref} role="tablist" className="nh-tabs" data-no-pull data-no-swipe-back>
      {options.map((o) => (
        <button key={o.v} type="button" role="tab" aria-selected={value === o.v} onClick={() => onChange(o.v)} className="nh-tab">
          {o.label}
          {o.count ? <span className="ml-1 font-sans text-[11px] font-semibold tabular-nums text-primary">{o.count}</span> : null}
        </button>
      ))}
    </div>
  );
}
export function Cta({ children, onClick, disabled, sub, icon: Icon }: { children: ReactNode; onClick: () => void; disabled?: boolean | undefined; sub?: ReactNode; icon?: LucideIcon }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="nh-cta">
      {Icon && <Icon className="h-5 w-5 shrink-0" aria-hidden />}
      <span className="min-w-0 text-center">
        <span className="block">{children}</span>
        {sub && <span className="mt-1 block font-sans text-[11px] font-semibold leading-tight tracking-normal opacity-80">{sub}</span>}
      </span>
    </button>
  );
}
export function Ghost({ children, onClick, disabled, className = "", solid }: { children: ReactNode; onClick: () => void; disabled?: boolean | undefined; className?: string; solid?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} data-solid={solid || undefined} className={`nh-ghost inline-flex min-h-11 items-center justify-center gap-1.5 border px-3 text-center text-sm font-semibold leading-tight disabled:opacity-50 ${solid ? "border-foreground bg-foreground text-background" : "border-border active:bg-surface-2"} ${className}`}>
      {children}
    </button>
  );
}
/** A row's own action. */
export function RowBtn({ children, onClick, disabled, quiet }: { children: ReactNode; onClick: () => void; disabled?: boolean | undefined; quiet?: boolean }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      disabled={disabled}
      data-quiet={quiet || undefined}
      className={`nh-rowbtn min-h-9 shrink-0 px-3 text-xs font-semibold disabled:opacity-40 ${quiet ? "border border-border text-foreground" : "bg-foreground text-background"}`}
    >
      {children}
    </button>
  );
}
export function Chips<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="nh-chips -mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none]" data-no-pull data-no-swipe-back>
      {options.map((o) => (
        <button key={o.v} type="button" onClick={() => onChange(o.v)} aria-pressed={value === o.v} className={`h-9 shrink-0 border px-3 text-[13px] font-semibold ${value === o.v ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
/** Two to four choices side by side, for a bench decision or a setting. */
export function Pick<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="nh-pick py-2">
      <div className="mb-1.5 text-xs font-semibold text-muted-foreground">{label}</div>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <button key={o.v} type="button" aria-pressed={value === o.v} onClick={() => onChange(o.v)} className={`min-h-11 border px-1 text-[13px] font-semibold leading-tight ${value === o.v ? "border-foreground bg-foreground text-background" : "border-border"}`}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Plate({ v, size = "md", className = "" }: { v: number | string; size?: "sm" | "md" | "lg" | "xl"; className?: string }) {
  const n = typeof v === "number" ? v : NaN;
  const tier = n >= 90 ? "elite" : n >= 82 ? "star" : n >= 72 || Number.isNaN(n) ? "reg" : "low";
  const dims = size === "xl" ? "h-14 min-w-14 text-[2.3rem] px-1.5" : size === "lg" ? "h-10 min-w-11 text-[1.6rem] px-1" : size === "sm" ? "h-[1.3rem] min-w-[1.7rem] text-[.92rem] px-1" : "h-7 min-w-8 text-xl px-1";
  return <span data-tier={tier} className={`nh-plate ${dims} ${className}`}>{v}</span>;
}
export function Mark({ team, size = 30 }: { team: HTeam | undefined; size?: number }) {
  if (!team) return null;
  return <TeamBadge sport="nhl" team={team} on={readableOn(team.c)} size={size} />;
}
/** His photo, or his number on the team color for a player the app made. */
export function Face({ p, team, size = 38 }: { p: HPlayer; team?: HTeam | undefined; size?: number }) {
  const [bad, setBad] = useState(false);
  const bg = team?.c ?? "#444444";
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[26%] font-display leading-none" style={{ width: size, height: size, background: bg, color: readableOn(bg), fontSize: size * 0.38 }}>
      {p.h && !bad ? <img src={p.h} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} className="h-full w-full object-cover object-top" /> : p.j ? p.j : p.n.split(/\s+/).map((w) => w[0]).slice(0, 2).join("")}
    </span>
  );
}
export function Flag({ children, tone }: { children: ReactNode; tone?: "bad" | "gold" | "good" | undefined }) {
  const c = tone === "bad" ? "border-destructive/60 text-destructive" : tone === "gold" ? "border-primary/60 text-primary" : tone === "good" ? "border-success/60 text-success" : "border-border text-muted-foreground";
  return <span className={`shrink-0 border px-1 py-px text-[10px] font-bold leading-tight ${c}`}>{children}</span>;
}
/** Days left as a penalty clock: "6d", "3w", or "Year" when he's done for the season. */
export function Clock({ days, tone }: { days: number; tone?: "calm" | "warn" }) {
  return <span className="nh-clock" data-tone={tone}>{days >= 900 ? "Year" : days < 14 ? `${Math.max(0, days)}d` : `${Math.round(days / 7)}w`}</span>;
}

/** A player on a list. The name truncates; the second line wraps, so nothing important is cut off. */
export function PlayerRow({ save, p, sub, note, right, onClick, tag, pos, tone, dim }: { save: HSave; p: HPlayer; sub?: ReactNode; note?: ReactNode; right?: ReactNode; onClick?: (() => void) | undefined; tag?: ReactNode; pos?: string | undefined; tone?: "hurt" | "gold" | "team" | undefined; dim?: boolean }) {
  const body = (
    <>
      <span className="nh-pos" data-tone={tone ?? (p.inj ? "hurt" : undefined)}>{pos ?? POS_SHORT[p.p]}</span>
      <Face p={p} team={save.teams[p.t]} size={36} />
      <span className="min-w-0 flex-1">
        <span className="fr-line flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span className={`fr-name min-w-0 text-sm font-semibold leading-tight ${dim ? "text-muted-foreground" : ""}`}>{p.n}</span>
          {tag}
        </span>
        <span className="block text-xs leading-snug text-muted-foreground">{sub ?? `Age ${p.age}`}</span>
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
    <div className="nh-stats grid" style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}>
      {cells.map((c) => (
        <div key={c.label} className="min-w-0 border-l border-border/70 px-2.5 py-0.5 first:border-0 first:pl-0">
          <div className="text-[11px] font-semibold leading-tight text-muted-foreground">{c.label}</div>
          <div className={`nh-num mt-1 text-[1.45rem] ${c.tone === "bad" ? "text-destructive" : c.tone === "good" ? "text-success" : ""}`}>{c.v}</div>
          {c.sub != null && <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{c.sub}</div>}
        </div>
      ))}
    </div>
  );
}
/** A rating on the 40-99 scale with a league-average mark. */
export function RatingBar({ label, v }: { label: string; v: number }) {
  const at = (x: number) => `${Math.max(3, ((x - 40) / 59) * 100)}%`;
  return (
    <div className="grid grid-cols-[7.2rem_minmax(0,1fr)_auto] items-center gap-2.5 py-1">
      <span className="text-xs leading-tight text-muted-foreground">{label}</span>
      <span className="relative h-2 bg-surface-2">
        <i className="absolute inset-y-0 left-0" style={{ width: at(v), background: v >= 88 ? (arcadeOn() ? "var(--honor-gold)" : "var(--primary)") : "var(--tm-ink)" }} />
        <i className="absolute -inset-y-0.5 w-px bg-foreground/60" style={{ left: at(74) }} />
      </span>
      <span className="nh-num min-w-7 text-right text-base">{v}</span>
    </div>
  );
}
export function Empty({ title, hint, action }: { title: string; hint?: ReactNode; action?: ReactNode }) {
  return (
    <div className="nh-empty border border-dashed border-border px-4 py-7 text-center">
      <div className="font-display text-lg leading-tight">{title}</div>
      {hint && <p className="mx-auto mt-1.5 max-w-xs text-sm text-muted-foreground">{hint}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
/** The rule in plain words, where it matters. */
export function Rule({ children }: { children: ReactNode }) {
  return <p className="nh-note mt-2 border-l-2 border-[var(--nh-red)] pl-2.5 text-xs leading-relaxed text-muted-foreground">{children}</p>;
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
/** One number up or down with big buttons (an offer's pay or years). */
export function Stepper({ label, value, onDown, onUp, downOff, upOff }: { label: string; value: ReactNode; onDown: () => void; onUp: () => void; downOff?: boolean; upOff?: boolean }) {
  return (
    <div className="flex items-center gap-2 py-1.5">
      <span className="min-w-0 flex-1 text-sm font-semibold">{label}</span>
      <button type="button" aria-label={`Less: ${label}`} disabled={downOff} onClick={onDown} className="nh-step h-11 w-11 border border-border text-xl disabled:opacity-30">−</button>
      <span className="nh-num w-20 text-center text-xl">{value}</span>
      <button type="button" aria-label={`More: ${label}`} disabled={upOff} onClick={onUp} className="nh-step h-11 w-11 border border-border text-xl disabled:opacity-30">+</button>
    </div>
  );
}

let openSheets = 0;
/** A full-height sheet over the screen. */
export function Sheet({ open, onClose, title, children, team, footer }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; team?: HTeam | undefined; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    openSheets++;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => {
      openSheets--;
      if (openSheets <= 0) document.body.style.overflow = "";
      window.removeEventListener("keydown", key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="rebuild nh nh-sheet fixed inset-0 z-50 flex flex-col bg-background pt-[var(--safe-top,0px)] text-foreground" style={teamVars(team as never)} role="dialog" aria-modal="true">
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

/** Goals by period, with shots. `upto` hides periods that haven't been played yet. */
export function PeriodScore({ save, a, h, per, score, shots, ot, po }: { save: HSave; a: number; h: number; per: [number[], number[]]; score: [number, number]; shots?: [number, number] | undefined; ot?: 1 | 2 | undefined; po?: boolean }) {
  const n = Math.max(3, per[0].length);
  const heads = Array.from({ length: n }, (_, i) => (i < 3 ? String(i + 1) : i === 3 ? "OT" : `${i - 2}OT`));
  const so = ot === 2 && !po;
  return (
    <table className="nh-line table-fixed">
      <colgroup><col style={{ width: "3.6rem" }} />{heads.map((x) => <col key={x} />)}{so && <col />}<col style={{ width: "3rem" }} />{shots && <col style={{ width: "2.8rem" }} />}</colgroup>
      <thead><tr><th />{heads.map((x) => <th key={x}>{x}</th>)}{so && <th>SO</th>}<th>Final</th>{shots && <th>Shots</th>}</tr></thead>
      <tbody>
        {([1, 0] as const).map((s) => {
          const t = save.teams[s === 0 ? h : a];
          return (
            <tr key={s}>
              <td data-t="1" style={{ background: t?.c, color: readableOn(t?.c ?? "#000000") }}>{t?.ab}</td>
              {heads.map((_, i) => <td key={i}>{per[s][i] ?? ""}</td>)}
              {so && <td>{score[s] > score[s === 0 ? 1 : 0] ? "1" : "0"}</td>}
              <td data-k="t">{score[s]}</td>
              {shots && <td>{shots[s]}</td>}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** A full sheet of ice, seen from above. `dots` are in rink feet (0-200 across, 0-85 down). */
export function Rink({ children, label }: { children?: ReactNode; label: string }) {
  const circle = (x: number, y: number) => (
    <g key={`${x}${y}`}>
      <circle className="red thin" cx={x} cy={y} r="15" strokeWidth=".6" />
      <circle cx={x} cy={y} r="1.2" style={{ fill: "var(--nh-red)", opacity: 0.6 }} />
    </g>
  );
  return (
    <svg className="nh-rink" viewBox="-1 -1 202 87" role="img" aria-label={label}>
      <rect className="ice" x="0" y="0" width="200" height="85" rx="26" strokeWidth="1.2" />
      <path className="red thin" d="M11 5.5V79.5M189 5.5V79.5" strokeWidth=".6" />
      <path className="blue" d="M75 0V85M125 0V85" strokeWidth="1.4" style={{ opacity: 0.75 }} />
      <path className="red" d="M100 0V85" strokeWidth="1.4" strokeDasharray="4 2" style={{ opacity: 0.75 }} />
      <circle className="blue thin" cx="100" cy="42.5" r="15" strokeWidth=".6" fill="none" />
      {[[31, 20.5], [31, 64.5], [169, 20.5], [169, 64.5]].map(([x, y]) => circle(x as number, y as number))}
      <path className="crease" d="M11 38.5h4.5a5.5 5.5 0 0 1 0 8H11zM189 38.5h-4.5a5.5 5.5 0 0 0 0 8H189z" strokeWidth=".5" />
      {children}
    </svg>
  );
}
/** Where an event happened, on that rink. Home attacks right in the first and third, left in the second. */
export function spotOf(e: { t: number; s: 0 | 1; x?: number; y?: number }): [number, number] {
  const flip = Math.floor(e.t / 1200) % 2 === 1;
  const right = (e.s === 0) !== flip;
  // y is feet out from the goal line; x is 0-100 across.
  const out = Math.min(62, e.y ?? 30);
  const across = 6 + ((e.x ?? 50) / 100) * 73;
  return right ? [189 - out, across] : [11 + out, 85 - across];
}

/** The final, in words: "Kraken 4, Canucks 3 OT". */
export const finalText = (save: HSave, g: { h: number; a: number; hs?: number; as?: number; ot?: 1 | 2; po?: number }) => {
  const hw = (g.hs ?? 0) > (g.as ?? 0);
  const [w, l] = hw ? [g.h, g.a] : [g.a, g.h];
  return `${save.teams[w]?.nick} ${Math.max(g.hs ?? 0, g.as ?? 0)}, ${save.teams[l]?.nick} ${Math.min(g.hs ?? 0, g.as ?? 0)}${otText(g as never)}`;
};
export const colorVar = (team: HTeam | undefined): CSSProperties => teamVars(team as never);
