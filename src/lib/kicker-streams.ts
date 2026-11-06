/**
 * Kicker streams (pure, tested in tests/kicker-streams.test.ts).
 *
 * Expected kicker points for any week, built from the game a kicker is in, not
 * from his own scoring history:
 *   - scoring chances: the team's implied total from the betting line, or — for
 *     weeks without a line — an estimate from how often the offense reaches
 *     field-goal range and how those drives end (TD, field goal, nothing),
 *     against how often the opponent's defense allows the same;
 *   - venue: dome vs outdoors, Denver's altitude;
 *   - weather: forecast cold and wind this week, the stadium's usual weather for
 *     later weeks;
 *   - the kicker himself, lightly (season scoring shrunk hard to average).
 *
 * Every weight below was fitted on nflverse play-by-play, 2021 through week 9
 * of 2026 (2,386 team-games), using only games before each predicted week —
 * never hand-picked. What the replay showed, and why the weights look the way
 * they do:
 *   - Extra points follow the team total closely. Field goals are mostly noise.
 *   - Once a betting line exists, "reaches range but stalls" adds nothing on
 *     top of it (the line already prices it in). Without a line, the drive
 *     profile is the best stand-in for the line (r = 0.75 with it).
 *   - Domes add ~0.7 pts a game; every °F below 45 outdoors costs ~0.06; wind
 *     above 10 mph costs ~0.06 per mph.
 *   - A kicker's own season scoring barely predicts his next game.
 * On replay this ranks weekly top-12 kickers better than season scoring does
 * (47.5% vs 44.9% overlap with the real top 12), but kickers stay the most
 * random position in fantasy — treat close calls as coin flips.
 */
import { stadiumFor } from "./nfl-stadiums";

/** A snap at the opponent's 35 or closer = in field-goal range (about a 52-yard try). */
export const KICK_RANGE_YARDLINE = 35;

/** Season-to-date drive and kick totals for one team (offense) or what it allowed (defense). */
export interface KickAgg {
  games: number;
  drives: number;
  /** Drives with a snap in field-goal range. */
  rng: number;
  /** Range drives that ended in a touchdown. */
  rngTd: number;
  /** Range drives that ended in a field-goal try (made or missed) — the stalls. */
  rngFga: number;
  /** Touchdown drives that never had a snap in range (long scores). */
  outTd: number;
  /** Field-goal tries from outside range (long kicks). */
  outFga: number;
  fga: number;
  fgm: number;
  xpa: number;
  xpm: number;
}

export interface KickingContext {
  off: Record<string, KickAgg>;
  def: Record<string, KickAgg>;
}

export function emptyKickAgg(): KickAgg {
  return { games: 0, drives: 0, rng: 0, rngTd: 0, rngFga: 0, outTd: 0, outFga: 0, fga: 0, fgm: 0, xpa: 0, xpm: 0 };
}

/** Fitted weights; see the file comment. Points are in 3/4/5, −1 miss, +1/−1 extra-point scoring. */
export const KICK_MODEL = {
  base: 5.03,
  perImplied: 0.147,
  outdoor: -0.676,
  coldBelowF: 45,
  perColdDeg: -0.061,
  windAboveMph: 10,
  perWindMph: -0.064,
  /** Fitted +0.56 but on few games (t = 1.0); half of it is used. */
  altitude: 0.3,
  perKickerPoint: 0.166,
  kickerShrinkGames: 4,
  /** Extra-point share of the total, so league scoring can be applied. */
  xpBase: -0.938,
  xpPerImplied: 0.134,
  /** Implied team total from the drive profile when no line is posted. */
  estBase: 6.768,
  estPerPoint: 0.711,
  /** Points one field-goal try is worth to a team total in that estimate (3 × ~85% made). */
  estFgPoints: 2.55,
  /** Team-level estimates lean on league average for the first few games. */
  shrinkGames: 3,
} as const;

/** League field-goal mix and make rates (same seasons). */
export const LEAGUE_KICKS = {
  share: { short: 0.494, mid: 0.282, long: 0.225 },
  make: { short: 0.956, mid: 0.798, long: 0.684 },
  xpMake: 0.949,
} as const;

