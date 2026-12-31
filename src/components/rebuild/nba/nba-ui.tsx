/**
 * Rebuild NBA — shared screen parts with the basketball look: sections marked like a court,
 * round team badges, player rows, the half court, the 48-minute bar and shot-clock countdowns.
 * Generic parts (plates, flags, stat strips, sheets) come from football's kit so the two modes
 * feel like the same app.
 */
import { listed } from "@/lib/rebuild/called";
import { TeamBadge } from "@/components/rebuild/app/stage";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { readableOn } from "../kit";
import { Plate } from "../ui";
import { arcadeOn } from "@/lib/rebuild/arcade";
import "./nba-poster.css";
import type { NPlayer, NTeam } from "@/lib/rebuild/nba/types";

function rgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return null;
  const n = parseInt(m[1] as string, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const lum = (c: [number, number, number]) => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
const hex = (c: [number, number, number]) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;

/** A team's colors as CSS variables (same rule as football: thin marks need a color that shows on a dark page). */
export function nbVars(team: Pick<NTeam, "c" | "c2"> | undefined): CSSProperties {
  if (!team) return {};
  const a = rgb(team.c);
  const b = rgb(team.c2);
  let ink = team.c;
  if (a && lum(a) < 0.34) {
    if (b && lum(b) >= 0.34 && lum(b) < 0.93) ink = team.c2;
    else ink = hex(a.map((v) => v + (255 - v) * 0.55) as [number, number, number]);
  }
  let two = team.c2;
  if (a && b && Math.abs(lum(a) - lum(b)) < 0.12) two = lum(a) > 0.5 ? "#111111" : "#f4f4f4";
  return { "--tm": team.c, "--tm2": two, "--tm-ink": ink, "--tm-on": readableOn(team.c) } as CSSProperties;
}

/** With the arcade look on, a basketball piece also carries the menus' shared class (app/poster.ts); off, nothing is added. */
export const ps = (shared: string) => (arcadeOn() ? ` ${shared}` : "");

/** Something with no section round it, on paper in the arcade look; otherwise just what is in it. */
export function NbPaper({ children, className = "" }: { children: ReactNode; className?: string }) {
  return arcadeOn() ? <div className={`ps-paper nb-paper ${className}`}>{children}</div> : <>{children}</>;
}

/**
 * A titled group: baseline mark with the half circle, title, lane ticks. No box. In the arcade look what is in it lies on a
 * paper card; `open` = it brings cards of its own.
 */
export function NbSection({ title, action, children, className = "", open = false }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; open?: boolean }) {
  return (
    <section className={`nb-sec ${className}${ps("rb-sec")}`}>
      {(title || action) && (
        <header className={`nb-sec-h${ps("rb-sec-h")}`}>
          {title && (
            <>
              <i className={`nb-mark${ps("rb-tick")}`} aria-hidden />
              <h2>{title}</h2>
            </>
          )}
          <span className={`nb-lane${ps("rb-hash")}`} aria-hidden />
          {action}
        </header>
      )}
      {arcadeOn() && !open ? <div className="ps-paper nb-paper">{children}</div> : children}
    </section>
  );
}

export function NbLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="shrink-0 text-xs font-semibold text-[var(--tm-ink)]">
      {children}
    </button>
  );
}

