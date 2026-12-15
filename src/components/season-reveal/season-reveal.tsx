/**
 * Season reveal show (Dec 14, 2026). Full screen, plays once per league per season the first time a
 * member opens the app after the regular season is final (season-reveal-gate.tsx decides when).
 *
 *  1. Intro: the league, "the regular season is final".
 *  2. Race to the 1.01 (dynasty leagues): last pick up to 1.02, a drumroll, then the 1.01 with a gold
 *     burst and the winning margin.
 *  3. The playoff field: seed 1 down, each wait a little longer, then the last spot: the two teams
 *     fighting for it flicker side by side, one lights up and the other is stamped OUT.
 *  4. Summary: the whole order and field on one screen, Watch again / Done.
 *
 * Moves on by itself; a tap skips to the next beat. Skip closes it. Pure order and timing are in
 * lib/season-reveal.ts.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Crown, RotateCcw, Trophy, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { TeamLogo } from "@/components/league/identity";
import { haptic } from "@/lib/haptics";
import { revealSteps, stepHold, type RevealData, type RevealStep, type RevealTeam } from "@/lib/season-reveal";

const pickLabel = (pick: number) => `1.${String(pick).padStart(2, "0")}`;

export default function SeasonReveal({ data, onDone }: { data: RevealData; onDone: () => void }) {
  const steps = useMemo(() => revealSteps(data), [data]);
  const [at, setAt] = useState(0);
  const step = steps[Math.min(at, steps.length - 1)]!;
  const hold = stepHold(step, data.field.length);
  const next = () => setAt((i) => Math.min(i + 1, steps.length - 1));

  // Auto-advance, and a buzz on each reveal (a bigger one on the two big moments).
  useEffect(() => {
    if (step.kind === "pick" || step.kind === "seed") haptic("medium");
    if (step.kind === "pick-one" || step.kind === "last-seed") haptic("success");
    if (step.kind === "pick-drum" || step.kind === "last-drum") haptic("warning");
    if (!Number.isFinite(hold)) return;
    const t = window.setTimeout(next, hold);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);

  // No page scroll behind the show.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const picks = data.race?.rows ?? [];
  const field = data.field;
  const lastSeed = field[field.length - 1] ?? null;
  // What has been revealed so far, for the stacks under the stage.
  const shownPicks = steps.slice(0, at + 1).flatMap((s) => (s.kind === "pick" ? [picks[s.index]!] : s.kind === "pick-one" ? [picks[0]!] : []));
  const shownSeeds = steps.slice(0, at + 1).flatMap((s) => (s.kind === "seed" ? [field[s.index]!] : s.kind === "last-seed" && lastSeed ? [lastSeed] : []));
  const inRace = ["race-title", "pick", "pick-drum", "pick-one"].includes(step.kind);
  const inField = ["field-title", "seed", "last-drum", "last-seed"].includes(step.kind);

  const ui = (
    <div className="fixed inset-0 z-[120] flex flex-col overflow-hidden bg-background text-foreground" role="dialog" aria-modal="true" aria-label={`${data.leagueName} season reveal`}>
      {/* Stage light */}
      <div className="pointer-events-none absolute left-1/2 top-[38%] h-[120vw] w-[120vw] max-h-[900px] max-w-[900px] rounded-full sr-glow"
        style={{ background: "radial-gradient(circle, color-mix(in oklab, var(--dynasty) 26%, transparent) 0%, transparent 62%)" }} />
      <div className="relative z-10 flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),12px)]">
        <p className="truncate text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          {data.leagueName}{data.preview ? " · preview" : ""}
        </p>
        {step.kind !== "summary" && (
          <Button variant="ghost" size="sm" onClick={() => setAt(steps.length - 1)} className="text-muted-foreground">
            Skip <X className="ml-1 h-4 w-4" />
          </Button>
        )}
      </div>
      {/* Progress */}
      {step.kind !== "summary" && (
        <div className="relative z-10 mx-4 mt-2 h-1 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full bg-dynasty transition-[width] duration-500" style={{ width: `${Math.round((at / (steps.length - 1)) * 100)}%` }} />
        </div>
      )}

      {step.kind === "summary" ? (
        <Summary data={data} onReplay={() => setAt(0)} onDone={onDone} />
      ) : (
        <button type="button" onClick={next} className="relative z-10 flex flex-1 flex-col items-center px-5 text-center outline-none" aria-label="Next">
          <div className="flex min-h-[52vh] w-full flex-col items-center justify-center" key={at}>
            <Stage step={step} data={data} />
          </div>
          {inRace && shownPicks.length > 0 && step.kind !== "pick-one" && (
            <Stack rows={shownPicks.filter((r) => r.pick !== 1).map((r) => ({ label: pickLabel(r.pick), team: r }))} />
          )}
          {inField && shownSeeds.length > 0 && step.kind !== "last-seed" && (
            <Stack rows={shownSeeds.map((r) => ({ label: `#${r.seed}`, team: r }))} />
          )}
          {Number.isFinite(hold) && (
            <div className="absolute inset-x-0 bottom-[max(env(safe-area-inset-bottom),16px)] text-[11px] text-muted-foreground">Tap to continue</div>
          )}
        </button>
      )}
    </div>
  );
  return createPortal(ui, document.body);
}