/** Used when no drive data exists yet (league average). */
export const LEAGUE_AVG_IMPLIED = 22.2;

/**
 * Typical kickoff weather at outdoor stadiums, [tempF, windMph] by week bucket
 * (weeks 1–4, 5–8, 9–12, 13–15, 16–18), averaged from nflverse game weather
 * 2021–2025. Used for weeks without a forecast. Missing = no outdoor games logged.
 */
export const STADIUM_CLIMATE: Record<string, ReadonlyArray<readonly [number, number] | null>> = {
  BAL: [[75, 6], [66, 9], [54, 4], [48, 8], [39, 8]],
  BUF: [[67, 11], [60, 8], [46, 10], [34, 12], [32, 10]],
  CAR: [[80, 6], [72, 11], [65, 8], [47, 7], [51, 9]],
  CHI: [[74, 6], [56, 9], [48, 8], [28, 10], [33, 7]],
  CIN: [[73, 6], [68, 9], [55, 7], [42, 8], [44, 7]],
  CLE: [[71, 11], [59, 14], [48, 12], [39, 13], [36, 12]],
  DEN: [[78, 6], [64, 7], [56, 6], [55, 7], [44, 7]],
  GB: [[69, 8], [55, 9], [40, 10], [28, 10], [28, 9]],
  JAX: [[82, 7], [72, 9], [70, 7], [64, 7], [63, 8]],
  KC: [[84, 8], [65, 10], [50, 9], [44, 9], [37, 10]],
  MIA: [[88, 8], [85, 9], [79, 9], [76, 9], [71, 9]],
  NE: [[71, 8], [57, 10], [52, 9], [38, 11], [37, 11]],
  NYG: [[72, 7], [59, 9], [48, 10], [39, 10], [43, 9]],
  NYJ: [[72, 7], [64, 9], [57, 9], [45, 10], [40, 10]],
  PHI: [[74, 6], [70, 8], [52, 8], [45, 9], [45, 9]],
  PIT: [[71, 6], [58, 7], [44, 8], [40, 8], [29, 8]],
  SEA: [[64, 5], [56, 6], [48, 7], [45, 6], [43, 7]],
  SF: [[74, 8], [75, 7], [62, 6], [53, 6], [54, 7]],
  TB: [[87, 7], [81, 8], [82, 8], [73, 8], [72, 9]],
  TEN: [[81, 6], [71, 7], [56, 8], [49, 8], [48, 8]],
  WAS: [[73, 6], [67, 7], [54, 7], [44, 8], [49, 8]],
};

export function weekBucket(week: number) {
  return week <= 4 ? 0 : week <= 8 ? 1 : week <= 12 ? 2 : week <= 15 ? 3 : 4;
}

export interface KickRules {
  fg_0_39: number;
  fg_40_49: number;
  fg_50_plus: number;
  fg_miss: number;
  xp: number;
  xp_miss?: number;
}

export const STANDARD_KICK_RULES: KickRules = { fg_0_39: 3, fg_40_49: 4, fg_50_plus: 5, fg_miss: -1, xp: 1, xp_miss: -1 };

/** Average points one field-goal try is worth under these rules, at league mix and accuracy. */
export function fgTryValue(r: KickRules) {
  const { share, make } = LEAGUE_KICKS;
  return share.short * (make.short * r.fg_0_39 + (1 - make.short) * r.fg_miss)
    + share.mid * (make.mid * r.fg_40_49 + (1 - make.mid) * r.fg_miss)
    + share.long * (make.long * r.fg_50_plus + (1 - make.long) * r.fg_miss);
}

export function xpTryValue(r: KickRules) {
  return LEAGUE_KICKS.xpMake * r.xp + (1 - LEAGUE_KICKS.xpMake) * (r.xp_miss ?? 0);
}

/* ------------------------------ Team drive profile ------------------------------ */

type Totals = Omit<KickAgg, "games">;
const FIELDS: (keyof Totals)[] = ["drives", "rng", "rngTd", "rngFga", "outTd", "outFga", "fga", "fgm", "xpa", "xpm"];

