import { DEFAULT_KNOCKOUT, normalizeKnockout, type KnockoutRules } from "./knockout";
/**
 * Every knob a league owner can set. Stored in league_settings as JSON, shared
 * by the create wizard, the commissioner settings screen and the scoring engine.
 */
import {
  DEFAULT_DYNASTY,
  normalizeDynasty,
  normalizeFormat,
  type DynastyRules,
  type LeagueFormat,
} from "./dynasty";
import { FANTASY_SPORTS, type FantasySport, type ScoringFormat } from "./fantasy-sports";
import { DEFAULT_RIVALRY_WEEK, normalizeRivalryWeek, type RivalryWeekSettings } from "./rivalry-week";
import { collegeSlots, COLLEGE_DEFAULT_SLOTS, COLLEGE_POINTS, DEFAULT_COLLEGE_RULES, normalizeCollegeRules, type CollegeRules } from "./college-fantasy";

export interface SlotDef {
  slot: string;
  count: number;
}

export const SLOT_LABELS: Record<string, string> = {
  QB: "Quarterback",
  RB: "Running back",
  WR: "Wide receiver",
  TE: "Tight end",
  FLEX: "Flex (RB/WR/TE)",
  SUPERFLEX: "Superflex (QB/RB/WR/TE)",
  WRRB: "W/R (RB/WR)",
  DEF: "Defense / Special teams",
  K: "Kicker",
  BN: "Bench",
  IR: "Injured reserve",
  TEAM_OFFENSE: "Team Offense",
};

export const SLOT_ORDER = ["QB", "RB", "WR", "TE", "FLEX", "SUPERFLEX", "WRRB", "DEF", "K", "BN", "IR"];

export const DEFAULT_SLOTS: SlotDef[] = [
  { slot: "QB", count: 1 },
  { slot: "RB", count: 2 },
  { slot: "WR", count: 2 },
  { slot: "TE", count: 1 },
  { slot: "FLEX", count: 1 },
  { slot: "DEF", count: 1 },
  { slot: "K", count: 1 },
  { slot: "BN", count: 6 },
  { slot: "IR", count: 1 },
];

export interface ScoringRules {
  preset: "standard" | "half_ppr" | "ppr" | "custom";
  pass_yd: number;
  pass_td: number;
  pass_int: number;
  pass_2pt: number;
  rush_yd: number;
  rush_td: number;
  rec: number;
  rec_te_bonus: number;
  rec_yd: number;
  rec_td: number;
  fum_lost: number;
  rush_rec_2pt: number;
  fg_0_39: number;
  fg_40_49: number;
  fg_50_plus: number;
  fg_miss: number;
  xp: number;
  def_sack: number;
  def_int: number;
  def_fum_rec: number;
  def_td: number;
  def_safety: number;
  def_block_kick: number;
  def_pa_0: number;
  def_pa_1_6: number;
  def_pa_7_13: number;
  def_pa_14_17: number;
  def_pa_18_27: number;
  /** Optional split (ESPN scores 18-21 and 22-27 apart): when set, 22-27 uses this and def_pa_18_27 covers 18-21. */
  def_pa_22_27?: number;
  def_pa_28_34: number;
  def_pa_35_45: number;
  def_pa_46_plus: number;
  // Optional, zero by default: existing leagues retain their chosen scoring.
  def_ya_0_99?: number;
  def_ya_100_199?: number;
  def_ya_200_299?: number;
  def_ya_300_349?: number;
  def_ya_350_399?: number;
  def_ya_400_449?: number;
  def_ya_450_499?: number;
  def_ya_500_549?: number;
  def_ya_550_plus?: number;
  // More optional categories (zero by default, so existing leagues score exactly as before).
  /** Points per first down. */
  pass_fd?: number;
  rush_fd?: number;
  rec_fd?: number;
  /** One-time bonus when a player reaches the yardage in a game. */
  bonus_pass_300?: number;
  bonus_pass_400?: number;
  bonus_rush_100?: number;
  bonus_rush_200?: number;
  bonus_rec_100?: number;
  bonus_rec_200?: number;
  /** Individual kick and punt return yards (per yard). */
  ret_yd?: number;
  /** Individual return or other special-teams touchdown. */
  st_td?: number;
  /** A field goal of 60 yards or more. 0 or missing = it pays what a 50+ pays. */
  fg_60_plus?: number;
  /** Missed extra point (usually negative). */
  xp_miss?: number;
  /** Every fumble, lost or not (usually negative; on top of fumbles lost). */
  fum?: number;
  /**
   * Long-touchdown bonuses, per TD. They stack like ESPN's and Sleeper's: a
   * 55-yard TD earns the 40+ bonus and the 50+ bonus.
   */
  pass_td_40?: number;
  pass_td_50?: number;
  rush_td_40?: number;
  rush_td_50?: number;
  rec_td_40?: number;
  rec_td_50?: number;
}

