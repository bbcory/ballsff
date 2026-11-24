/**
 * Halftime states for the live game page (Nov 23, 2026).
 *
 * Cory's ask: a clear way to show it's halftime, then that halftime is about
 * to end, then that the second half has started — instead of the header
 * just sitting on "Q2 0:00".
 *
 * Pure: the page passes in the game's status and plays, plus "now".
 *  - halftime        → the break is on (with a countdown when we know when it started)
 *  - halftime ending → the last few minutes of the expected break
 *  - resumed         → the first few minutes / plays of the second half
 */
import type { SportKey } from "@/lib/sports-config";

/** Expected length of the break, in minutes. Real breaks run close to these. */
const BREAK_MINUTES: Partial<Record<SportKey, number>> = {
  nfl: 13,
  ncaaf: 20,
  nba: 15,
  wnba: 15,
  ncaam: 15,
  ncaaw: 15,
  soccer: 15,
};

/** The "about to end" window: this many minutes left (or past the expected end). */
export const ENDING_MINUTES = 3;
/** How long "2nd half underway" stays up after the restart. */
export const RESUMED_MINUTES = 3;
/** Without play times, "underway" stays up for this many second-half plays. */
export const RESUMED_PLAYS = 3;

export function hasHalftime(sport: SportKey): boolean {
  return BREAK_MINUTES[sport] != null;
}

export function breakMinutes(sport: SportKey): number {
  return BREAK_MINUTES[sport] ?? 15;
}

/** The period that ends at halftime: 1 for sports played in halves, 2 for quarters. */
export function halfPeriod(sport: SportKey): number {
  return sport === "soccer" || sport === "ncaam" ? 1 : 2;
}

function clockAtZero(clock: string) {
  return /^\s*0+(:0+)?(\.0+)?\s*$/.test(clock ?? "");
}

export interface HalftimeInput {
  sport: SportKey;
  status: "pre" | "in" | "post";
  period: number;
  clock: string;
  statusDetail: string;
}

/** True while the game is at the half. */
export function isAtHalftime(g: HalftimeInput): boolean {
  if (g.status !== "in" || !hasHalftime(g.sport)) return false;
  if (/half\s*-?\s*time|^\s*ht\s*$/i.test(g.statusDetail ?? "")) return true;
  // Soccer clocks don't read 0:00 at the break; trust only the status there.
  if (g.sport === "soccer") return false;
  return g.period === halfPeriod(g.sport) && clockAtZero(g.clock);
}

export type HalftimePhase =
  | {
      kind: "halftime";
      /** True in the last few minutes of the expected break (or after it). */
      ending: boolean;
      /** Whole minutes left in the expected break; null when the start time isn't known. */
      minutesLeft: number | null;
      /** 0–1 share of the expected break gone; null when unknown. */
      progress: number | null;
    }
  | { kind: "resumed" }
  | null;

interface PlayLike {
  period: number;
  wallclock?: string | null;
}

function playTime(p: PlayLike | undefined): number | null {
  if (!p?.wallclock) return null;
  const t = Date.parse(p.wallclock);
  return Number.isFinite(t) ? t : null;
}

/**
 * When the break started: the latest first-half play's time (the end-of-half
 * play), else the time this device first saw the break (`seenAt`).
 * Plays are newest first.
 */
export function halftimeStartedAt(sport: SportKey, plays: PlayLike[], seenAt: number | null): number | null {
  const last = plays.find((p) => p.period === halfPeriod(sport));
  return playTime(last) ?? seenAt;
}

export function halftimePhase(
  g: HalftimeInput,
  plays: PlayLike[],
  now: number,
  seenAt: number | null = null,
): HalftimePhase {
  if (!hasHalftime(g.sport) || g.status !== "in") return null;

  if (isAtHalftime(g)) {
    const started = halftimeStartedAt(g.sport, plays, seenAt);
    if (started == null || started > now + 60_000) return { kind: "halftime", ending: false, minutesLeft: null, progress: null };
    const total = breakMinutes(g.sport) * 60_000;
    const gone = Math.max(0, now - started);
    const leftMs = total - gone;
    const minutesLeft = Math.max(0, Math.ceil(leftMs / 60_000));
    return {
      kind: "halftime",
      ending: leftMs <= ENDING_MINUTES * 60_000,
      minutesLeft,
      progress: Math.min(1, gone / total),
    };
  }

  // Second half just started.
  const second = halfPeriod(g.sport) + 1;
  if (g.period !== second) return null;
  const secondHalf = plays.filter((p) => p.period === second);
  const first = secondHalf[secondHalf.length - 1];
  const restartAt = playTime(first);
  if (restartAt != null) return now - restartAt <= RESUMED_MINUTES * 60_000 ? { kind: "resumed" } : null;
  return secondHalf.length <= RESUMED_PLAYS ? { kind: "resumed" } : null;
}

/** Short words for the countdown line. */
export function halftimeCountdown(phase: HalftimePhase, sport: SportKey): string {
  if (!phase || phase.kind !== "halftime") return "";
  const half = sport === "soccer" || sport === "ncaam" ? "2nd half" : "3rd quarter";
  if (phase.minutesLeft == null) return `${half} after the break`;
  if (phase.minutesLeft <= 0) return `${half} any moment`;
  if (phase.ending) return `${half} in ${phase.minutesLeft} min`;
  return `${half} in ~${phase.minutesLeft} min`;
}
