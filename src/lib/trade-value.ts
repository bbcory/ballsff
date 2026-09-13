/**
 * League-specific trade valuation. ALL trade math lives here — UI components
 * must not re-implement any formula in this file.
 *
 * League: 10-team ESPN redraft, 1QB, starters QB/RB/RB/WR/WR/TE/FLEX/D-ST/K,
 * ESPN default scoring except TE receptions are 1.25 PPR instead of 1.00.
 */

export interface ValuationPlayer {
  playerId: string;
  name: string;
  position: string;
  proTeam: string;
  injury: string;
  /** Season projected fantasy points (full PPR). */
  seasonProjection: number;
  /** Season projected receptions, when known (TE premium correction). */
  projReceptions?: number;
  /** NFL bye week, 0 when unknown. */
  byeWeek?: number;
}

export interface PlayerValue {
  player: ValuationPlayer;
  leaguePoints: number;
  replacementPoints: number;
  vorp: number;
  baseTV: number;
  gamesRemaining: number;
  gamesMod: number;
  availMod: number;
  playoffMod: number;
  volMod: number;
  teFlexOpt: number;
  finalTV: number;
}

export interface SideTotals {
  raw: number;
  packageMult: number;
  waiverFill: number;
  adjusted: number;
  count: number;
}

export type Verdict = "Fair" | "Slight edge" | "Clear win" | "Lopsided";

export interface TradeResult {
  a: SideTotals;
  b: SideTotals;
  gap: number;
  verdict: Verdict;
  /** "a" | "b" | null when even. */
  favors: "a" | "b" | null;
}

export const OFFENSE = ["QB", "RB", "WR", "TE"] as const;
export const EXCLUDED_POSITIONS = ["K", "D/ST", "DST", "DEF"];

/** Replacement ranks for this league's starting requirements. */
const REPLACEMENT_RANK: Record<string, number> = { QB: 12, RB: 25, WR: 27, TE: 13 };

const AVAIL_MOD: Record<string, number> = {
  ACTIVE: 1.0,
  QUESTIONABLE: 0.94,
  DOUBTFUL: 0.7,
  OUT: 0.45,
  INJURY_RESERVE: 0.1,
  SUSPENSION: 0.35,
};

const LAST_FANTASY_WEEK = 17;
const VORP_EXPONENT = 1.2;
const TV_SCALE = 10000;
const WAIVER_FILL = 450;

export function isTradeable(position: string): boolean {
  return !EXCLUDED_POSITIONS.includes(position);
}

/**
 * League points. ESPN projections are 1.0 PPR, so TEs get +0.25 per projected
 * reception and nothing else. No further TE multiplier is applied anywhere.
 */
export function leaguePointsFor(p: ValuationPlayer): number {
  if (!isTradeable(p.position)) return 0;
  const base = p.seasonProjection;
  return p.position === "TE" ? base + 0.25 * (p.projReceptions ?? 0) : base;
}

export function availabilityMod(injury: string): number {
  const key = (injury || "ACTIVE").toUpperCase();
  return AVAIL_MOD[key] ?? 1.0;
}

