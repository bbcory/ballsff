/**
 * Game flow facts derived only from the play-by-play we already store:
 * score differential over time, biggest leads, lead changes and scoring runs.
 */
import type { SportKey } from "@/lib/sports-config";

export interface FlowPlay {
  sequence: number;
  period: number;
  clock: string;
  team: string;
  homeScore: number;
  awayScore: number;
}

const PERIOD_SECONDS: Partial<Record<SportKey, number>> = {
  wnba: 600, nba: 720, ncaaw: 600, ncaam: 1200, nhl: 1200, nfl: 900, ncaaf: 900, soccer: 2700,
};
const REG_PERIODS: Partial<Record<SportKey, number>> = {
  wnba: 4, ncaabsb: 9, nba: 4, ncaaw: 4, ncaam: 2, nhl: 3, nfl: 4, ncaaf: 4, soccer: 2, mlb: 9,
};
const OT_SECONDS: Partial<Record<SportKey, number>> = { wnba: 300, nba: 300, ncaaw: 300, ncaam: 300, nhl: 300, nfl: 600, ncaaf: 900 };

function clockSeconds(clock: string) {
  const m = clock.match(/(\d+):(\d{1,2}(?:\.\d+)?)/);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  const s = Number.parseFloat(clock);
  return Number.isFinite(s) ? s : 0;
}

export function periodCount(sport: SportKey) {
  return REG_PERIODS[sport] ?? 4;
}

/** Elapsed game seconds (or a period-based index for sports without a clock). */
export function elapsed(sport: SportKey, period: number, clock: string) {
  const len = PERIOD_SECONDS[sport];
  const reg = periodCount(sport);
  if (!len) return Math.max(0, period - 1);
  if (sport === "soccer") return Math.min(len * reg, clockSeconds(clock)); // soccer clock counts up
  if (period <= reg) return (period - 1) * len + (len - clockSeconds(clock));
  const ot = OT_SECONDS[sport] ?? len;
  return reg * len + (period - reg - 1) * ot + (ot - clockSeconds(clock));
}

export function totalSeconds(sport: SportKey, lastPeriod: number) {
  const len = PERIOD_SECONDS[sport];
  const reg = periodCount(sport);
  if (!len) return Math.max(reg, lastPeriod);
  return reg * len + Math.max(0, lastPeriod - reg) * (OT_SECONDS[sport] ?? len);
}

export interface GameFlow {
  points: Array<{ t: number; diff: number }>; // diff = away - home
  leadChanges: number;
  biggest: { away: { lead: number; period: number; clock: string } | null; home: { lead: number; period: number; clock: string } | null };
  runs: Array<{ team: "away" | "home"; pts: number; opp: number; start: FlowPlay; end: FlowPlay }>;
  active: { team: "away" | "home"; pts: number; opp: number; seconds: number } | null;
  end: number;
}

/** Plays may arrive newest first; the flow is computed in game order. */
export function gameFlow(sport: SportKey, plays: FlowPlay[], minRun = 8): GameFlow {
  const ordered = [...plays].sort((a, b) => a.sequence - b.sequence);
  const points: GameFlow["points"] = [{ t: 0, diff: 0 }];
  let lastSign = 0;
  let leadChanges = 0;
  const biggest: GameFlow["biggest"] = { away: null, home: null };
  const scoring: Array<{ play: FlowPlay; side: "away" | "home"; pts: number }> = [];
  let prevA = 0, prevH = 0;
  // Only the newest plays may be loaded (the feed pages older ones in). Then the first play we hold already
  // carries a score no single play can make, and it is where the flow starts, not one giant score
  // (Dec 21, 2026: Pacers-Lakers showed a "74-22 run" from 3:49 Q2).
  const first = ordered[0];
  const maxOnePlay = sport === "nhl" || sport === "soccer" ? 1 : sport === "nfl" || sport === "ncaaf" ? 8 : 4;
  if (first && first.awayScore + first.homeScore > maxOnePlay) {
    prevA = first.awayScore; prevH = first.homeScore;
    points[0] = { t: elapsed(sport, first.period, first.clock), diff: first.awayScore - first.homeScore };
    lastSign = Math.sign(first.awayScore - first.homeScore);
  }
  for (const p of ordered) {
    if (p.awayScore === prevA && p.homeScore === prevH) continue;
    const dA = p.awayScore - prevA, dH = p.homeScore - prevH;
    if (dA < 0 || dH < 0) { prevA = p.awayScore; prevH = p.homeScore; continue; }
    if (dA > 0) scoring.push({ play: p, side: "away", pts: dA });
    if (dH > 0) scoring.push({ play: p, side: "home", pts: dH });
    prevA = p.awayScore; prevH = p.homeScore;
    const diff = p.awayScore - p.homeScore;
    points.push({ t: elapsed(sport, p.period, p.clock), diff });
    const sign = Math.sign(diff);
    if (sign !== 0) {
      if (lastSign !== 0 && sign !== lastSign) leadChanges += 1;
      lastSign = sign;
    }
    if (diff > 0 && diff > (biggest.away?.lead ?? 0)) biggest.away = { lead: diff, period: p.period, clock: p.clock };
    if (diff < 0 && -diff > (biggest.home?.lead ?? 0)) biggest.home = { lead: -diff, period: p.period, clock: p.clock };
  }

  // Runs: a stretch one side outscores the other at least 3:1, net >= minRun.
  const runs: GameFlow["runs"] = [];
  let i = 0;
  while (i < scoring.length) {
    const side = scoring[i]!.side;
    let pts = 0, opp = 0, best = -1, bestPts = 0, bestOpp = 0, count = 0, bestCount = 0;
    for (let j = i; j < scoring.length; j++) {
      const s = scoring[j]!;
      if (s.side === side) { pts += s.pts; count += 1; } else opp += s.pts;
      if (opp * 3 > pts) break;
      if (s.side === side && pts - opp > bestPts - bestOpp) { best = j; bestPts = pts; bestOpp = opp; bestCount = count; }
    }
    // A run is at least two scores (Dec 21, 2026: one touchdown showed as a "7-0 run at 5:41 Q1 – 5:41 Q1").
    if (best >= 0 && bestPts - bestOpp >= minRun && bestCount >= 2) {
      runs.push({ team: side, pts: bestPts, opp: bestOpp, start: scoring[i]!.play, end: scoring[best]!.play });
      i = best + 1;
    } else i += 1;
  }

  // Active run: counted back from the latest score.
  let active: GameFlow["active"] = null;
  const last = scoring.at(-1);
  if (last) {
    let pts = 0, opp = 0, startIdx = scoring.length - 1;
    for (let j = scoring.length - 1; j >= 0; j--) {
      const s = scoring[j]!;
      if (s.side === last.side) pts += s.pts; else opp += s.pts;
      if (opp * 3 > pts) { if (s.side !== last.side) opp -= s.pts; break; }
      if (s.side === last.side) startIdx = j;
    }
    const startPlay = scoring[startIdx]!.play;
    const latest = ordered.at(-1)!;
    if (pts - opp >= 7) {
      active = { team: last.side, pts, opp, seconds: Math.max(0, elapsed(sport, latest.period, latest.clock) - elapsed(sport, startPlay.period, startPlay.clock)) };
    }
  }

  const latest = ordered.at(-1);
  const end = latest ? Math.max(totalSeconds(sport, latest.period), points.at(-1)?.t ?? 0) : totalSeconds(sport, 1);
  return { points, leadChanges, biggest, runs: runs.sort((a, b) => b.pts - b.opp - (a.pts - a.opp)), active, end };
}
