/**
 * Rebuild — shared pieces: the section shell, overall badges, team marks and
 * player faces. Team colors come from the league data (they are data, not theme).
 */
import { useState, type CSSProperties, type ReactNode } from "react";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { AppTopBar } from "@/components/app-top-bar";
import { useRebuildAccess } from "@/lib/rebuild-flag";
import { smartBack } from "@/lib/nav-history";
import type { Player, Team } from "@/lib/rebuild/types";
// ui.tsx and this file use each other's components (functions only, nothing at load).
import { MomentHost, teamVars } from "./ui";

export function RebuildShell({ title, subtitle, back = true, children, bottom, focus = false, team, invited = false }: { title: string; subtitle?: string | undefined; back?: boolean; children: ReactNode; bottom?: ReactNode; /** The save's team: its colors become the screen's stripe and marks. */ team?: Team | undefined; /** Inside a franchise: no section row, the team in the bar. */ focus?: boolean; /** Here on a friend's invite: the server decides what he can do, so the limited-access wall doesn't apply. */ invited?: boolean }) {
  const router = useRouter();
  const navigate = useNavigate();
  // Open to everyone once the launch switch is on; until then, the site admin and his beta testers.
  const access = useRebuildAccess();
  const allowed = invited || access.allowed;
  const loading = !invited && access.loading;
  // The front door goes back to Games (Rebuild lives there); screens inside go back to the front door.
  const goBack = () => smartBack(router, () => void navigate({ to: "/rebuild" }));
  return (
    <div className="rebuild flex min-h-[100dvh] flex-col" style={teamVars(team)}>
      <MomentHost />
      <div className="sticky top-0 z-40">
        <AppTopBar
          title={title}
          subtitle={subtitle}
          onBack={back ? goBack : undefined}
          settingsTo="/live/settings"
          sections={!focus}
          middle={focus ? (
            <span className="block min-w-0 leading-none">
              <span className="block truncate font-display text-lg uppercase tracking-tight">{title}</span>
              {subtitle && <span className="mt-0.5 block truncate text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{subtitle}</span>}
            </span>
          ) : undefined}
        />
      </div>
      <main className="mx-auto box-border w-full max-w-xl flex-1 px-3 pb-[calc(5rem+var(--safe-bottom,0px))] pt-3 desk:max-w-4xl">
        {loading ? <div className="py-20 text-center text-sm text-muted-foreground">Loading…</div> : allowed ? children : <TestingOnly />}
      </main>
      {allowed && bottom}
    </div>
  );
}

function TestingOnly() {
  return (
    <div className="mx-auto mt-16 max-w-sm rounded-2xl border border-border bg-surface p-6 text-center">
      <Lock className="mx-auto h-6 w-6 text-muted-foreground" />
      <div className="mt-3 font-display text-xl">Rebuild is coming</div>
      <p className="mt-2 text-sm text-muted-foreground">A full NFL front-office sim: trade, sign, draft and build a team season after season. It's being tested now.</p>
      <Link to="/start" className="mt-4 inline-block rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
        Back to the app
      </Link>
    </div>
  );
}

/** Overall as a plate off the depth board (gold 90+, white 82+, then quieter). */
export function Ovr({ v, size = "md", className = "" }: { v: number; size?: "sm" | "md" | "lg"; className?: string }) {
  const tier = v >= 90 ? "elite" : v >= 82 ? "star" : v >= 74 ? "starter" : "depth";
  const dims = size === "lg" ? "h-12 min-w-12 text-[2rem] px-1" : size === "sm" ? "h-[1.35rem] min-w-[1.7rem] text-[.95rem] px-0.5" : "h-7 min-w-8 text-xl px-0.5";
  return (
    <span data-tier={tier} className={`rb-plate ${dims} ${className}`}>
      {v}
    </span>
  );
}

/** Team abbreviation on its primary color. */
export function TeamMark({ team, size = 32, className = "" }: { team: Team | undefined; size?: number; className?: string }) {
  if (!team) return null;
  const style: CSSProperties = { width: size, height: size, background: team.c, color: readableOn(team.c), fontSize: size * (team.ab.length > 2 ? 0.32 : 0.38), boxShadow: `inset 0 -${Math.max(2, Math.round(size * 0.09))}px 0 ${team.c2}`, paddingTop: "0.08em" };
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-[3px] font-display leading-none ${className}`} style={style}>
      {team.ab}
    </span>
  );
}

/** Black or white text, whichever reads on a team color. */
export function readableOn(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#ffffff";
  const n = parseInt(m[1] as string, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#111111" : "#ffffff";
}

export function faceSrc(p: Player): string {
  if (p.h) return p.h;
  if (p.e) return `https://a.espncdn.com/i/headshots/nfl/players/full/${p.e}.png`;
  return "";
}

/** Headshot when one exists, otherwise the jersey number on the team's color. */
export function Face({ p, team, size = 40, className = "" }: { p: Player; team?: Team | undefined; size?: number; className?: string }) {
  const [broken, setBroken] = useState(false);
  const src = faceSrc(p);
  const bg = team?.c ?? "#333333";
  const style: CSSProperties = { width: size, height: size, background: `linear-gradient(160deg, ${bg}, ${team?.c2 ?? "#111111"})` };
  if (src && !broken)
    return (
      <span className={`relative inline-flex shrink-0 items-end justify-center overflow-hidden rounded-md ${className}`} style={style}>
        <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} className="h-[115%] w-auto max-w-none object-cover object-top" />
      </span>
    );
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-md font-display leading-none ${className}`} style={{ ...style, color: readableOn(bg), fontSize: size * 0.42 }}>
      {p.j ? `#${p.j}` : p.p}
    </span>
  );
}

