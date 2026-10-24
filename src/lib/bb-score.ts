import { isHoops, isBaseball } from "@/lib/sports-config";
/**
 * BB Score — our own cross-sport player game grade.
 *
 * INTERNAL: the weights and curve in this file are proprietary. Nothing here
 * is surfaced to end users; only the resulting number and a tier word are.
 * The owner-only Admin page reads the exported tables below so the system can
 * be explained without publishing it.
 *
 * Two layers:
 *   1. impact — an uncapped, sport-specific production value where one unit is
 *      roughly "one point of swing" in that sport's currency.
 *   2. curve  — impact is mapped onto 0-100 through a Hill curve anchored at
 *      two points per sport: a solid starter night (=50) and a benchmark
 *      all-timer performance (=98). Past the benchmark the curve is nearly
 *      flat, so 100 is effectively unreachable.
 */

export const BB_SPORTS = ["nfl", "ncaaf", "nba", "ncaam", "ncaaw", "mlb", "nhl", "soccer", "wnba", "ncaabsb"] as const;
export type BBSport = (typeof BB_SPORTS)[number];

export function hasBBScore(sport: string): sport is BBSport {
  return (BB_SPORTS as readonly string[]).includes(sport);
}

export type BBStats = Record<string, number>;

export interface BBContext {
  /** true = player's team won, false = lost, null = unknown/in progress. */
  won?: boolean | null;
  /** Final margin from this player's point of view (negative when losing). */
  margin?: number;
  /** 0-1: share of this player's scoring that came in close/late moments. */
  leverage?: number;
}

export interface BBResult {
  impact: number;
  score: number;
  components: Record<string, number>;
  tier: string;
}

/* ------------------------------------------------------------- weight sets */

type WeightSet = Record<string, number>;

/** Football (NFL and CFB share a currency; the curve differs). */
export const FOOTBALL_WEIGHTS: WeightSet = {
  pass_yd: 0.04,
  pass_td: 4,
  pass_int: -3.5,
  pass_cmp: 0.1,
  pass_sacked: -0.6,
  rush_yd: 0.1,
  rush_td: 5,
  rec: 0.8,
  rec_yd: 0.1,
  rec_td: 5,
  fum_lost: -4,
  tackles: 0.55,
  tfl: 1.2,
  sacks: 3.5,
  def_int: 6,
  pass_def: 1.5,
  forced_fum: 3,
  fum_rec: 2.5,
  def_td: 6,
  fgm: 3,
  fg_miss: -2,
  xpm: 0.8,
  kick_ret_td: 6,
};

export const BASKETBALL_WEIGHTS: WeightSet = {
  pts: 1,
  reb: 1.2,
  ast: 1.5,
  stl: 3,
  blk: 3,
  tov: -2,
  pf: -0.3,
  fg3m: 0.5,
  plus_minus: 0.15,
};

export const BASEBALL_WEIGHTS: WeightSet = {
  // Hitters
  h: 2,
  extra_bases: 0.9,
  hr: 4,
  rbi: 1.1,
  r: 1.1,
  bb: 1,
  sb: 1.5,
  so: -0.8,
  // Pitchers
  ip: 2.1,
  k: 1.2,
  er: -2.3,
  bb_allowed: -0.8,
  h_allowed: -0.45,
  win: 2,
};

export const HOCKEY_WEIGHTS: WeightSet = {
  g: 6,
  a: 3.4,
  sog: 0.6,
  plus_minus: 0.8,
  blk: 0.7,
  hits: 0.3,
  pim: -0.3,
  // Goalies
  saves: 0.25,
  goals_against: -1.7,
  shutout: 6,
};

export const SOCCER_WEIGHTS: WeightSet = {
  played: 1.5,
  goals: 6,
  assists: 4,
  shots_on_target: 0.8,
  shots: 0.3,
  fouls_won: 0.3,
  fouls: -0.3,
  yellow: -1,
  red: -4,
  own_goals: -4,
  // Goalkeepers
  saves: 0.9,
  goals_conceded: -1.5,
  clean_sheet: 4,
};