function Stage({ step, data }: { step: RevealStep; data: RevealData }) {
  const picks = data.race?.rows ?? [];
  const field = data.field;
  switch (step.kind) {
    case "intro":
      return (
        <>
          <p className="sr-rise text-xs font-bold uppercase tracking-[0.35em] text-dynasty">BB Sports presents</p>
          <h1 className="sr-rise mt-4 text-4xl font-black leading-tight" style={{ animationDelay: "250ms" }}>{data.leagueName}</h1>
          <p className="sr-rise mt-3 text-base text-muted-foreground" style={{ animationDelay: "700ms" }}>
            The {data.season} regular season is final.
          </p>
        </>
      );
    case "race-title":
      return (
        <>
          <Crown className="sr-rise h-12 w-12 text-dynasty" />
          <h2 className="sr-slam mt-4 text-4xl font-black uppercase">Race to the 1.01</h2>
          <p className="sr-rise mt-3 text-sm text-muted-foreground" style={{ animationDelay: "500ms" }}>
            The {data.race?.draftSeason} rookie draft order{data.race?.basis ? `, by ${data.race.basis.toLowerCase()}` : ""}.
          </p>
        </>
      );
    case "pick": {
      const r = picks[step.index]!;
      return <Reveal label={`Pick ${pickLabel(r.pick)}`} team={r} detail={`${r.record}${r.value ? ` · ${r.value}` : ""}`} />;
    }
    case "pick-drum": {
      return (
        <>
          <p className="sr-rise text-sm font-bold uppercase tracking-[0.3em] text-muted-foreground">With the first pick</p>
          <p className="sr-pulse mt-4 text-7xl font-black text-dynasty">1.01</p>
          <div className="sr-shake mt-6 flex h-24 w-24 items-center justify-center rounded-3xl border-2 border-dynasty bg-surface-2 text-4xl font-black text-dynasty">?</div>
        </>
      );
    }
    case "pick-one": {
      const r = picks[0]!;
      const margin = data.race?.margin;
      return (
        <>
          <Burst />
          <p className="sr-slam text-7xl font-black text-dynasty">1.01</p>
          <div className="sr-rise mt-5" style={{ animationDelay: "250ms" }}>
            <TeamLogo name={r.name} path={r.logo} size={112} className="rounded-3xl border-2 border-dynasty shadow-2xl" />
          </div>
          <p className="sr-rise mt-4 text-3xl font-black" style={{ animationDelay: "450ms" }}>{r.name}</p>
          <p className="sr-rise mt-2 text-sm text-muted-foreground" style={{ animationDelay: "650ms" }}>
            {r.record}{r.value ? ` · ${r.value}` : ""}{margin && Number(margin) > 0 ? ` · won it by ${margin} pts` : ""}
          </p>
        </>
      );
    }
    case "field-title":
      return (
        <>
          <Trophy className="sr-rise h-12 w-12 text-dynasty" />
          <h2 className="sr-slam mt-4 text-4xl font-black uppercase">The playoff field</h2>
          <p className="sr-rise mt-3 text-sm text-muted-foreground" style={{ animationDelay: "500ms" }}>
            {field.length} teams. One trophy.
          </p>
        </>
      );
    case "seed": {
      const r = field[step.index]!;
      return <Reveal label={`No. ${r.seed} seed`} team={r} detail={`${r.record}${r.value ? ` · ${r.value}` : ""}`} />;
    }
    case "last-drum": {
      const last = field[field.length - 1]!;
      const out = data.firstOut!;
      // Fixed order so the screen doesn't give it away by position: alphabetical.
      const pair = [last, out].sort((a, b) => a.name.localeCompare(b.name));
      return (
        <>
          <p className="sr-rise text-sm font-bold uppercase tracking-[0.3em] text-muted-foreground">One spot left</p>
          <p className="sr-pulse mt-3 text-5xl font-black text-dynasty">No. {last.seed} seed</p>
          <div className="mt-8 flex items-start justify-center gap-6">
            {pair.map((t, i) => (
              <div key={t.teamId} className="flex w-32 flex-col items-center">
                <div className="sr-flicker rounded-3xl" style={{ animationDelay: `${i * 210}ms` }}>
                  <TeamLogo name={t.name} path={t.logo} size={88} className="rounded-3xl" />
                </div>
                <p className="mt-3 line-clamp-2 text-sm font-bold">{t.name}</p>
                <p className="text-xs text-muted-foreground">{t.record}</p>
              </div>
            ))}
          </div>
        </>
      );
    }
    case "last-seed": {
      const last = field[field.length - 1]!;
      const out = data.firstOut;
      return (
        <>
          <Burst />
          <p className="sr-slam text-5xl font-black text-dynasty">No. {last.seed} seed</p>
          <div className="mt-6 flex items-start justify-center gap-6">
            <div className="sr-rise flex w-32 flex-col items-center" style={{ animationDelay: "200ms" }}>
              <TeamLogo name={last.name} path={last.logo} size={96} className="rounded-3xl border-2 border-dynasty shadow-2xl" />
              <p className="mt-3 line-clamp-2 text-base font-black">{last.name}</p>
              <p className="text-xs text-muted-foreground">{last.record}</p>
            </div>
            {out && (
              <div className="relative flex w-28 flex-col items-center opacity-50 grayscale">
                <TeamLogo name={out.name} path={out.logo} size={72} className="rounded-3xl" />
                <span className="sr-slam absolute top-5 -rotate-12 rounded-md border-2 border-destructive px-2 text-lg font-black uppercase text-destructive" style={{ animationDelay: "500ms" }}>Out</span>
                <p className="mt-3 line-clamp-2 text-sm font-bold">{out.name}</p>
              </div>
            )}
          </div>
        </>
      );
    }
    default:
      return null;
  }
}