/** League per-game averages across every team in the context. */
export function leagueKickAverages(ctx: KickingContext | null | undefined): Record<keyof Totals, number> | null {
  const rows = Object.values(ctx?.off ?? {}).filter((a) => a.games > 0);
  const games = rows.reduce((s, a) => s + a.games, 0);
  if (!games) return null;
  return Object.fromEntries(FIELDS.map((f) => [f, rows.reduce((s, a) => s + a[f], 0) / games])) as Record<keyof Totals, number>;
}

/** Per-game rates for one side, leaning on league average for the first few games. */
function shrunk(a: KickAgg | undefined, lg: Record<keyof Totals, number>) {
  const g = a?.games ?? 0, k = KICK_MODEL.shrinkGames;
  return Object.fromEntries(FIELDS.map((f) => [f, ((a?.[f] ?? 0) + k * lg[f]) / (g + k)])) as Record<keyof Totals, number>;
}

export interface DriveProfile {
  games: number;
  /** Drives per game that reach field-goal range. */
  rangePerGame: number;
  /** Share of range drives ending in a touchdown / a field-goal try / nothing. */
  tdRate: number;
  fgRate: number;
  emptyRate: number;
  fgaPerGame: number;
  /** Field goals made / tried this season (raw, not shrunk). */
  fgm: number;
  fga: number;
}

/** What an offense does once it reaches range (side "off"), or what a defense allows ("def"). */
export function driveProfile(ctx: KickingContext | null | undefined, team: string, side: "off" | "def" = "off"): DriveProfile | null {
  const lg = leagueKickAverages(ctx);
  if (!lg || !ctx) return null;
  const raw = ctx[side][team];
  const s = shrunk(raw, lg);
  const rng = s.rng || 1e-9;
  return {
    games: raw?.games ?? 0,
    rangePerGame: round1(s.rng),
    tdRate: round3(s.rngTd / rng),
    fgRate: round3(s.rngFga / rng),
    emptyRate: round3(Math.max(0, 1 - (s.rngTd + s.rngFga) / rng)),
    fgaPerGame: round1(s.fga),
    fgm: raw?.fgm ?? 0,
    fga: raw?.fga ?? 0,
  };
}

/**
 * Expected touchdowns and field-goal tries for `off` against `def`: range trips
 * and how they end, offense and defense each measured against league average.
 */
export function matchupChances(ctx: KickingContext | null | undefined, off: string, def: string) {
  const lg = leagueKickAverages(ctx);
  if (!lg || !ctx) return null;
  const o = shrunk(ctx.off[off], lg), d = shrunk(ctx.def[def], lg);
  const rate = (num: keyof Totals) => {
    const lr = lg[num] / (lg.rng || 1e-9);
    return Math.max(0, o[num] / (o.rng || 1e-9) + d[num] / (d.rng || 1e-9) - lr);
  };
  const rng = Math.max(0, o.rng + d.rng - lg.rng);
  const tds = rng * rate("rngTd") + Math.max(0, o.outTd + d.outTd - lg.outTd);
  const fgas = rng * rate("rngFga") + Math.max(0, o.outFga + d.outFga - lg.outFga);
  const estImplied = KICK_MODEL.estBase + KICK_MODEL.estPerPoint * (7 * tds + KICK_MODEL.estFgPoints * fgas);
  return { rangeTrips: round1(rng), tds: round2(tds), fgas: round2(fgas), estImplied: round1(estImplied) };
}

/* ---------------------------------- Venue ---------------------------------- */

export interface KickVenue {
  indoor: boolean;
  tempF: number | null;
  windMph: number | null;
  altitude: boolean;
  /** forecast = this week's stadium forecast; typical = usual weather that time of year. */
  source: "dome" | "forecast" | "typical" | "unknown";
}

export function kickVenue(home: string, week: number, forecast?: { windMph: number | null; tempF: number | null; dome: boolean } | null): KickVenue {
  const altitude = home === "DEN";
  const st = stadiumFor(home);
  if (st?.dome || forecast?.dome) return { indoor: true, tempF: null, windMph: null, altitude, source: "dome" };
  if (forecast && (forecast.tempF !== null || forecast.windMph !== null)) return { indoor: false, tempF: forecast.tempF, windMph: forecast.windMph, altitude, source: "forecast" };
  const typical = STADIUM_CLIMATE[home]?.[weekBucket(week)] ?? null;
  if (typical) return { indoor: false, tempF: typical[0], windMph: typical[1], altitude, source: "typical" };
  return { indoor: false, tempF: null, windMph: null, altitude, source: "unknown" };
}