export function gamesRemainingFor(p: ValuationPlayer, currentWeek: number): number {
  const week = Math.max(1, currentWeek);
  let left = Math.max(0, LAST_FANTASY_WEEK - week + 1);
  const bye = p.byeWeek ?? 0;
  if (bye >= week && bye <= LAST_FANTASY_WEEK) left = Math.max(0, left - 1);
  return left;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

/**
 * Values the entire offensive pool at once — replacement level, the TV scale
 * and the TE flex bonus all depend on the pool, not on a single player.
 */
export function buildValuation(
  pool: ValuationPlayer[],
  currentWeek: number,
): Map<string, PlayerValue> {
  const offense = pool.filter((p) => (OFFENSE as readonly string[]).includes(p.position));

  const byPos = new Map<string, ValuationPlayer[]>();
  for (const p of offense) {
    const list = byPos.get(p.position) ?? [];
    list.push(p);
    byPos.set(p.position, list);
  }

  const replacement = new Map<string, number>();
  const maxGames = new Map<string, number>();
  for (const [pos, list] of byPos) {
    const sorted = [...list].sort((a, b) => leaguePointsFor(b) - leaguePointsFor(a));
    const rank = REPLACEMENT_RANK[pos] ?? sorted.length;
    const pick = sorted[Math.min(rank, sorted.length) - 1];
    replacement.set(pos, pick ? leaguePointsFor(pick) : 0);
    maxGames.set(pos, Math.max(0, ...list.map((p) => gamesRemainingFor(p, currentWeek))));
  }

  // VORP + score first, so the scale and the TE flex bonus can use them.
  const rows = offense.map((p) => {
    const leaguePoints = leaguePointsFor(p);
    const replacementPoints = replacement.get(p.position) ?? 0;
    const vorp = Math.max(0, leaguePoints - replacementPoints);
    return { p, leaguePoints, replacementPoints, vorp, score: Math.pow(vorp, VORP_EXPONENT) };
  });

  const maxScore = Math.max(0, ...rows.map((r) => r.score));
  const topTeIds = new Set(
    rows
      .filter((r) => r.p.position === "TE")
      .sort((a, b) => b.vorp - a.vorp)
      .slice(0, 8)
      .map((r) => r.p.playerId),
  );

  const out = new Map<string, PlayerValue>();

  for (const p of pool) {
    if (!isTradeable(p.position)) {
      out.set(p.playerId, {
        player: p,
        leaguePoints: 0,
        replacementPoints: 0,
        vorp: 0,
        baseTV: 0,
        gamesRemaining: gamesRemainingFor(p, currentWeek),
        gamesMod: 1,
        availMod: 1,
        playoffMod: 1,
        volMod: 1,
        teFlexOpt: 1,
        finalTV: 0,
      });
    }
  }

  for (const r of rows) {
    const baseTV = maxScore > 0 ? (TV_SCALE * r.score) / maxScore : 0;
    const gamesRemaining = gamesRemainingFor(r.p, currentWeek);
    const posMaxGames = maxGames.get(r.p.position) ?? 0;
    const gamesMod = posMaxGames > 0 ? gamesRemaining / posMaxGames : 1;
    const availMod = availabilityMod(r.p.injury);
    const playoffMod = 1.0;
    const volMod = clamp(1 - 0.04 * 0, 0.93, 1.0);
    const teFlexOpt = r.p.position === "TE" && topTeIds.has(r.p.playerId) ? 1.03 : 1.0;

    out.set(r.p.playerId, {
      player: r.p,
      leaguePoints: r.leaguePoints,
      replacementPoints: r.replacementPoints,
      vorp: r.vorp,
      baseTV,
      gamesRemaining,
      gamesMod,
      availMod,
      playoffMod,
      volMod,
      teFlexOpt,
      finalTV: baseTV * gamesMod * availMod * playoffMod * volMod * teFlexOpt,
    });
  }

  return out;
}

export function packageMultiplier(count: number): number {
  if (count <= 1) return 1.1;
  if (count === 2) return 1.04;
  return 1.0;
}

export function sideTotals(values: PlayerValue[], otherCount: number): SideTotals {
  const raw = values.reduce((sum, v) => sum + v.finalTV, 0);
  const packageMult = values.length === 0 ? 1 : packageMultiplier(values.length);
  const waiverFill = WAIVER_FILL * Math.max(0, values.length - otherCount);
  return {
    raw,
    packageMult,
    waiverFill,
    adjusted: raw * packageMult + waiverFill,
    count: values.length,
  };
}

export function verdictFor(gap: number): Verdict {
  if (gap <= 0.05) return "Fair";
  if (gap <= 0.1) return "Slight edge";
  if (gap <= 0.18) return "Clear win";
  return "Lopsided";
}

export function evaluateTrade(sideA: PlayerValue[], sideB: PlayerValue[]): TradeResult {
  const a = sideTotals(sideA, sideB.length);
  const b = sideTotals(sideB, sideA.length);
  const max = Math.max(a.adjusted, b.adjusted);
  const gap = max > 0 ? Math.abs(a.adjusted - b.adjusted) / max : 0;
  return {
    a,
    b,
    gap,
    verdict: verdictFor(gap),
    favors: gap <= 0.05 || a.adjusted === b.adjusted ? null : a.adjusted > b.adjusted ? "a" : "b",
  };
}