function Reveal({ label, team, detail }: { label: string; team: RevealTeam; detail: string }) {
  return (
    <>
      <p className="sr-slam text-4xl font-black uppercase text-dynasty">{label}</p>
      <div className="sr-rise mt-5" style={{ animationDelay: "350ms" }}>
        <TeamLogo name={team.name} path={team.logo} size={96} className="rounded-3xl shadow-xl" />
      </div>
      <p className="sr-rise mt-4 text-2xl font-black" style={{ animationDelay: "550ms" }}>{team.name}</p>
      <p className="sr-rise mt-1 text-sm text-muted-foreground" style={{ animationDelay: "700ms" }}>{detail}</p>
    </>
  );
}

/** Gold flash and spinning light beams behind the two big reveals. */
function Burst() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <div className="absolute left-1/2 top-[38%] h-[160vmax] w-[160vmax]"
        style={{ animation: "beamSpin 14s linear infinite", background: "repeating-conic-gradient(from 0deg, color-mix(in oklab, var(--dynasty) 16%, transparent) 0deg 8deg, transparent 8deg 22deg)" }} />
      <div className="absolute left-1/2 top-[38%] h-40 w-40 rounded-full bg-dynasty" style={{ animation: "burstFlash 900ms ease-out both" }} />
      <div className="absolute inset-0 bg-dynasty" style={{ animation: "cardWhiteout 600ms ease-out both" }} />
    </div>
  );
}