/** The optional scoring categories, with labels, for settings screens and imports. */
export const EXTRA_SCORING_FIELDS: { key: keyof ScoringRules; label: string; hint: string }[] = [
  { key: "pass_fd", label: "Passing first down", hint: "per first down" },
  { key: "rush_fd", label: "Rushing first down", hint: "per first down" },
  { key: "rec_fd", label: "Receiving first down", hint: "per first down" },
  { key: "bonus_pass_300", label: "300+ passing yards", hint: "bonus per game" },
  { key: "bonus_pass_400", label: "400+ passing yards", hint: "bonus per game" },
  { key: "bonus_rush_100", label: "100+ rushing yards", hint: "bonus per game" },
  { key: "bonus_rush_200", label: "200+ rushing yards", hint: "bonus per game" },
  { key: "bonus_rec_100", label: "100+ receiving yards", hint: "bonus per game" },
  { key: "bonus_rec_200", label: "200+ receiving yards", hint: "bonus per game" },
  { key: "pass_td_40", label: "40+ yd passing TD", hint: "bonus per TD" },
  { key: "pass_td_50", label: "50+ yd passing TD", hint: "bonus per TD, on top of 40+" },
  { key: "rush_td_40", label: "40+ yd rushing TD", hint: "bonus per TD" },
  { key: "rush_td_50", label: "50+ yd rushing TD", hint: "bonus per TD, on top of 40+" },
  { key: "rec_td_40", label: "40+ yd receiving TD", hint: "bonus per TD" },
  { key: "rec_td_50", label: "50+ yd receiving TD", hint: "bonus per TD, on top of 40+" },
  { key: "ret_yd", label: "Return yards (player)", hint: "per yard" },
  { key: "st_td", label: "Return TD (player)", hint: "per TD" },
  { key: "fg_60_plus", label: "FG 60+", hint: "0 = same as FG 50+" },
  { key: "xp_miss", label: "Missed extra point", hint: "per miss" },
  { key: "fum", label: "Fumble (any)", hint: "per fumble" },
];

const BASE_SCORING: Omit<ScoringRules, "preset" | "rec"> = {
  pass_yd: 0.04,
  pass_td: 4,
  pass_int: -2,
  pass_2pt: 2,
  rush_yd: 0.1,
  rush_td: 6,
  rec_te_bonus: 0,
  rec_yd: 0.1,
  rec_td: 6,
  fum_lost: -2,
  rush_rec_2pt: 2,
  fg_0_39: 3,
  fg_40_49: 4,
  fg_50_plus: 5,
  fg_miss: -1,
  xp: 1,
  def_sack: 1,
  def_int: 2,
  def_fum_rec: 2,
  def_td: 6,
  def_safety: 2,
  def_block_kick: 2,
  def_pa_0: 5,
  def_pa_1_6: 4,
  def_pa_7_13: 3,
  def_pa_14_17: 1,
  def_pa_18_27: 0,
  def_pa_28_34: -1,
  def_pa_35_45: -3,
  def_pa_46_plus: -5,
};

export function presetScoring(preset: "standard" | "half_ppr" | "ppr"): ScoringRules {
  const rec = preset === "ppr" ? 1 : preset === "half_ppr" ? 0.5 : 0;
  return { preset, rec, ...BASE_SCORING };
}

export const DEFAULT_SCORING = presetScoring("ppr");

export interface DraftRules {
  type: "snake" | "linear";
  rounds: number;
  seconds_per_pick: number;
  order: "manual" | "random";
  /** When the draft is set to start (ISO). Everyone is told and reminded. */
  scheduled_at: string | null;
  /** Start the draft by itself at scheduled_at (football). */
  auto_start?: boolean | undefined;
  /**
   * A second pick clock for the later rounds: from `from_round` on, each pick gets
   * `seconds` instead of seconds_per_pick (e.g. 44s for rounds 1–10, 30s from 11).
   * null/missing = one clock all draft. Read through draft-rules lateClockOf/clockForRound.
   */
  late_clock?: { from_round: number; seconds: number } | null | undefined;
}