/* ---------------------------------- Points ---------------------------------- */

export interface KickPointParts {
  /** Scoring chances from the team total. */
  scoring: number;
  venue: number;
  weather: number;
  kicker: number;
}

export interface KickWeekInput {
  implied: number;
  venue: KickVenue;
  /** Kicker's season points per game above kicker average (already shrunk). */
  kickerEdge: number;
  rules?: KickRules | undefined;
}

/** Expected kicker points for one game, in the league's scoring, with what moved it. */
export function kickPoints(input: KickWeekInput): { points: number; parts: KickPointParts } {
  const M = KICK_MODEL;
  const { venue } = input;
  const scoring = M.perImplied * (input.implied - LEAGUE_AVG_IMPLIED);
  const venuePts = (venue.indoor ? 0 : M.outdoor) + (venue.altitude ? M.altitude : 0);
  const cold = !venue.indoor && venue.tempF !== null ? Math.max(0, M.coldBelowF - venue.tempF) * M.perColdDeg : 0;
  const wind = !venue.indoor && venue.windMph !== null ? Math.max(0, venue.windMph - M.windAboveMph) * M.perWindMph : 0;
  const kicker = M.perKickerPoint * input.kickerEdge;
  const standard = M.base + M.perImplied * LEAGUE_AVG_IMPLIED + scoring + venuePts + cold + wind + kicker;
  const rules = input.rules ?? STANDARD_KICK_RULES;
  const xpPart = M.xpBase + M.xpPerImplied * input.implied;
  const fgPart = standard - xpPart;
  const xpScale = xpTryValue(rules) / xpTryValue(STANDARD_KICK_RULES);
  const fgScale = fgTryValue(rules) / fgTryValue(STANDARD_KICK_RULES);
  const points = Math.max(0, xpPart * xpScale + fgPart * fgScale);
  // Parts in league scoring too: the scoring chance splits across XP and FG like the total.
  const scale = standard > 0 ? points / standard : 1;
  return { points: round1(points), parts: { scoring: round1(scoring * scale), venue: round1(venuePts * scale), weather: round1((cold + wind) * scale), kicker: round1(kicker * scale) } };
}

/** Season points per game above the kicker average, shrunk hard toward zero. */
export function kickerEdge(ppg: number, games: number, leagueAvg: number) {
  if (!games || !Number.isFinite(ppg)) return 0;
  const k = KICK_MODEL.kickerShrinkGames;
  return (ppg * games + k * leagueAvg) / (games + k) - leagueAvg;
}

/* ---------------------------------- Board ---------------------------------- */

export interface KickPlayer {
  id: string;
  team: string;
  pos: string;
  ppg: number;
  games: number;
  /** Official projection this week (0 on bye / out). */
  week: number;
  injury: string;
}

export interface KickIntel {
  games: { week: number; home: string; away: string }[];
  odds: { home: string; away: string; impliedHome: number | null; impliedAway: number | null }[];
  weather: { home: string; windMph: number | null; tempF: number | null; dome: boolean }[];
  kicking?: KickingContext;
}

export interface KickCell {
  week: number;
  opp: string | null;
  home: boolean;
  points: number | null;
  implied: number | null;
  impliedSource: "line" | "estimate" | "average" | null;
  venue: KickVenue | null;
  parts: KickPointParts | null;
  /** Expected range trips / TDs / FG tries for this matchup, when drive data exists. */
  chances: { rangeTrips: number; tds: number; fgas: number } | null;
  notes: string[];
}

export interface KickRow<P extends KickPlayer = KickPlayer> {
  team: string;
  player: P;
  cells: KickCell[];
  /** Sum of the counted weeks. */
  window: number;
  profile: DriveProfile | null;
  edge: number;
}

const OUT = /^(out|ir|injured reserve|pup|nfi|suspended|doubtful)$/i;

