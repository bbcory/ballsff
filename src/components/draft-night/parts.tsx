/**
 * Shared pieces for Draft Night (/draft-night) and the dynasty Draft Desk (/draft-desk).
 * Both screens paint inside their own color scope (.dn-night / .dn-war in styles.css),
 * so everything here uses the normal semantic utilities and takes the scene's colors.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Repeat } from "lucide-react";

import { AppTopBar } from "@/components/app-top-bar";
import { smartBack } from "@/lib/nav-history";
import type { DraftState, DraftTeam, LandingGrade, LandingRead, PickProjection, ProDraft } from "@/lib/pro-draft";
import { cn } from "@/lib/utils";

/** Full-screen scene with the app's top bar, painted in the scene's colors. */
export function DraftScene({ scene, title, subtitle, fallback, children }: { scene: "night" | "war" | "app"; title: string; subtitle?: string | undefined; fallback: string; children: ReactNode }) {
  const router = useRouter();
  const navigate = useNavigate();
  return (
    <div className={cn(scene === "night" ? "dn-night" : scene === "war" ? "dn-war" : "dn-app bg-background text-foreground", "flex min-h-[100dvh] flex-col")}>
      <div className="sticky top-0 z-40">
        <AppTopBar title={title} subtitle={subtitle} onBack={() => smartBack(router, () => void navigate({ to: fallback as never }))} settingsTo="/live/settings" />
      </div>
      <main className="mx-auto box-border w-full min-w-0 max-w-full flex-1 space-y-3 overflow-x-clip px-3 pb-[max(2rem,var(--safe-bottom))] pt-3 sm:max-w-3xl">{children}</main>
    </div>
  );
}

export function TeamLogo({ team, className }: { team: DraftTeam | undefined; className?: string }) {
  const src = team?.logoDark ?? team?.logo ?? null;
  if (!src) return <span className={cn("grid shrink-0 place-items-center rounded-full bg-surface-2 text-[10px] font-bold text-muted-foreground", className)}>{team?.abbr ?? ""}</span>;
  return <img decoding="async" src={src} alt="" loading="lazy" className={cn("shrink-0 object-contain", className)} />;
}

export function Headshot({ src, name, className }: { src: string | null; name: string; className?: string }) {
  const [bad, setBad] = useState(false);
  const initials = name.split(" ").map((w) => w[0]).slice(0, 2).join("");
  if (!src || bad) return <span className={cn("grid shrink-0 place-items-center rounded-full bg-surface-2 font-display text-muted-foreground", className)}>{initials}</span>;
  return <img decoding="async" src={src} alt="" loading="lazy" onError={() => setBad(true)} className={cn("shrink-0 rounded-full bg-surface-2 object-cover object-top", className)} />;
}

export function StatePill({ state, label }: { state: DraftState; label: string }) {
  if (state === "live") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-destructive/50 bg-destructive/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-destructive">
        {label === "Live" && <span className="dn-live-dot" />}
        {label}
      </span>
    );
  }
  return <span className="inline-flex rounded-full border border-border bg-surface-2 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>;
}

const GRADE_TONE: Record<LandingGrade, string> = {
  A: "border-success/60 bg-success/15 text-success",
  B: "border-primary/60 bg-primary/15 text-primary",
  C: "border-warning/60 bg-warning/15 text-warning",
  D: "border-destructive/60 bg-destructive/15 text-destructive",
};

export function GradeBadge({ grade, className }: { grade: LandingGrade | null; className?: string }) {
  if (!grade) return null;
  return <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-lg border font-display text-lg leading-none", GRADE_TONE[grade], className)}>{grade}</span>;
}

/** A rookie's own grade as a dynasty asset (A+ to D). Different from the landing-spot grade. */
export function ProspectGradeBadge({ grade, className }: { grade: string | null; className?: string }) {
  if (!grade) return null;
  const tone = GRADE_TONE[(grade[0] as LandingGrade) in GRADE_TONE ? (grade[0] as LandingGrade) : "D"];
  return (
    <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg border font-display text-lg leading-none", tone, className)} title="Prospect grade" aria-label={`Prospect grade ${grade}`}>
      {grade}
    </span>
  );
}

/** The landing-spot grade with its name on it, so it's never read as a grade of the player. */
export function LandingTag({ grade, className }: { grade: LandingGrade | null; className?: string }) {
  if (!grade) return null;
  return <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase", GRADE_TONE[grade], className)}>Landing {grade}</span>;
}