export function NbTabs<T extends string>({ value, options, onChange, className = "" }: { value: T; options: { v: T; label: string; count?: number | undefined }[]; onChange: (v: T) => void; className?: string }) {
  const bar = useRef<HTMLDivElement>(null);
  // (Ten views don't fit a phone: the one that is open is always in sight, however he got to it.)
  useEffect(() => {
    if (!arcadeOn()) return;
    const el = bar.current, on = el?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [value]);
  return (
    <div ref={bar} role="tablist" className={`nb-tabs ${className}${ps("rb-tabs")}`}>
      {options.map((o) => (
        <button key={o.v} type="button" role="tab" aria-selected={value === o.v} onClick={() => onChange(o.v)} className={`nb-tab${ps("rb-tab")}`}>
          {o.label}
          {o.count ? <span className="ml-1 align-top text-[11px] font-semibold text-[var(--tm-ink)]">{o.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function NbCta({ children, onClick, disabled, icon: Icon, sub, className = "" }: { children: ReactNode; onClick: () => void; disabled?: boolean | undefined; icon?: LucideIcon; sub?: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <button type="button" className={`nb-cta${ps("rb-cta")}`} onClick={onClick} disabled={disabled}>
        {Icon && <Icon className="h-5 w-5" />}
        <span className="pt-[0.08em]">{children}</span>
      </button>
      {sub && <p className="mt-1.5 text-center text-[11px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** Round team badge: the abbreviation at center court. */
export function NbBadge({ team, size = 32, className = "" }: { team: NTeam | undefined; size?: number; className?: string }) {
  if (!team) return null;
  return <TeamBadge sport="nba" team={team} on={readableOn(team.c)} size={size} className={className} />;
}

export function faceUrl(p: Pick<NPlayer, "id">): string {
  if (/^\d+$/.test(p.id)) return `https://a.espncdn.com/i/headshots/nba/players/full/${p.id}.png`;
  if (/^c\d+$/.test(p.id)) return `https://a.espncdn.com/i/headshots/mens-college-basketball/players/full/${p.id.slice(1)}.png`;
  return "";
}

/** Headshot when one exists, otherwise his number on the team's colors. */
export function NbFace({ p, team, size = 40, className = "" }: { p: NPlayer; team?: NTeam | undefined; size?: number; className?: string }) {
  const [broken, setBroken] = useState(false);
  const src = faceUrl(p);
  const bg = team?.c ?? "#333333";
  const style: CSSProperties = { width: size, height: size, background: `linear-gradient(160deg, ${bg}, ${team?.c2 ?? "#111111"})` };
  if (src && !broken)
    return (
      <span className={`relative inline-flex shrink-0 items-end justify-center overflow-hidden rounded-full ${className}`} style={style}>
        <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} className="h-[112%] w-auto max-w-none object-cover object-top" />
      </span>
    );
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full font-display leading-none ${className}`} style={{ ...style, color: readableOn(bg), fontSize: size * 0.4 }}>
      {p.j ? `#${p.j}` : p.p}
    </span>
  );
}

export type NbTone = "hurt" | "gold" | "team" | undefined;

/** A player on a list: position chip, face, name with one or two lines under it, rating plate on the right. */
export function NbRow({
  p,
  team,
  sub,
  note,
  right,
  onClick,
  tone,
  dim,
  tag,
  size = 36,
  plate = true,
}: {
  p: NPlayer;
  team?: NTeam | undefined;
  sub?: ReactNode;
  note?: ReactNode;
  right?: ReactNode;
  onClick?: (() => void) | undefined;
  tone?: NbTone;
  dim?: boolean | undefined;
  tag?: ReactNode;
  size?: number;
  plate?: boolean | string | number;
}) {
  const main = (
    <>
      <span className="nb-pos" data-tone={tone}>
        {p.p}
      </span>
      <NbFace p={p} team={team} size={size} />
      <span className="min-w-0 flex-1">
        <span className="fr-line flex min-w-0 items-center gap-1.5">
          <span className="fr-name truncate text-sm font-semibold">{p.n}</span>
          {tag}
        </span>
        {sub && <span className="block truncate text-[11px] text-muted-foreground">{sub}</span>}
        {note && <span className="block text-[11px] leading-snug text-muted-foreground">{note}</span>}
      </span>
    </>
  );
  const rating = plate === true ? <Plate v={p.ovr} /> : plate === false ? null : <Plate v={plate} />;
  const cls = `flex w-full items-center gap-2.5 py-2 text-left ${dim ? "opacity-55" : ""}`;
  // A row with its own control on the right: the control sits beside the tappable part, never inside it.
  if (onClick && right) {
    return (
      <div className={cls}>
        <button type="button" onClick={onClick} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
          {main}
        </button>
        {right}
        {rating}
      </div>
    );
  }
  return onClick ? (
    <button type="button" onClick={onClick} className={cls}>
      {main}
      {rating}
    </button>
  ) : (
    <div className={cls}>
      {main}
      {right}
      {rating}
    </div>
  );
}

/** Shot-clock numerals for a countdown. */
export function NbClock({ v, label, calm }: { v: number | string; label?: ReactNode; calm?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="nb-clock" data-calm={calm ? "true" : undefined}>
        {v}
      </span>
      {label && <span className="text-xs leading-tight text-muted-foreground">{label}</span>}
    </span>
  );
}

/** The 48-minute bar: when a player is on the floor (24 two-minute slots, split by quarter). */
export function MinutesBar({ on }: { on: boolean[] }) {
  return (
    <span className="nb-min" aria-hidden>
      {on.map((v, i) => (
        <i key={i} data-on={v ? "1" : "0"} />
      ))}
    </span>
  );
}

/**
 * Half court seen from above, basket at the top. Children are drawn in court units:
 * 500 wide (sideline to sideline) by 470 deep (baseline to half court).
 */
export function Court({ children, className = "", lines = true }: { children?: ReactNode; className?: string; lines?: boolean }) {
  return (
    <svg viewBox="-10 -10 520 490" className={`nb-court block w-full ${className}`} role="img" aria-label="Half court">
      {lines && (
        <g fill="none" stroke="currentColor" strokeWidth="3">
          <rect x="0" y="0" width="500" height="470" />
          <rect x="170" y="0" width="160" height="190" />
          <path d="M190 190 A60 60 0 0 0 310 190" />
          <path d="M190 190 A60 60 0 0 1 310 190" strokeDasharray="8 8" />
          <path d="M30 0 L30 140 A237.5 237.5 0 0 0 470 140 L470 0" />
          <path d="M210 40 A40 40 0 0 0 290 40" />
          <line x1="220" y1="40" x2="280" y2="40" strokeWidth="4" />
          <circle cx="250" cy="52" r="7.5" />
          <path d="M190 470 A60 60 0 0 1 310 470" />
          {[70, 100, 130, 160].map((y) => (
            <g key={y}>
              <line x1="160" y1={y} x2="170" y2={y} />
              <line x1="330" y1={y} x2="340" y2={y} />
            </g>
          ))}
        </g>
      )}
      {children}
    </svg>
  );
}

/** Where the five positions stand on the half court (court units). */
export const COURT_SPOTS: [number, number][] = [
  [250, 400],
  [95, 300],
  [405, 300],
  [150, 120],
  [330, 150],
];

/** Label + value cell for small fact grids. */
export function Fact({ label, children, className = "" }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="truncate text-sm font-semibold">{children}</div>
    </div>
  );
}

/** A skill bar on a player card: name, number, and where it sits from 40 to 99. */
export function SkillBar({ label, v, delta }: { label: string; v: number; delta?: number | undefined }) {
  const pct = Math.max(2, Math.min(100, ((v - 40) / 59) * 100));
  // (In the arcade look the best are gold in every accent, like the rating itself.)
  const best = v >= 88 && arcadeOn();
  const tone = v >= 88 ? "var(--primary)" : v >= 76 ? "var(--tm-ink)" : v >= 62 ? "var(--foreground)" : "var(--muted-foreground)";
  return (
    <div className="flex items-center gap-2 py-[3px]">
      <span className="w-[7.4rem] shrink-0 truncate text-xs text-muted-foreground">{label}</span>
      <span className="relative h-1.5 flex-1 rounded-full bg-surface-2">
        <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${pct}%`, background: best ? "var(--gmd-tier)" : tone }} {...(best ? { "data-tier": "elite" } : {})} />
      </span>
      <span className="nb-num w-7 shrink-0 text-right text-base">{v}</span>
      {delta ? <span className={`w-6 shrink-0 text-right text-[11px] font-semibold ${delta > 0 ? "text-success" : "text-destructive"}`}>{delta > 0 ? `+${delta}` : delta}</span> : null}
    </div>
  );
}

export const lastName = (n: string) => listed(n, plainSurname);
const plainSurname = (n: string) => {
  const parts = n.split(" ");
  const tail = parts[parts.length - 1] ?? n;
  return /^(Jr\.?|Sr\.?|II|III|IV)$/.test(tail) && parts.length > 2 ? `${parts[parts.length - 2]} ${tail}` : tail;
};
export const shortName = (n: string) => {
  const parts = n.split(" ");
  return parts.length > 1 ? `${parts[0]![0]}. ${parts.slice(1).join(" ")}` : n;
};