/** One kicker per team: the one with this week's projection, else the most games. */
export function teamKickers<P extends KickPlayer>(players: readonly P[]): P[] {
  const by = new Map<string, P>();
  for (const p of players) {
    if (p.pos !== "K" || !p.team) continue;
    const cur = by.get(p.team);
    if (!cur || p.week > cur.week || (p.week === cur.week && p.games > cur.games)) by.set(p.team, p);
  }
  return [...by.values()];
}

export function kickerStreams<P extends KickPlayer>(players: readonly P[], intel: KickIntel | null, fromWeek: number, weeks: number, opts: { windowWeeks?: number[] | undefined; rules?: KickRules | undefined } = {}): KickRow<P>[] {
  const kickers = teamKickers(players);
  const rated = kickers.filter((p) => p.games >= 3);
  const lgPpg = rated.length ? rated.reduce((s, p) => s + p.ppg, 0) / rated.length : 0;
  const sched = new Map<string, { opp: string; home: boolean; venue: string }>();
  for (const g of intel?.games ?? []) {
    sched.set(`${g.home}|${g.week}`, { opp: g.away, home: true, venue: g.home });
    sched.set(`${g.away}|${g.week}`, { opp: g.home, home: false, venue: g.home });
  }
  const implied = new Map<string, number>();
  for (const o of intel?.odds ?? []) {
    if (o.impliedHome !== null) implied.set(o.home, o.impliedHome);
    if (o.impliedAway !== null) implied.set(o.away, o.impliedAway);
  }
  const wx = new Map((intel?.weather ?? []).map((w) => [w.home, w]));
  const span = Array.from({ length: Math.max(1, weeks) }, (_, i) => fromWeek + i);
  const counted = new Set(opts.windowWeeks ?? span.slice(0, 1));

  return kickers.map((p) => {
    const edge = kickerEdge(p.ppg, p.games, lgPpg);
    const cells = span.map((week): KickCell => {
      const s = sched.get(`${p.team}|${week}`);
      if (!s) return { week, opp: null, home: false, points: null, implied: null, impliedSource: null, venue: null, parts: null, chances: null, notes: ["Bye"] };
      const thisWeek = week === fromWeek;
      const chances = matchupChances(intel?.kicking, p.team, s.opp);
      const line = thisWeek ? implied.get(p.team) : undefined;
      const imp = line ?? chances?.estImplied ?? LEAGUE_AVG_IMPLIED;
      const source = line !== undefined ? "line" : chances ? "estimate" : "average";
      const venue = kickVenue(s.venue, week, thisWeek ? wx.get(s.venue) ?? null : null);
      if (thisWeek && OUT.test(p.injury.trim())) {
        return { week, opp: s.opp, home: s.home, points: null, implied: round1(imp), impliedSource: source, venue, parts: null, chances, notes: [p.injury] };
      }
      const { points, parts } = kickPoints({ implied: imp, venue, kickerEdge: edge, rules: opts.rules });
      return { week, opp: s.opp, home: s.home, points, implied: round1(imp), impliedSource: source, venue, parts, chances, notes: kickNotes(imp, venue) };
    });
    const window = round1(cells.filter((c) => counted.has(c.week)).reduce((sum, c) => sum + (c.points ?? 0), 0));
    return { team: p.team, player: p, cells, window, profile: driveProfile(intel?.kicking, p.team), edge: round2(edge) };
  });
}

/** Short tags for one week: venue, weather and scoring outlook. */
export function kickNotes(implied: number, v: KickVenue): string[] {
  const out: string[] = [];
  if (v.indoor) out.push("Dome");
  if (v.altitude) out.push("Altitude");
  if (!v.indoor && v.tempF !== null && v.tempF < KICK_MODEL.coldBelowF) out.push(`${Math.round(v.tempF)}°F${v.source === "typical" ? " usual" : ""}`);
  if (!v.indoor && v.windMph !== null && v.windMph > 14) out.push(`${Math.round(v.windMph)} mph wind${v.source === "typical" ? " usual" : ""}`);
  if (implied >= 26) out.push("High total");
  else if (implied <= 18.5) out.push("Low total");
  return out;
}

function round1(n: number) { return Math.round(n * 10) / 10; }
function round2(n: number) { return Math.round(n * 100) / 100; }
function round3(n: number) { return Math.round(n * 1000) / 1000; }
