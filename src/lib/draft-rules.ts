/**
 * Draft rules shared by the snake room, autopick, the auction and the test
 * simulator (pure, tested): how many of a position a team may draft, which
 * positions a team must leave with, and when a pick clock runs out.
 */
import { isSuperflexSlots, type SlotDef } from "./league-settings";

const BASE_CAPS: Record<string, number> = { QB: 4, RB: 8, WR: 8, TE: 3, K: 2, DEF: 2 };

function slotCount(slots: SlotDef[], slot: string) {
  return slots.filter((s) => s.slot === slot).reduce((n, s) => n + s.count, 0);
}

/**
 * Most players a team may hold at each position while drafting.
 * - Rookie drafts: no caps (the roster already exists; a 9th receiver is fine).
 * - Standard drafts (18 rounds or fewer): the long-standing fixed caps.
 * - Deep drafts (dynasty startups): caps grow with the rounds, so a 26-round
 *   draft can always be finished. Fixed caps add up to 27 players — a deeper
 *   draft ran out of legal picks and the clock stalled.
 */
export function draftCaps(opts: { rounds: number; slots: SlotDef[]; kind?: string | null }): Record<string, number> {
  if (opts.kind === "rookie") return { QB: 99, RB: 99, WR: 99, TE: 99, K: 99, DEF: 99 };
  const rounds = Math.max(1, Math.floor(opts.rounds) || 1);
  // A league that doesn't start a kicker / defense can't draft one (cap 0).
  const noKDef = (caps: Record<string, number>) => {
    if (!opts.slots.length) return caps;
    for (const p of ["K", "DEF"]) if (!positionDraftable(p, opts.slots)) caps[p] = 0;
    return caps;
  };
  if (rounds <= 18) return noKDef({ ...BASE_CAPS });
  const superflex = isSuperflexSlots(opts.slots);
  return noKDef({
    QB: Math.max(BASE_CAPS["QB"]!, Math.ceil(rounds * (superflex ? 0.24 : 0.17))),
    RB: Math.max(BASE_CAPS["RB"]!, Math.ceil(rounds * 0.45)),
    WR: Math.max(BASE_CAPS["WR"]!, Math.ceil(rounds * 0.5)),
    TE: Math.max(BASE_CAPS["TE"]!, Math.ceil(rounds * 0.2)),
    K: 2,
    DEF: 2,
  });
}

/**
 * Can this position be drafted at all? Kickers and defenses only in leagues that
 * start one (no lineup info = allowed). Everything else always.
 */
export function positionDraftable(position: string, slots: SlotDef[]): boolean {
  if (position !== "K" && position !== "DEF") return true;
  if (!slots.length) return true;
  return slotCount(slots, position) > 0;
}

/** Autopick stops stacking a position at about three quarters of its cap. */
export function softCaps(caps: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [pos, cap] of Object.entries(caps)) out[pos] = pos === "K" || pos === "DEF" ? 1 : cap >= 99 ? 99 : Math.max(2, Math.floor(cap * 0.75));
  return out;
}

/**
 * Positions every team must leave the draft with: a kicker and a defense, but
 * only when the league actually starts one. Rookie drafts require nothing.
 */
export function requiredPositions(slots: SlotDef[], kind?: string | null): string[] {
  if (kind === "rookie") return [];
  return (["K", "DEF"] as const).filter((p) => slotCount(slots, p) > 0);
}

/** The position a team has to take now to finish legal, or null. */
export function forcedPick(counts: Record<string, number>, picksLeftForTeam: number, required: string[]) {
  const missing = required.filter((p) => (counts[p] ?? 0) === 0);
  return missing.length > 0 && missing.length >= picksLeftForTeam ? missing[0]! : null;
}

/* ---------------- Pick clock ---------------- */

/** Clocks of an hour or more are "slow": they stop overnight. */
export const SLOW_CLOCK_SECONDS = 3600;
/** Overnight pause for slow clocks, US Eastern: 11 PM to 8 AM. */
export const QUIET_START_HOUR = 23;
export const QUIET_END_HOUR = 8;

function easternClock(ms: number) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23", hour: "numeric", minute: "numeric", second: "numeric" }).formatToParts(new Date(ms));
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return n("hour") * 3600 + n("minute") * 60 + n("second");
}

/**
 * When a pick clock that starts now runs out (ms since epoch). Fast clocks
 * simply add the seconds. Slow clocks (an hour or more) only count time
 * between 8 AM and 11 PM Eastern, so nobody is auto-picked in their sleep.
 */