export function weightsFor(sport: BBSport): WeightSet {
  if (isHoops(sport)) return BASKETBALL_WEIGHTS;
  if (isBaseball(sport)) return BASEBALL_WEIGHTS;
  if (sport === "nhl") return HOCKEY_WEIGHTS;
  if (sport === "soccer") return SOCCER_WEIGHTS;
  return FOOTBALL_WEIGHTS;
}

/* -------------------------------------------------------------- the curves */

/**
 * Each sport maps impact onto the shared 0-100 scale through its own ladder of
 * [impact, score] anchors, interpolated in between. Above the final anchor the
 * curve creeps towards 100 but never reaches it, so the very top of the scale
 * is reserved for performances nobody has had yet.
 */
export interface SportCurve {
  anchors: Array<[number, number]>;
  /** Human example of the top anchor, for the owner-only explainer. */
  example: string;
}

const FOOTBALL_LADDER: Array<[number, number]> = [
  [0, 0],
  [3, 20],
  [6, 33],
  [10, 45],
  [14, 55],
  [18, 62],
  [25, 72],
  [33, 84],
  [42, 92],
  [55, 98],
];

const BASE_CURVES: Record<Exclude<BBSport, "wnba" | "ncaabsb">, SportCurve> = {
  nfl: {
    anchors: FOOTBALL_LADDER,
    example: "400 yards and 5 passing touchdowns, or 250 rushing yards and 3 scores",
  },
  ncaaf: {
    anchors: FOOTBALL_LADDER.map(([i, s]) => [Math.round(i * 1.12 * 10) / 10, s] as [number, number]),
    example: "450 yards and 6 touchdowns in a college shootout",
  },
  nba: {
    anchors: [
      [0, 0],
      [5, 18],
      [10, 30],
      [16, 40],
      [24, 50],
      [35, 62],
      [46, 72],
      [60, 82],
      [80, 91],
      [115, 98],
    ],
    example: "Luka's 73-point night",
  },
  ncaam: {
    // Shorter games and lower usage ceilings, so the ladder is compressed.
    anchors: [
      [0, 0],
      [4, 18],
      [8, 30],
      [13, 41],
      [19, 51],
      [28, 63],
      [38, 73],
      [50, 83],
      [66, 92],
      [92, 98],
    ],
    example: "A 50-point night in a college game",
  },
  ncaaw: {
    anchors: [
      [0, 0],
      [4, 18],
      [8, 30],
      [13, 41],
      [19, 51],
      [28, 63],
      [38, 73],
      [50, 83],
      [66, 92],
      [92, 98],
    ],
    example: "Caitlin Clark's 49-point night",
  },
  mlb: {
    anchors: [
      [0, 0],
      [2, 20],
      [5, 35],
      [9, 48],
      [14, 62],
      [20, 78],
      [28, 90],
      [38, 97],
    ],
    example: "A 3-homer game, or 15 strikeouts across 8 shutout innings",
  },
  nhl: {
    anchors: [
      [0, 0],
      [1, 18],
      [3, 32],
      [6, 50],
      [9, 62],
      [13, 72],
      [19, 85],
      [25, 93],
      [33, 98],
    ],
    example: "A hat trick with two assists, or a 45-save shutout",
  },
  soccer: {
    anchors: [
      [0, 0],
      [1.5, 15],
      [3, 28],
      [5, 42],
      [7, 52],
      [10, 64],
      [14, 76],
      [19, 87],
      [25, 94],
      [32, 98],
    ],
    example: "A hat trick with an assist",
  },
};

export const BB_CURVES: Record<BBSport, SportCurve> = {
  ...BASE_CURVES,
  // 40-minute games like women's college hoops, so share that ladder.
  wnba: { anchors: BASE_CURVES.ncaaw.anchors, example: "A 40-point WNBA night" },
  ncaabsb: { anchors: BASE_CURVES.mlb.anchors, example: "A multi-homer college night" },
};

/** Piecewise ladder with an asymptotic tail past the final anchor. */
export function curveToScore(sport: BBSport, impact: number): number {
  if (!(impact > 0)) return 0;
  const anchors = BB_CURVES[sport].anchors;
  for (let i = 1; i < anchors.length; i += 1) {
    const [x0, y0] = anchors[i - 1]!;
    const [x1, y1] = anchors[i]!;
    if (impact <= x1) {
      const t = (impact - x0) / (x1 - x0);
      return round1(y0 + t * (y1 - y0));
    }
  }
  const [xTop, yTop] = anchors[anchors.length - 1]!;
  const over = impact - xTop;
  return round1(yTop + (100 - yTop) * (1 - Math.exp(-over / (xTop * 0.7))));
}