/** The fantasy read on a pick: path lines and the players already there who are affected. */
export function ReadBlock({ read, mark }: { read: LandingRead; mark?: ((id: string) => string | null) | undefined }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <GradeBadge grade={read.grade} />
        <span className="text-sm font-bold">{read.label}</span>
        {read.grade && <span className="text-[11px] text-muted-foreground">landing spot</span>}
      </div>
      <ul className="space-y-1 text-[13px] leading-snug text-muted-foreground">
        {read.lines.map((l) => <li key={l}>{l}</li>)}
      </ul>
      {read.affected.length > 0 && (
        <div className="space-y-1">
          {read.affected.map((a) => {
            const note = mark?.(a.id) ?? null;
            return (
              <div key={a.id} className={cn("flex items-center gap-2 rounded-lg border px-2 py-1.5 text-[12px]", note ? "border-primary/60 bg-primary/10" : "border-border bg-surface-2/60")}>
                {a.dir === "up" ? <ArrowUp className="h-3.5 w-3.5 shrink-0 text-success" /> : a.dir === "down" ? <ArrowDown className="h-3.5 w-3.5 shrink-0 text-destructive" /> : <Repeat className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
                <span className="min-w-0 flex-1 truncate"><span className="font-semibold text-foreground">{a.name}</span> <span className="text-muted-foreground">{a.pos} · {a.note}</span></span>
                {note && <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-primary">{note}</span>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Top three for a pick: the favorite large, the next two smaller under it. */
export function LikelyList({ projection, compact = false }: { projection: PickProjection; compact?: boolean }) {
  const [fav, ...rest] = projection.top;
  if (!fav) return null;
  return (
    <div className="space-y-2">
      <div>
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className={cn("truncate font-bold leading-tight", compact ? "text-base" : "text-xl")}>{fav.name}</p>
            <p className="truncate text-[12px] text-muted-foreground">{[fav.pos, fav.school].filter(Boolean).join(" · ")}</p>
          </div>
          <p className={cn("dn-num shrink-0 text-primary", compact ? "text-3xl" : "text-5xl")}>{fav.pct}<span className="text-[0.5em]">%</span></p>
        </div>
        <div className="dn-bar mt-1.5"><i style={{ width: `${fav.pct}%` }} /></div>
      </div>
      {rest.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {rest.map((c) => (
            <div key={c.id} className="rounded-xl border border-border bg-background/50 px-2.5 py-2">
              <div className="flex items-baseline justify-between gap-2">
                <p className="min-w-0 truncate text-[13px] font-semibold">{c.name}</p>
                <p className="dn-num shrink-0 text-xl text-foreground">{c.pct}%</p>
              </div>
              <p className="truncate text-[11px] text-muted-foreground">{[c.pos, c.school].filter(Boolean).join(" · ")}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SceneTabs<T extends string>({ tabs, value, onChange }: { tabs: readonly T[]; value: T; onChange: (t: T) => void }) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1" data-no-pull>
      {tabs.map((t) => (
        <button key={t} type="button" onClick={() => onChange(t)} className={cn("h-9 min-w-fit flex-1 rounded-lg px-3 text-[12px] font-bold uppercase tracking-wide", value === t ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
          {t}
        </button>
      ))}
    </div>
  );
}

/**
 * The overall number of a pick that just came in (for about nine seconds), or
 * null. Picks already on the board when the screen opens never count.
 */
export function useFreshPick(draft: ProDraft | undefined) {
  const last = draft ? [...draft.picks].reverse().find((p) => p.player)?.overall ?? 0 : null;
  const key = draft ? `${draft.sport}:${draft.year}` : "";
  const seen = useRef<{ key: string; last: number } | null>(null);
  const [fresh, setFresh] = useState<number | null>(null);
  useEffect(() => {
    if (last == null) return;
    const prev = seen.current;
    seen.current = { key, last };
    if (!prev || prev.key !== key || last <= prev.last) return;
    setFresh(last);
    const t = setTimeout(() => setFresh(null), 9_000);
    return () => clearTimeout(t);
  }, [key, last]);
  return fresh;
}

export const teamMap = (d: ProDraft) => new Map(d.teams.map((t) => [t.id, t]));