export function pickDeadline(nowMs: number, seconds: number): number {
  if (seconds < SLOW_CLOCK_SECONDS) return nowMs + seconds * 1000;
  const dayStart = QUIET_END_HOUR * 3600;
  const dayEnd = QUIET_START_HOUR * 3600;
  let t = nowMs;
  let left = seconds;
  for (let guard = 0; guard < 40 && left > 0; guard++) {
    const clock = easternClock(t);
    if (clock >= dayEnd) { t += (86400 - clock + dayStart) * 1000; continue; }
    if (clock < dayStart) { t += (dayStart - clock) * 1000; continue; }
    const run = Math.min(left, dayEnd - clock);
    t += run * 1000;
    left -= run;
  }
  return t;
}

/** Clock choices offered in draft setup. */
export const FAST_CLOCKS = [30, 45, 60, 90, 120, 180, 300];
export const SLOW_CLOCKS = [3600, 7200, 14400, 28800, 43200, 86400];

export function clockLabel(seconds: number) {
  if (seconds < 3600) return seconds % 60 === 0 && seconds >= 120 ? `${seconds / 60} min` : `${seconds}s`;
  return `${seconds / 3600} hour${seconds === 3600 ? "" : "s"}`;
}

/* ---------- Two-speed pick clock ---------- */

export interface LateClock {
  /** First round that uses the later clock (2 or more). */
  from_round: number;
  /** Seconds a pick from that round on. */
  seconds: number;
}

/** The later-rounds clock from saved draft settings, or null when it's off or broken. */
export function lateClockOf(v: unknown): LateClock | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const from = Math.round(Number(o["from_round"]));
  const seconds = Math.round(Number(o["seconds"]));
  if (!Number.isFinite(from) || from < 2 || from > 60) return null;
  if (!Number.isFinite(seconds) || seconds < 10 || seconds > 86_400) return null;
  return { from_round: from, seconds };
}

/** Which round an overall pick (1-based) falls in. */
export function roundForPick(overall: number, teams: number): number {
  return Math.max(1, Math.ceil(Math.max(1, overall) / Math.max(1, teams)));
}

/** Seconds on the clock for a pick in `round`: the later clock once its round comes, else the normal one. */
export function clockForRound(base: number, round: number, late: unknown): number {
  const l = lateClockOf(late);
  return l && round >= l.from_round ? l.seconds : base;
}

/** "Rounds 1–10: 44s · Rounds 11–17: 30s", or just the one clock. */
export function clockPlanLabel(base: number, rounds: number, late: unknown): string {
  const l = lateClockOf(late);
  if (!l || l.from_round > rounds) return clockLabel(base);
  const first = l.from_round - 1;
  const firstPart = first === 1 ? `Round 1: ${clockLabel(base)}` : `Rounds 1–${first}: ${clockLabel(base)}`;
  const lastPart = l.from_round === rounds ? `Round ${rounds}: ${clockLabel(l.seconds)}` : `Rounds ${l.from_round}–${rounds}: ${clockLabel(l.seconds)}`;
  return `${firstPart} · ${lastPart}`;
}

/* ---------- Autopick: best player available, nudged by need ---------- */

/** Starting spots per position from the lineup (superflex counts as a QB spot). */
export function starterNeeds(slots: SlotDef[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of slots) {
    const key = s.slot === "SUPERFLEX" || s.slot === "SF" || s.slot === "OP" ? "QB" : s.slot;
    if (["QB", "RB", "WR", "TE", "K", "DEF"].includes(key)) out[key] = (out[key] ?? 0) + s.count;
  }
  return out;
}

/**
 * Which player autopick takes from a board already in best-first order: the best legal
 * player, unless a slightly lower one fills a starting spot you still need. The nudge is
 * small (about 1.5 board spots per open starter, at most 3), so it never reaches for a
 * much worse player. Kickers and defenses wait for the last rounds; a position you've
 * already stocked (past the soft cap) drops back.
 */
export function autopickChoice<T extends { id: string; position: string }>(
  board: T[],
  o: { counts: Record<string, number>; starters: Record<string, number>; picksLeft: number; legal: (pos: string) => boolean; soft: Record<string, number>; window?: number },
): T | null {
  const window = o.window ?? 14;
  let best: { p: T; score: number; i: number } | null = null;
  let seen = 0;
  for (let i = 0; i < board.length && seen < window; i++) {
    const p = board[i]!;
    if (!o.legal(p.position)) continue;
    seen++;
    const have = o.counts[p.position] ?? 0;
    const need = (o.starters[p.position] ?? 0) - have;
    let score = seen - 1;
    if (p.position === "K" || p.position === "DEF") score += o.picksLeft > 2 ? 100 : 0;
    if (need > 0) score -= 1.5 * Math.min(need, 2);
    if (have >= (o.soft[p.position] ?? 99)) score += 8;
    else if (have >= (o.starters[p.position] ?? 0) + 2) score += 2;
    if (!best || score < best.score || (score === best.score && i < best.i)) best = { p, score, i };
  }
  return best?.p ?? board.find((p) => o.legal(p.position)) ?? board[0] ?? null;
}

