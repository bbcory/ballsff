/**
 * Halftime on the live game page (Nov 23, 2026). Three clear states instead of
 * the header sitting on "Q2 0:00":
 *  - Halftime: gold "Halftime" badge, a countdown bar and the score at the half
 *  - Ending:   the badge turns amber ("Q3 soon" / "2nd half soon") and pulses
 *  - Resumed:  a short "Second half underway" line for the first few minutes
 * The rules are pure in lib/halftime.ts.
 */
import { useEffect, useState } from "react";

import { halfPeriod, halftimeCountdown, halftimePhase, isAtHalftime, type HalftimeInput, type HalftimePhase } from "@/lib/halftime";
import type { SportKey } from "@/lib/sports-config";
import { cn } from "@/lib/utils";

const SEEN_KEY = (gameId: string) => `bb-halftime-seen:${gameId}`;

function readSeen(gameId: string): number | null {
  try {
    const v = Number(localStorage.getItem(SEEN_KEY(gameId)));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch { return null; }
}
function writeSeen(gameId: string, at: number) {
  try { localStorage.setItem(SEEN_KEY(gameId), String(at)); } catch { /* storage off */ }
}

/** The halftime phase for this game, re-checked every 15 s while it matters. */
export function useHalftimePhase(
  gameId: string,
  game: HalftimeInput | null,
  plays: { period: number }[],
): HalftimePhase {
  const [now, setNow] = useState(() => Date.now());
  const atHalf = game ? isAtHalftime(game) : false;
  const nearHalf = Boolean(game && game.status === "in" && game.period >= halfPeriod(game.sport) && game.period <= halfPeriod(game.sport) + 1);

  // Remember when this device first saw the break, for feeds that don't send play times.
  useEffect(() => {
    if (!atHalf) return;
    if (readSeen(gameId) == null) writeSeen(gameId, Date.now());
  }, [atHalf, gameId]);

  useEffect(() => {
    if (!nearHalf) return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(t);
  }, [nearHalf]);

  if (!game || !nearHalf) return null;
  return halftimePhase(game, plays as { period: number; wallclock?: string | null }[], now, readSeen(gameId));
}

function badgeLabel(phase: Extract<HalftimePhase, { kind: "halftime" }>, sport: SportKey) {
  if (!phase.ending) return "Halftime";
  return sport === "soccer" || sport === "ncaam" ? "2nd half soon" : "Q3 soon";
}

/** Sits under the score in place of "Q2 0:00". */
export function HalftimeBadge({ phase, sport, compact = false }: { phase: HalftimePhase; sport: SportKey; compact?: boolean }) {
  if (!phase || phase.kind !== "halftime") return null;
  return (
    <span
      role="status"
      className={cn(
        "mt-1 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-extrabold uppercase leading-4 tracking-[0.14em]",
        compact ? "text-[10px]" : "text-[11px]",
        phase.ending ? "border-warning/50 bg-warning/15 text-warning" : "border-primary/40 bg-primary/10 text-primary",
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", phase.ending ? "bb-pulse bg-warning" : "bg-primary")} />
      {badgeLabel(phase, sport)}
    </span>
  );
}

/**
 * The strip under the score while it's halftime (in place of the field and drive),
 * or a one-line "underway" note right after the restart.
 */
export function HalftimeStrip({
  phase,
  sport,
  away,
  home,
  winLine,
  className,
}: {
  phase: HalftimePhase;
  sport: SportKey;
  away: { code: string; score: number };
  home: { code: string; score: number };
  winLine?: string | null | undefined;
  className?: string;
}) {
  if (!phase) return null;
  const halves = sport === "soccer" || sport === "ncaam";

  if (phase.kind === "resumed") {
    return (
      <div className={cn("flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-primary", className)} role="status">
        <span className="h-1.5 w-1.5 bb-pulse rounded-full bg-destructive" />
        {halves ? "Second half underway" : "Third quarter underway"}
        <span className="h-px flex-1 bg-primary/30" />
      </div>
    );
  }

  const leader = away.score === home.score ? null : away.score > home.score ? away : home;
  const trailer = leader === away ? home : away;
  const scoreLine = leader ? `${leader.code} leads ${leader.score}–${trailer.score}` : `Tied ${away.score}–${home.score}`;
  const tone = phase.ending ? "warning" : "primary";

  return (
    <div className={cn("py-1.5", className)}>
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em]">
        <span className={tone === "warning" ? "text-warning" : "text-primary"}>
          {phase.ending ? "Halftime ending" : "Halftime"}
        </span>
        <span className="text-muted-foreground">·</span>
        <span className="min-w-0 truncate text-foreground">{scoreLine}</span>
        <span className="ml-auto shrink-0 tabular-nums text-muted-foreground">{halftimeCountdown(phase, sport)}</span>
      </div>
      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted-foreground/20" aria-hidden>
        <div
          className={cn("h-full rounded-full transition-[width] duration-1000", tone === "warning" ? "bb-pulse bg-warning" : "bg-primary")}
          style={{ width: `${Math.round((phase.progress ?? 0.5) * 100)}%`, opacity: phase.progress == null ? 0.35 : 1 }}
        />
      </div>
      {winLine ? <p className="mt-1 text-right text-[10px] font-semibold uppercase tabular-nums text-muted-foreground">{winLine}</p> : null}
    </div>
  );
}

/** Pinned at the top of the play feed during the break. */
export function HalftimeFeedCard({
  phase,
  sport,
  away,
  home,
}: {
  phase: HalftimePhase;
  sport: SportKey;
  away: { code: string; score: number; logo?: string };
  home: { code: string; score: number; logo?: string };
}) {
  if (!phase || phase.kind !== "halftime") return null;
  const halves = sport === "soccer" || sport === "ncaam";
  const ending = phase.ending;
  return (
    <div
      className={cn(
        "mb-2 overflow-hidden rounded-xl border",
        ending ? "border-warning/50 bg-warning/5" : "border-primary/40 bg-primary/5",
      )}
      role="status"
      aria-live="polite"
    >
      <div className={cn("flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em]", ending ? "bg-warning/10 text-warning" : "bg-primary/10 text-primary")}>
        <span className={cn("h-1.5 w-1.5 rounded-full", ending ? "bb-pulse bg-warning" : "bg-primary")} />
        {ending ? (halves ? "Second half about to start" : "Third quarter about to start") : "Halftime"}
        <span className="ml-auto text-muted-foreground">{halftimeCountdown(phase, sport)}</span>
      </div>
      <div className="flex items-center justify-center gap-3 px-3 py-2.5">
        <span className="font-display text-[15px] font-bold uppercase text-muted-foreground">{away.code}</span>
        <span className="font-display text-[26px] font-bold leading-none tabular-nums text-foreground">{away.score}</span>
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">at the half</span>
        <span className="font-display text-[26px] font-bold leading-none tabular-nums text-foreground">{home.score}</span>
        <span className="font-display text-[15px] font-bold uppercase text-muted-foreground">{home.code}</span>
      </div>
    </div>
  );
}