function round1(n: number) {
  return Math.round(Math.min(n, 99.9) * 10) / 10;
}

/** The only wording users ever see alongside the number. */
export function bbTier(score: number): string {
  if (score >= 92) return "All-timer";
  if (score >= 82) return "Huge night";
  if (score >= 70) return "Best on the floor";
  if (score >= 55) return "Strong";
  if (score >= 40) return "Solid";
  if (score >= 25) return "Quiet";
  return "Rough";
}

export function bbTone(score: number): string {
  if (score >= 82) return "border-primary/60 bg-primary/15 text-primary";
  if (score >= 70) return "border-success/50 bg-success/15 text-success";
  if (score >= 45) return "border-border bg-surface-2 text-foreground";
  return "border-border bg-surface-2 text-muted-foreground";
}

/* -------------------------------------------------------------- the engine */

function num(stats: BBStats, key: string): number {
  const v = stats[key];
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

/** Efficiency adjustments: production without efficiency is worth less. */
function efficiency(sport: BBSport, stats: BBStats): number {
  if (isHoops(sport)) {
    const fga = num(stats, "fga");
    const fta = num(stats, "fta");
    const shots = fga + 0.44 * fta;
    if (shots < 4) return 0;
    const ts = num(stats, "pts") / (2 * shots);
    return (ts - 0.55) * shots * 1.6;
  }
  if (sport === "nfl" || sport === "ncaaf") {
    const att = num(stats, "pass_att");
    const carries = num(stats, "rush_att");
    let bonus = 0;
    if (att >= 10) bonus += (num(stats, "pass_yd") / att - 7) * att * 0.09;
    if (carries >= 6) bonus += (num(stats, "rush_yd") / carries - 4.2) * carries * 0.14;
    return bonus;
  }
  if (isBaseball(sport)) {
    const ip = num(stats, "ip");
    if (ip >= 3) {
      const era = (num(stats, "er") * 9) / ip;
      return (4.1 - era) * 0.55;
    }
    const ab = num(stats, "ab");
    if (ab >= 3) return (num(stats, "h") / ab - 0.26) * ab * 1.1;
    return 0;
  }
  if (sport === "nhl") {
    const shots = num(stats, "shots_against");
    if (shots >= 10) {
      const svp = num(stats, "saves") / shots;
      return (svp - 0.905) * shots * 0.5;
    }
  }
  return 0;
}

/** Winning nudges a line up; padding stats in a blowout loss nudges it down. */
function resultModifier(sport: BBSport, ctx: BBContext): number {
  if (ctx.won == null) return 1;
  if (ctx.won) return 1.05;
  const margin = Math.abs(ctx.margin ?? 0);
  const blowout = isHoops(sport) ? 20 : sport === "nfl" || sport === "ncaaf" ? 17 : sport === "soccer" ? 3 : 5;
  return margin >= blowout ? 0.9 : 0.96;
}

export function computeBBScore(sport: BBSport, stats: BBStats, ctx: BBContext = {}): BBResult {
  const weights = weightsFor(sport);
  const components: Record<string, number> = {};
  let base = 0;
  for (const [key, weight] of Object.entries(weights)) {
    const raw = num(stats, key);
    if (!raw) continue;
    const value = Math.round(raw * weight * 100) / 100;
    components[key] = value;
    base += value;
  }

  const eff = Math.round(efficiency(sport, stats) * 100) / 100;
  if (eff) components["efficiency"] = eff;
  base += eff;

  const leverage = Math.max(0, Math.min(1, ctx.leverage ?? 0));
  if (leverage && base > 0) {
    const bonus = Math.round(base * leverage * 0.08 * 100) / 100;
    components["clutch"] = bonus;
    base += bonus;
  }

  const mod = resultModifier(sport, ctx);
  const impact = Math.round(base * mod * 100) / 100;
  const score = curveToScore(sport, impact);
  return { impact, score, components, tier: bbTier(score) };
}
