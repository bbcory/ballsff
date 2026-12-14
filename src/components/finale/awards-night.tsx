/**
 * Awards Night: the league's end-of-season ceremony. Each award is teased
 * (title, what it's for, the trophy in shadow), then revealed on tap. Laughs
 * first, the big ones last, the championship at the end, then the haul.
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight, Coins, Share2, SkipForward, Sparkles, X } from "lucide-react";
import { toast } from "sonner";

import { AwardArt } from "@/components/finale/award-art";
import { Button } from "@/components/ui/button";
import { haptic } from "@/lib/haptics";
import { awardTally, type CeremonyEntry } from "@/lib/season-finale";
import type { FinaleView } from "@/lib/season-wrap";

type Step = { kind: "intro" } | { kind: "award"; i: number; revealed: boolean } | { kind: "haul" };

export function AwardsNight({ view, onSeen }: { view: FinaleView; onSeen?: () => void }) {
  const navigate = useNavigate();
  const entries = view.ceremony;
  const [step, setStep] = useState<Step>({ kind: "intro" });
  const names = useMemo(() => new Map(view.teams.map((t) => [t.id, t.name])), [view.teams]);
  const logos = useMemo(() => new Map(view.teams.map((t) => [t.id, t.logo])), [view.teams]);
  const nm = (id: string) => names.get(id) ?? "Team";

  useEffect(() => {
    if (step.kind === "haul") onSeen?.();
  }, [step.kind, onSeen]);

  const close = () => void navigate({ to: "/" });
  const next = () => {
    haptic("light");
    setStep((s) => {
      if (s.kind === "intro") return entries.length ? { kind: "award", i: 0, revealed: false } : { kind: "haul" };
      if (s.kind === "award" && !s.revealed) return { ...s, revealed: true };
      if (s.kind === "award") return s.i + 1 < entries.length ? { kind: "award", i: s.i + 1, revealed: false } : { kind: "haul" };
      return s;
    });
  };
  useEffect(() => {
    if (step.kind === "award" && step.revealed) haptic(entries[step.i]?.tier === "champion" ? "success" : "medium");
  }, [step, entries]);

  const progress = step.kind === "intro" ? 0 : step.kind === "haul" ? 1 : (step.i + (step.revealed ? 1 : 0.5)) / Math.max(1, entries.length);

  return (
    <div className="fixed inset-0 z-[90] flex flex-col overflow-hidden bg-background text-foreground">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,var(--color-primary)_0%,transparent_55%)] opacity-[0.12]" />
      <header className="relative z-10 flex items-center gap-3 px-4 pb-2 pt-[max(0.75rem,var(--safe-top))]">
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
        {step.kind === "award" && (
          <button type="button" onClick={() => setStep({ kind: "haul" })} className="flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
            <SkipForward className="h-3.5 w-3.5" /> Results
          </button>
        )}
        <button type="button" onClick={close} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground"><X className="h-4 w-4" /></button>
      </header>
      {view.state === "preview" && <p className="relative z-10 mx-4 rounded-lg bg-warning/15 px-3 py-1.5 text-center text-[11px] font-semibold text-warning">Admin preview — the season isn't over, so these are today's leaders.</p>}

      <main className="relative z-10 flex min-h-0 flex-1 flex-col">
        {step.kind === "intro" && (
          <button type="button" onClick={next} className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <AwardArt awardKey="champion" tier="champion" size={150} className="bb-finale-float" />
            <p className="mt-8 text-[12px] font-extrabold uppercase tracking-[0.32em] text-primary">The {view.season} season</p>
            <h1 className="mt-3 font-display text-[54px] uppercase leading-[0.9]">{view.leagueName}<br />Awards Night</h1>
            <p className="mt-4 max-w-xs text-[15px] text-muted-foreground">{entries.length} awards. The good, the lucky, the ones nobody wants, and a champion.</p>
            <span className="mt-10 inline-flex items-center gap-1 rounded-full bg-primary px-6 py-3 text-[15px] font-bold text-primary-foreground">Start the show <ChevronRight className="h-4 w-4" /></span>
          </button>
        )}

        {step.kind === "award" && entries[step.i] && (
          <AwardStage key={`${step.i}-${step.revealed}`} entry={entries[step.i]!} revealed={step.revealed} n={step.i + 1} total={entries.length}
            winner={nm(entries[step.i]!.teamId)} logo={logos.get(entries[step.i]!.teamId) ?? null} mine={entries[step.i]!.teamId === view.myTeamId}
            runnersUp={entries[step.i]!.runnersUp.map((r) => ({ name: nm(r.teamId), display: r.display }))} league={view.leagueName} season={view.season} onNext={next} />
        )}

        {step.kind === "haul" && <Haul view={view} nm={nm} />}
      </main>
    </div>
  );
}

function AwardStage({ entry, revealed, n, total, winner, logo, mine, runnersUp, league, season, onNext }: {
  entry: CeremonyEntry; revealed: boolean; n: number; total: number; winner: string; logo: string | null; mine: boolean;
  runnersUp: { name: string; display: string }[]; league: string; season: number; onNext: () => void;
}) {
  const champ = entry.tier === "champion";
  const share = async () => {
    try {
      const { shareFinaleCard } = await import("@/lib/finale-card");
      await shareFinaleCard({ kicker: `${season} Awards Night`, title: entry.title, big: winner, bigLabel: [entry.display, entry.detail].filter(Boolean).join(" · "), sub: league, tone: entry.tier === "shame" ? "muted" : entry.tier === "fun" ? "cyan" : "gold" }, `award-${entry.key}.png`);
    } catch { toast.error("Couldn't make that image."); }
  };
  return (
    <div className="relative flex flex-1 flex-col items-center px-6 pb-[max(1.25rem,var(--safe-bottom))] text-center">
      {revealed && champ && (
        <>
          <div aria-hidden className="bb-celebrate-rays pointer-events-none absolute left-1/2 top-[30%] h-[140vmax] w-[140vmax] -translate-x-1/2 -translate-y-1/2" />
          {Array.from({ length: 18 }, (_, i) => (
            <span key={i} aria-hidden className="bb-spark pointer-events-none absolute left-1/2 top-[30%] h-1.5 w-1.5 rounded-full" style={{ "--a": `${(i / 18) * 360}deg`, "--d": `${130 + (i % 4) * 40}px`, animationDelay: `${0.15 + (i % 5) * 0.05}s` } as React.CSSProperties} />
          ))}
        </>
      )}
      <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.25em] text-muted-foreground">Award {n} of {total}</p>
      <div className={`relative mt-6 ${revealed ? "bb-finale-pop" : "bb-finale-shadow"}`}>
        <AwardArt awardKey={entry.key} tier={entry.tier} size={champ ? 190 : 160} />
      </div>
      <h2 className="mt-6 font-display text-[44px] uppercase leading-[0.92]">{entry.title}</h2>
      <p className="mt-2 max-w-xs text-[14px] text-muted-foreground">{entry.blurb}</p>

      {!revealed ? (
        <button type="button" onClick={onNext} className="mt-auto flex w-full max-w-sm flex-col items-center gap-2 pb-2">
          <span className="text-[15px] italic text-muted-foreground">And it goes to…</span>
          <span className="w-full rounded-xl bg-primary py-3.5 text-[15px] font-bold text-primary-foreground">Reveal</span>
        </button>
      ) : (
        <div className="bb-finale-rise mt-5 flex w-full max-w-sm flex-1 flex-col items-center">
          <div className="flex items-center gap-2">
            {logo ? <img decoding="async" src={logo} alt="" className="h-9 w-9 rounded-full object-cover" /> : null}
            <p className={`font-display text-[38px] uppercase leading-none ${entry.tier === "shame" ? "text-foreground" : "text-primary"}`}>{winner}</p>
          </div>
          <p className="num mt-2 text-[22px] font-bold">{entry.display}</p>
          {entry.detail && <p className="mt-0.5 text-[13px] text-muted-foreground">{entry.detail}</p>}
          <p className="mt-3 text-[15px] italic">{entry.why}</p>
          {mine && <p className="mt-3 inline-flex items-center gap-1 rounded-full bg-primary/15 px-3 py-1 text-[12px] font-bold text-primary"><Sparkles className="h-3.5 w-3.5" />{entry.tier === "shame" ? "That one's yours. Sorry." : "That's you."}</p>}
          {entry.points > 0 && <p className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-muted-foreground"><Coins className="h-3.5 w-3.5" />+{entry.points} BB Points</p>}
          {runnersUp.length > 0 && (
            <p className="mt-3 text-[12px] text-muted-foreground">Next: {runnersUp.map((r) => `${r.name} (${r.display})`).join(" · ")}</p>
          )}
          <div className="mt-auto flex w-full gap-2 pt-4">
            <Button type="button" variant="outline" className="h-12 rounded-xl px-4" onClick={() => void share()} aria-label="Share"><Share2 className="h-4 w-4" /></Button>
            <Button type="button" className="h-12 flex-1 rounded-xl text-[15px] font-bold" onClick={onNext}>{n === total ? "See the haul" : "Next award"}</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Haul({ view, nm }: { view: FinaleView; nm: (id: string) => string }) {
  const tally = awardTally(view.ceremony);
  const rows = view.teams
    .map((t) => ({ t, won: view.ceremony.filter((e) => e.teamId === t.id && e.tier !== "shame"), shame: view.ceremony.filter((e) => e.teamId === t.id && e.tier === "shame") }))
    .sort((a, b) => (tally.get(b.t.id)?.wins ?? 0) - (tally.get(a.t.id)?.wins ?? 0));
  const champ = view.championTeamId;
  return (
    <div className="flex flex-1 flex-col overflow-y-auto px-4 pb-[max(1.5rem,var(--safe-bottom))]">
      <div className="mt-2 text-center">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.3em] text-primary">The haul</p>
        {champ && <h2 className="mt-2 font-display text-[40px] uppercase leading-[0.92]">{nm(champ)}<br /><span className="text-primary">{view.season} Champion</span></h2>}
      </div>
      <div className="mt-5 space-y-2">
        {rows.filter((r) => r.won.length || r.shame.length).map(({ t, won, shame }) => (
          <div key={t.id} className={`panel px-3 py-2.5 ${t.id === view.myTeamId ? "border-primary/50" : ""}`}>
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate text-[14px] font-bold">{t.name}{t.id === view.myTeamId ? " · You" : ""}</p>
              <span className="num text-[12px] text-muted-foreground">{won.length} won{shame.length ? ` · ${shame.length} to forget` : ""}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[...won, ...shame].map((e) => (
                <span key={e.key} className="flex items-center gap-1 rounded-lg bg-surface-2 py-0.5 pl-0.5 pr-2 text-[11px] font-semibold">
                  <AwardArt awardKey={e.key} tier={e.tier} size={22} />{e.title}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-5 grid gap-2">
        {view.myWrap && (
          <Link to="/wrapped/$leagueId" params={{ leagueId: view.leagueId }} className="flex h-12 items-center justify-center rounded-xl bg-primary text-[15px] font-bold text-primary-foreground">
            Open your Season Wrapped
          </Link>
        )}
        <Link to="/superlatives" className="flex h-11 items-center justify-center rounded-xl border border-border text-[13px] font-semibold">Every award and full leaderboards</Link>
      </div>
    </div>
  );
}
