/**
 * Rebuild — shared pieces: the section shell, overall badges, team marks and
 * player faces. Team colors come from the league data (they are data, not theme).
 */
import { TeamBadge } from "@/components/rebuild/app/stage";
import { useState, type CSSProperties, type ReactNode } from "react";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import { RebuildBar } from "./app/bar";
import { FranchiseTour } from "./app/tour";
import { usePoster } from "./app/poster";
import { useRebuildAccess } from "@/lib/rebuild-flag";
import { smartBack } from "@/lib/nav-history";
import type { Player, Team } from "@/lib/rebuild/types";
// ui.tsx and this file use each other's components (functions only, nothing at load).
import { MomentHost, teamVars } from "./ui";
import { PickCardHost } from "./pick-card";

export function RebuildShell({ title, subtitle, back = true, children, bottom, focus = false, team, invited = false, noGame, played, waiting }: { title: string; subtitle?: string | undefined; back?: boolean; children: ReactNode; bottom?: ReactNode; /** The save's team: its colors become the screen's stripe and marks. */ team?: Team | undefined; /** Inside a franchise. */ focus?: boolean; /** The page's own shape while access is being checked, instead of the one word. */ waiting?: ReactNode; /** No game to play right now (an offseason): the walkthrough doesn't promise one. */ noGame?: boolean | undefined; /** A week is behind it (tour.tsx). */ played?: boolean | undefined; /** Here on a friend's invite: the server decides what he can do, so the limited-access wall doesn't apply. */ invited?: boolean; }) {
  usePoster();
  const router = useRouter();
  const navigate = useNavigate();
  // Open to everyone once the launch switch is on; until then, the site admin and his beta testers.
  const access = useRebuildAccess();
  const allowed = invited || access.allowed;
  const loading = !invited && access.loading;
  const goBack = () => smartBack(router, () => void navigate({ to: "/rebuild" }));
  return (
    <div className="rebuild rx-shell flex min-h-[100dvh] flex-col" style={teamVars(team)}>
      <MomentHost />
      <PickCardHost />
      <div className="sticky top-0 z-40">
        <RebuildBar title={title} subtitle={subtitle} onBack={back ? goBack : undefined} />
      </div>
      <main className="mx-auto box-border w-full max-w-xl flex-1 px-3 pb-[calc(6.6rem+var(--safe-bottom,0px))] pt-3 desk:max-w-4xl">
        {loading ? (waiting ?? <div className="py-20 text-center text-sm text-muted-foreground">Loading…</div>) : allowed ? children : <TestingOnly />}
      </main>
      {allowed && bottom}
      {/* The first franchise anyone opens: what each tab is for. */}
      {allowed && !loading && focus && bottom && <FranchiseTour noGame={noGame} played={played} />}
    </div>
  );
}

export function TestingOnly() {
  return (
    <div className="mx-auto mt-16 max-w-sm rounded-2xl border border-border bg-surface p-6 text-center">
      <Lock className="mx-auto h-6 w-6 text-muted-foreground" />
      <div className="mt-3 font-display text-xl">Gameday is coming</div>
      <p className="mt-2 text-sm text-muted-foreground">Take over a real team in football, basketball, baseball or hockey, season after season, or play the games yourself. It's being tested now.</p>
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
  return <TeamBadge sport="nfl" team={team} on={readableOn(team.c)} size={size} className={className} />;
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
    // Four or more fit one line on a phone: no wrapping, slightly smaller type.
    <div className={`rx-pills ${options.length >= 4 ? "rx-pills-many" : ""} ${className}`}>
      {options.map((o) => (
        <button key={o.v} type="button" aria-pressed={value === o.v} onClick={() => onChange(o.v)}>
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
    <div className={`ps-picks ps-chips -mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none] ${className}`} data-no-pull data-no-swipe-back>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          aria-pressed={value === o.v}
          onClick={() => onChange(o.v)}
          className={`h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-semibold ${value === o.v ? "border-primary bg-surface-3 text-foreground" : "border-border bg-surface text-muted-foreground"}`}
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
      <div className="ps-bar mt-1 h-1.5 overflow-hidden bg-surface-2">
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
    <div className="rx-sheet-back" onClick={onClose}>
      <div className="rx-sheet" onClick={(e) => e.stopPropagation()}>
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

/** Type a name to find him in a long list. (16px: a phone zooms in on anything smaller.) */
export function NameSearch({ value, onChange, className = "", label = "Search by name" }: { value: string; onChange: (v: string) => void; className?: string; label?: string }) {
  return (
    <input
      type="search"
      enterKeyHint="search"
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      aria-label={label}
      placeholder={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className={`h-10 w-full rounded-md border border-border bg-surface px-3 text-base text-foreground placeholder:text-muted-foreground ${className}`}
    />
  );
}