export const DEFAULT_DRAFT: DraftRules = {
  type: "snake",
  rounds: 15,
  seconds_per_pick: 90,
  order: "random",
  scheduled_at: null,
};

export interface WaiverRules {
  type: "rolling" | "faab" | "none";
  faab_budget: number;
  waiver_days: number;
  lock_weekday: string;
  lock_time: string;
  /** Daily New York time claims process, "HH:MM". */
  process_time: string;
  max_acquisitions_per_week: number | null;
  /** Football: players whose game kicked off stay on waivers until this day, 6:00 AM ET (default Wednesday, like Sleeper/ESPN). */
  clear_day: "tue" | "wed";
  /** Who can go on IR (ir-rules.ts). Missing = "out", the rule before this setting existed. */
  ir_rule?: "ir_only" | "out" | "doubtful" | "questionable" | undefined;
  /** A team with a no-longer-eligible player on IR can't add players until he's moved off (ir-rules.ts). */
  ir_healthy_lock?: boolean | undefined;
  /**
   * Dynasty + FAAB: extra budget next season for the consolation ladder's champion and runner-up, added when
   * the season is closed (dynasty-season.server closeSeason). 0 / missing = no bonus.
   */
  consolation_faab?: { winner: number; runner_up: number } | undefined;
}

export const DEFAULT_WAIVERS: WaiverRules = {
  type: "rolling",
  faab_budget: 100,
  waiver_days: 1,
  lock_weekday: "tue",
  lock_time: "06:00",
  process_time: "06:00",
  max_acquisitions_per_week: null,
  clear_day: "wed",
};

export interface TradeRules {
  review: "none" | "commissioner" | "league_vote";
  review_hours: number;
  votes_to_veto: number;
  deadline_week: number;
  /** Hours an offer stays open before it closes on its own. 0 = offers never expire. Older leagues without it get the default. */
  offer_hours: number;
  /**
   * Dynasty only: once the regular season is over, teams whose season is over (missed the playoffs, or knocked
   * out of the bracket) can trade with each other past the deadline. Teams still alive stay locked. Off by default.
   */
  eliminated_trading?: boolean;
}

export const DEFAULT_TRADES: TradeRules = {
  review: "commissioner",
  review_hours: 24,
  votes_to_veto: 4,
  deadline_week: 11,
  offer_hours: 48,
};

export interface ScheduleRules {
  regular_season_weeks: number;
  playoff_teams: number;
  playoff_weeks: number[];
  tiebreaker: "points_for" | "head_to_head" | "points_against";
  rivalry: RivalryWeekSettings;
  /** Best ball: nobody sets lineups; each week's highest scorers start automatically. */
  best_ball?: boolean;
  /**
   * First NFL week of this league's regular season (default 1). A league that
   * finishes its startup draft mid-season starts that week, so the weeks before
   * it never count as games (they'd show up as 0-0 ties).
   */
  first_week?: number | undefined;
  /** Football: managers may turn on auto-sub for their own team (auto-sub.ts). */
  auto_sub?: boolean | undefined;
  /** League median game: every team also plays the week's median score (standings-rules.ts). */
  median_game?: boolean | undefined;
  /** Points wildcards: the last N playoff spots go to the most points among teams that missed on record (0 = off). */
  points_wildcards?: number | undefined;
}