function Stack({ rows }: { rows: { label: string; team: RevealTeam }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: "smooth" }); }, [rows.length]);
  return (
    <div ref={ref} className="w-full max-w-sm flex-1 space-y-1.5 overflow-y-auto pb-12">
      {rows.map((r) => (
        <div key={r.label + r.team.teamId} className="sr-row flex items-center gap-3 rounded-xl border border-border bg-card/80 px-3 py-2 text-left">
          <span className="w-10 text-sm font-black text-dynasty">{r.label}</span>
          <TeamLogo name={r.team.name} path={r.team.logo} size={28} className="rounded-lg" />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{r.team.name}</span>
          <span className="text-xs text-muted-foreground">{r.team.record}</span>
        </div>
      ))}
    </div>
  );
}

function Summary({ data, onReplay, onDone }: { data: RevealData; onReplay: () => void; onDone: () => void }) {
  const one = data.race?.rows[0];
  return (
    <div className="relative z-10 flex flex-1 flex-col overflow-y-auto px-4 pb-[max(env(safe-area-inset-bottom),16px)] pt-4">
      {one && (
        <div className="sr-rise rounded-2xl border-2 border-dynasty bg-card p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-dynasty">The 1.01 · {data.race?.draftSeason} rookie draft</p>
          <div className="mt-3 flex items-center gap-3">
            <TeamLogo name={one.name} path={one.logo} size={56} className="rounded-2xl" />
            <div className="min-w-0">
              <p className="truncate text-xl font-black">{one.name}</p>
              <p className="text-xs text-muted-foreground">{one.record}{one.value ? ` · ${one.value}` : ""}{data.race?.margin && Number(data.race.margin) > 0 ? ` · by ${data.race.margin} pts` : ""}</p>
            </div>
          </div>
          {(data.race?.rows.length ?? 0) > 1 && (
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {data.race!.rows.slice(1).map((r) => (
                <div key={r.teamId} className="flex items-center gap-2 text-xs">
                  <span className="w-9 font-bold text-dynasty">{pickLabel(r.pick)}</span>
                  <span className="truncate">{r.name}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="sr-rise mt-4 rounded-2xl border border-border bg-card p-4" style={{ animationDelay: "150ms" }}>
        <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-dynasty">The playoff field</p>
        <div className="mt-3 space-y-2">
          {data.field.map((t) => (
            <div key={t.teamId} className="flex items-center gap-3">
              <span className="w-7 text-sm font-black text-dynasty">#{t.seed}</span>
              <TeamLogo name={t.name} path={t.logo} size={30} className="rounded-lg" />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{t.name}</span>
              <span className="text-xs text-muted-foreground">{t.record}</span>
            </div>
          ))}
          {data.firstOut && (
            <p className="pt-1 text-xs text-muted-foreground">First team out: {data.firstOut.name} ({data.firstOut.record})</p>
          )}
        </div>
      </div>
      <div className="mt-auto flex gap-2 pt-5">
        <Button variant="outline" className="flex-1" onClick={onReplay}><RotateCcw className="mr-2 h-4 w-4" /> Watch again</Button>
        <Button className="flex-1" onClick={onDone}>Done</Button>
      </div>
    </div>
  );
}