export function Segmented<T extends string>({ value, options, onChange, className = "" }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={`flex gap-px border border-border bg-border ${className}`}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          // Four or more fit one line on a phone: no wrapping, slightly smaller type.
          className={`h-9 flex-1 whitespace-nowrap font-semibold transition-colors ${options.length >= 4 ? "px-1 text-[clamp(0.72rem,3.3vw,0.875rem)]" : "px-2 text-sm"} ${value === o.v ? "bg-foreground text-background" : "bg-background text-muted-foreground"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * A titled group. Open on the page by default (stripe tick, title, hash rule); `boxed` gives it a
 * frame for things that are one object (a matchup, a contract).
 */
export function Panel({ title, action, children, className = "", boxed = false }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; boxed?: boolean }) {
  return (
    <section className={`rb-sec ${boxed ? "rb-board p-3" : ""} ${className}`}>
      {(title || action) && (
        <div className="rb-sec-h">
          {title && (
            <>
              <i className="rb-tick" aria-hidden />
              <h2>{title}</h2>
            </>
          )}
          <span className="rb-hash" aria-hidden />
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export const recordText = (w: number, l: number, t: number) => (t ? `${w}-${l}-${t}` : `${w}-${l}`);

/** Last name without Jr./III ("Marvin Harrison Jr." → "Harrison"). */
export function lastName(n: string): string {
  const parts = n.trim().split(/\s+/).filter((w) => !/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(w));
  return parts.length > 1 ? parts.slice(1).join(" ") : (parts[0] ?? n);
}

/** Scrollable row of choices (for more options than fit a segmented control). */
export function Chips<T extends string>({ value, options, onChange, className = "" }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={`-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none] ${className}`} data-no-pull data-no-swipe-back>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          className={`h-8 shrink-0 border px-3 text-[13px] font-semibold ${value === o.v ? "border-foreground bg-foreground text-background" : "border-border bg-transparent text-muted-foreground"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A 1–99 grade as a labelled bar. */
export function GradeBar({ label, v, note, className = "" }: { label: string; v: number; note?: string | undefined; className?: string }) {
  const tone = v >= 85 ? "bg-primary" : v >= 75 ? "bg-success" : v >= 65 ? "bg-secondary-foreground/60" : "bg-destructive/70";
  return (
    <div className={className}>
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold">{label}</span>
        <span className="tabular-nums text-muted-foreground">
          {note ? <span className="mr-1.5">{note}</span> : null}
          <span className="font-display text-sm text-foreground">{v}</span>
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden bg-surface-2">
        <div className={`h-full ${tone}`} style={{ width: `${Math.max(4, Math.min(100, v))}%` }} />
      </div>
    </div>
  );
}

/** On/off switch. */
export function Toggle({ on, onChange, label, note }: { on: boolean; onChange: (v: boolean) => void; label: string; note?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-11 w-full items-center gap-3 border-t border-border/70 py-2.5 text-left">
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        {note && <span className="block text-xs text-muted-foreground">{note}</span>}
      </span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-primary" : "bg-muted"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-background shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

/** Bottom sheet shell used by Rebuild pop-ups. */
export function Sheet({ title, onClose, children }: { title: ReactNode; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/80 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[88dvh] w-full overflow-y-auto border-t-2 border-[var(--tm-ink)] bg-background p-4 pb-[calc(1rem+var(--safe-bottom,0px))] desk:mx-auto desk:max-w-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-xl">{title}</h2>
          <button type="button" onClick={onClose} className="rb-ghost !min-h-9">
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