/** The regular-season weeks a league plays: first_week through regular_season_weeks. */
export function regularWeeks(schedule: Pick<ScheduleRules, "regular_season_weeks" | "first_week">) {
  const last = schedule.regular_season_weeks;
  const first = Math.min(last, Math.max(1, Math.floor(schedule.first_week ?? 1) || 1));
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

/**
 * First week for a league whose startup draft just finished: the current fantasy
 * week when the season is already under way, otherwise week 1. Null when the
 * regular season is already over (leave the schedule alone).
 */
export function firstWeekAfterStartup(currentWeek: number, regularSeasonWeeks: number): number | null {
  if (currentWeek <= 1) return 1;
  if (currentWeek > regularSeasonWeeks) return null;
  return currentWeek;
}

export const DEFAULT_SCHEDULE: ScheduleRules = {
  regular_season_weeks: 14,
  playoff_teams: 6,
  playoff_weeks: [15, 16, 17],
  tiebreaker: "points_for",
  rivalry: DEFAULT_RIVALRY_WEEK,
};

/** Which projection numbers a league shows. "feed" keeps the old behaviour. */
export type ProjectionSource = "app" | "feed";

export interface LeagueSettings {
  college?: CollegeRules;
  format: LeagueFormat;
  dynasty: DynastyRules;
  knockout: KnockoutRules;
  teamCount: number;
  slots: SlotDef[];
  scoring: ScoringRules;
  draft: DraftRules;
  waivers: WaiverRules;
  trades: TradeRules;
  schedule: ScheduleRules;
  /** Daily sports: per player, "first_kickoff" = whole lineup at the day's first game, "weekly" = one lineup a week, locked at the week's first game. */
  lockLineupsAt: "nfl_game_start" | "first_kickoff" | "weekly_time" | "weekly";
  weekLockTime: string | null;
  projectionSource: ProjectionSource;
  categories: string[];
}

export const DEFAULT_SETTINGS: LeagueSettings = {
  format: "redraft",
  dynasty: DEFAULT_DYNASTY,
  knockout: DEFAULT_KNOCKOUT,
  teamCount: 10,
  slots: DEFAULT_SLOTS,
  scoring: DEFAULT_SCORING,
  draft: DEFAULT_DRAFT,
  waivers: DEFAULT_WAIVERS,
  trades: DEFAULT_TRADES,
  schedule: DEFAULT_SCHEDULE,
  lockLineupsAt: "nfl_game_start",
  weekLockTime: null,
  projectionSource: "app",
  categories: [],
};

/** Fill any gaps in stored JSON so old leagues keep working. */
export function normalizeSettings(row: {
  team_count?: number | null;
  roster_slots_json?: unknown;
  scoring_json?: unknown;
  draft_json?: unknown;
  waiver_json?: unknown;
  trade_json?: unknown;
  schedule_json?: unknown;
  lock_lineups_at?: string | null;
  week_lock_time?: string | null;
  projection_source?: string | null;
  dynasty_json?: unknown;
  league_format?: string | null;
  categories_json?: unknown;
  college_json?: unknown;
} | null): LeagueSettings {
  const slots = Array.isArray(row?.roster_slots_json) ? (row!.roster_slots_json as SlotDef[]) : DEFAULT_SLOTS;
  const scoring = { ...DEFAULT_SCORING, ...(typeof row?.scoring_json === "object" ? row!.scoring_json : {}) } as ScoringRules;
  return {
    college: normalizeCollegeRules(row?.college_json),
    // The league row's format is what every dynasty/keeper feature checks, so it wins over
    // an older copy inside dynasty_json (which hid the Dynasty settings for some dynasty leagues).
    format: normalizeFormat(row?.league_format ? { format: row.league_format } : row?.dynasty_json, null),
    dynasty: normalizeDynasty(row?.dynasty_json),
    knockout: normalizeKnockout((row?.dynasty_json as { knockout?: unknown } | null | undefined)?.knockout),
    teamCount: row?.team_count ?? 10,
    slots: slots.length ? slots : DEFAULT_SLOTS,
    scoring,
    draft: { ...DEFAULT_DRAFT, ...(typeof row?.draft_json === "object" ? row!.draft_json : {}) },
    waivers: (() => {
      const w = { ...DEFAULT_WAIVERS, ...(typeof row?.waiver_json === "object" ? row!.waiver_json : {}) } as WaiverRules;
      return { ...w, waiver_days: Math.min(3, Math.max(0, Math.round(Number(w.waiver_days) || 0))), process_time: w.process_time || "06:00", clear_day: w.clear_day === "tue" ? "tue" : "wed" };
    })(),
    trades: { ...DEFAULT_TRADES, ...(typeof row?.trade_json === "object" ? row!.trade_json : {}) },
    schedule: (() => {
      const stored = typeof row?.schedule_json === "object" && row.schedule_json ? row.schedule_json as Partial<ScheduleRules> : {};
      const merged = { ...DEFAULT_SCHEDULE, ...stored };
      return { ...merged, rivalry: normalizeRivalryWeek(stored.rivalry, merged.regular_season_weeks) };
    })(),
    lockLineupsAt: (row?.lock_lineups_at as LeagueSettings["lockLineupsAt"]) ?? "nfl_game_start",
    weekLockTime: row?.week_lock_time ?? null,
    projectionSource: row?.projection_source === "feed" ? "feed" : "app",
    categories: Array.isArray(row?.categories_json) ? (row.categories_json as string[]) : [],
  };
}

export function settingsToRow(s: LeagueSettings) {
  const json = (v: unknown) => v as never;
  return {
    college_json: json(normalizeCollegeRules(s.college)),
    team_count: s.teamCount,
    roster_slots_json: json(s.slots),
    scoring_json: json(s.scoring),
    draft_json: json(s.draft),
    waiver_json: json(s.waivers),
    trade_json: json(s.trades),
    schedule_json: json(s.schedule),
    lock_lineups_at: s.lockLineupsAt,
    week_lock_time: s.weekLockTime,
    projection_source: s.projectionSource,
    dynasty_json: json({ ...s.dynasty, format: s.format, knockout: normalizeKnockout(s.knockout) }),
    categories_json: json(s.categories),
  };
}

export function settingsForSport(
  sport: FantasySport,
  scoringFormat: ScoringFormat = "points",
  base: LeagueSettings = DEFAULT_SETTINGS,
): LeagueSettings {
  if (sport === "ncaaf") return {
    ...base,
    college: { ...DEFAULT_COLLEGE_RULES },
    slots: collegeSlots(COLLEGE_DEFAULT_SLOTS),
    scoring: { ...base.scoring, ...COLLEGE_POINTS, pass_2pt: 0, rush_rec_2pt: 2, rec_te_bonus: 0, preset: "half_ppr" } as ScoringRules,
    categories: [], lockLineupsAt: "nfl_game_start", weekLockTime: null,
    draft: { ...base.draft, type: "snake", rounds: 16 },
    waivers: { ...base.waivers, type: "faab" },
    schedule: { ...base.schedule, playoff_teams: 4, regular_season_weeks: 12, playoff_weeks: [13, 14] },
  };
  if (sport !== "nba" && sport !== "nhl" && sport !== "mlb") return base;
  const def = FANTASY_SPORTS[sport];
  return {
    ...base,
    slots: def.defaultSlots,
    scoring: { ...base.scoring, ...def.defaultPoints, preset: "custom" } as ScoringRules,
    categories: scoringFormat !== "points" ? def.defaultCategories : [],
    lockLineupsAt: "nfl_game_start",
    draft: { ...base.draft, rounds: def.defaultSlots.filter((x) => x.slot !== "IR").reduce((n, x) => n + x.count, 0) },
    schedule: { ...base.schedule, regular_season_weeks: sport === "nba" ? 19 : sport === "nhl" ? 22 : 24 },
  };
}

/** Starting spots (everything except bench and IR). */
export function starterCount(slots: SlotDef[]) {
  return slots.filter((s) => s.slot !== "BN" && s.slot !== "IR").reduce((n, s) => n + s.count, 0);
}

/**
 * True when a lineup can start two quarterbacks: a SUPERFLEX (or OP) spot, or two
 * QB spots (2QB). The one check every board, value and AI uses.
 */
export function isSuperflexSlots(slots: SlotDef[]) {
  return slots.some((s) => s.count > 0 && (s.slot === "SUPERFLEX" || s.slot === "OP" || (s.slot === "QB" && s.count > 1)));
}

export function rosterSize(slots: SlotDef[]) {
  return slots.filter((s) => s.slot !== "IR").reduce((n, s) => n + s.count, 0);
}

/** Fewest startup draft rounds that fill a roster: starters + bench (IR and taxi spots don't count). */
export function minDraftRounds(slots: SlotDef[]) {
  return Math.max(1, slots.filter((s) => s.slot !== "IR" && s.slot !== "IL" && s.slot !== "TAXI").reduce((n, s) => n + s.count, 0));
}

export function scoringLabel(s: ScoringRules) {
  if (s.preset === "ppr") return "Full PPR";
  if (s.preset === "half_ppr") return "Half PPR";
  if (s.preset === "standard") return "Standard";
  return "Custom";
}

/** Switch a draft settings object into knockout shape: $1,000 FAAB, short bench, no trades. */
export function withKnockoutDefaults(s: LeagueSettings): LeagueSettings {
  const bench = s.slots.find((x) => x.slot === "BN");
  const slots = s.slots
    .filter((x) => x.slot !== "IR")
    .map((x) => (x.slot === "BN" ? { ...x, count: Math.min(x.count, 3) } : x));
  if (!bench) slots.push({ slot: "BN", count: 3 });
  return {
    ...s,
    format: "knockout",
    knockout: { ...s.knockout },
    teamCount: Math.max(s.teamCount, 12),
    slots: [...slots, { slot: "IR", count: 1 }],
    waivers: { ...s.waivers, type: "faab", faab_budget: 1000 },
    trades: { ...s.trades, deadline_week: 0 },
  };
}
