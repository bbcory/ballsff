/**
 * Live win chance for a head-to-head fantasy matchup.
 *
 * We treat each side's remaining output as a normal distribution: the centre is
 * what we currently project them to finish on, and the spread grows with how
 * many starters still have football left to play. A starter who has not kicked
 * off is far less predictable than one who is mid-game, and a finished starter
 * adds no uncertainty at all.
 */

export interface WinSide {
  actual: number;
  projected: number;
  liveProjected: number;
  yetToPlay: number;
  inPlay: number;
  /**
   * Average share of game time still left for the starters whose games are in
   * progress (1 = just kicked off, 0 = final whistle). When known, an in-play
   * starter's uncertainty shrinks with the clock instead of holding a fixed
   * floor, so a lead late in the 4th quarter reads as nearly locked.
   */
  inPlayShare?: number | undefined;
  /**
   * Sport-specific swing sizes, set by the engine that built the side (the
   * basketball adapter uses hoops-model.HOOPS_WIN). Absent = football defaults.
   */
  swing?: { sdShare: number; sdFloor: number; systematic: number } | undefined;
  /**
   * Category leagues: this side's chance to win from category odds (0–100),
   * set by the daily engine. When both sides carry it, it replaces the points model.
   */
  categoryWinPct?: number | undefined;
}

/** Share of an NFL game still to play, from the quarter and its clock ("7:32"). */
export function footballShareLeft(period: number, clock: string): number {
  if (!(period > 0)) return 1;
  const m = /^(\d+):(\d{2})/.exec((clock ?? "").trim());
  const inQuarter = m ? Number(m[1]) * 60 + Number(m[2]) : 0;
  // Overtime: roughly one more possession each, worth ~1/11 of a game.
  if (period >= 5) return Math.min(0.09, (inQuarter / 600) * 0.09 + 0.02);
  const left = (4 - period) * 900 + Math.min(900, inQuarter);
  return Math.max(0, Math.min(1, left / 3600));
}

/** Typical swing, in points, for one starter depending on where their game is. */
const SD_NOT_STARTED = 7.5;
const SD_IN_PLAY = 4.75;

/**
 * Swing scales with how big each remaining game is: a basketball player-game
 * worth ~40 fantasy points swings far more than a football start worth ~12.
 * A shared, week-wide term (rest days, injuries, minutes changes) doesn't
 * average out across many games, so it grows with the points still to come.
 */
const SD_SHARE_PER_GAME = 0.35;
const SD_SHARE_SYSTEMATIC = 0.08;

function sideVariance(side: WinSide) {
  const units = side.yetToPlay + side.inPlay;
  if (units === 0) return 0;
  const left = Math.max(0, side.liveProjected - side.actual);
  const perGame = left / units;
  const share = side.swing?.sdShare ?? SD_SHARE_PER_GAME;
  const floor = side.swing?.sdFloor ?? SD_NOT_STARTED;
  const systematic = side.swing?.systematic ?? SD_SHARE_SYSTEMATIC;
  const sdPre = Math.max(floor, perGame * share);
  // Variance of what's still to come grows with time left: a starter with half
  // a game left carries about half a full game's variance (the old fixed floor
  // of 4.75 matched mid-game), and one with a minute left carries almost none.
  const varIn =
    side.inPlayShare != null && Number.isFinite(side.inPlayShare)
      ? sdPre ** 2 * Math.max(0, Math.min(1, side.inPlayShare))
      : Math.max(side.swing ? floor * 0.6 : SD_IN_PLAY, perGame * share * 0.6) ** 2;
  return side.yetToPlay * sdPre ** 2 + side.inPlay * varIn + (left * systematic) ** 2;
}

/** Standard normal cumulative distribution (Abramowitz & Stegun 7.1.26). */
export function normalCdf(z: number) {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

export interface WinChance {
  /** 0-100 chance the first side wins. */
  mine: number;
  /** 0-100 chance the other side wins. */
  theirs: number;
  /** Points the first side is projected to finish ahead (negative = behind). */
  margin: number;
  /** How much football is left across both rosters, 0-1. */
  volatility: number;
  /** Plain-language read of the matchup. */
  note: string;
  /** True once neither side has a starter left. */
  decided: boolean;
}

export function winChance(mine: WinSide, them: WinSide): WinChance {
  const remaining = mine.yetToPlay + mine.inPlay + them.yetToPlay + them.inPlay;
  const margin = Math.round((mine.liveProjected - them.liveProjected) * 10) / 10;

  if (remaining === 0) {
    const lead = mine.actual - them.actual;
    // Category leagues are decided by categories won, not points.
    const cat = mine.categoryWinPct != null && them.categoryWinPct != null ? mine.categoryWinPct - 50 : null;
    const pct = (cat ?? lead) > 0 ? 100 : (cat ?? lead) < 0 ? 0 : 50;
    return {
      mine: pct,
      theirs: 100 - pct,
      margin: Math.round(lead * 10) / 10,
      volatility: 0,
      decided: true,
      note: pct === 100 ? "Final — you took it." : pct === 0 ? "Final — you came up short." : "Final — dead tie.",
    };
  }

  const sd = Math.sqrt(sideVariance(mine) + sideVariance(them)) || 1;
  const raw = mine.categoryWinPct != null && them.categoryWinPct != null ? mine.categoryWinPct : normalCdf(margin / sd) * 100;
  const pct = Math.min(99, Math.max(1, Math.round(raw)));
  const volatility = Math.min(1, remaining / 12);

  const live = mine.actual - them.actual;
  const note =
    pct >= 90
      ? "You're in control."
      : pct >= 65
        ? "You're in front, but it's not locked."
        : pct >= 46
          ? "Coin flip."
          : pct >= 25
            ? live >= 0
              ? "Ahead now, but they have more left to play."
              : "You need a push from your remaining starters."
            : "This one needs something big.";

  return { mine: pct, theirs: 100 - pct, margin, volatility, decided: false, note };
}
