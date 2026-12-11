/**
 * Move a whole league in from Sleeper (Dec 11, 2026). Pure mapping, tested in
 * tests/sleeper-import.test.ts; the fetches and writes are in sleeper-import.server.ts.
 *
 * Carried over: league type (redraft / keeper / dynasty), team count and names, lineup spots,
 * bench, IR and taxi sizes, scoring (the app's stat names are Sleeper's, so nearly every rule maps
 * straight across), waiver type and FAAB budget and what each team has left, regular season length
 * and playoff teams, the league median game, every roster and taxi squad, and traded rookie picks.
 * Not carried over: past seasons' results, this season's finished matchups, IDP spots (the app has
 * no defensive players) and which players sat on IR (they arrive on the bench).
 */
import { DEFAULT_SETTINGS, presetScoring, type LeagueSettings, type ScoringRules, type SlotDef } from "./league-settings";
import { DEFAULT_DYNASTY } from "./dynasty";

export interface SleeperLeague {
  name: string;
  total_rosters: number;
  roster_positions?: string[] | null;
  scoring_settings?: Record<string, number> | null;
  settings?: Record<string, number | null | undefined> | null;
}
export interface SleeperRoster { roster_id: number; owner_id: string | null; players: string[] | null; taxi?: string[] | null; reserve?: string[] | null; settings?: { waiver_budget_used?: number; waiver_position?: number } | null }
export interface SleeperUser { user_id: string; display_name: string; metadata?: { team_name?: string } | null }
export interface SleeperTradedPick { season: string; round: number; roster_id: number; owner_id: number }

const SLOT_MAP: Record<string, string> = { QB: "QB", RB: "RB", WR: "WR", TE: "TE", K: "K", DEF: "DEF", FLEX: "FLEX", SUPER_FLEX: "SUPERFLEX", WRRB_FLEX: "WRRB", REC_FLEX: "FLEX", BN: "BN" };
const ORDER = ["QB", "RB", "WR", "TE", "FLEX", "SUPERFLEX", "WRRB", "DEF", "K", "BN", "IR"];

/** Lineup spots from Sleeper's list. Spots the app doesn't have (IDP) are dropped and named in `dropped`. */
export function sleeperSlots(positions: string[] | null | undefined, reserve: number): { slots: SlotDef[]; dropped: string[] } {
  const count = new Map<string, number>();
  const dropped: string[] = [];
  for (const p of positions ?? []) {
    const slot = SLOT_MAP[p];
    if (!slot) { if (!dropped.includes(p)) dropped.push(p); continue; }
    count.set(slot, (count.get(slot) ?? 0) + 1);
  }
  if (reserve > 0) count.set("IR", Math.min(10, Math.floor(reserve)));
  if (![...count.keys()].some((s) => s !== "BN" && s !== "IR")) return { slots: DEFAULT_SETTINGS.slots, dropped };
  return { slots: ORDER.filter((s) => count.has(s)).map((slot) => ({ slot, count: count.get(slot)! })), dropped };
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Sleeper's scoring settings as the app's rules. Anything Sleeper doesn't set keeps the PPR default. */
export function sleeperScoring(ss: Record<string, number> | null | undefined): ScoringRules {
  const base = presetScoring("ppr");
  if (!ss) return base;
  const has = (k: string) => typeof ss[k] === "number";
  const pick = (k: string, d: number) => (has(k) ? num(ss[k]) : d);
  // The app has one 0-39 field goal bucket; Sleeper has three. Use the 30-39 value (the common kick).
  const s: ScoringRules = {
    ...base,
    pass_yd: pick("pass_yd", base.pass_yd), pass_td: pick("pass_td", base.pass_td), pass_int: pick("pass_int", base.pass_int), pass_2pt: pick("pass_2pt", base.pass_2pt),
    rush_yd: pick("rush_yd", base.rush_yd), rush_td: pick("rush_td", base.rush_td),
    rec: pick("rec", 0), rec_te_bonus: pick("bonus_rec_te", 0), rec_yd: pick("rec_yd", base.rec_yd), rec_td: pick("rec_td", base.rec_td),
    fum_lost: pick("fum_lost", base.fum_lost), rush_rec_2pt: has("rush_2pt") ? num(ss["rush_2pt"]) : pick("rec_2pt", base.rush_rec_2pt),
    fg_0_39: has("fgm_30_39") ? num(ss["fgm_30_39"]) : pick("fgm_0_19", base.fg_0_39), fg_40_49: pick("fgm_40_49", base.fg_40_49), fg_50_plus: pick("fgm_50p", base.fg_50_plus),
    fg_miss: pick("fgmiss", base.fg_miss), xp: pick("xpm", base.xp),
    def_sack: pick("sack", base.def_sack), def_int: pick("int", base.def_int), def_fum_rec: pick("fum_rec", base.def_fum_rec), def_td: pick("def_td", base.def_td),
    def_safety: pick("safe", base.def_safety), def_block_kick: pick("blk_kick", base.def_block_kick),
    def_pa_0: pick("pts_allow_0", base.def_pa_0), def_pa_1_6: pick("pts_allow_1_6", base.def_pa_1_6), def_pa_7_13: pick("pts_allow_7_13", base.def_pa_7_13),
    def_pa_14_17: pick("pts_allow_14_20", base.def_pa_14_17), def_pa_18_27: pick("pts_allow_21_27", base.def_pa_18_27),
    def_pa_28_34: pick("pts_allow_28_34", base.def_pa_28_34), def_pa_35_45: pick("pts_allow_35p", base.def_pa_35_45), def_pa_46_plus: pick("pts_allow_35p", base.def_pa_46_plus),
    pass_fd: pick("pass_fd", 0), rush_fd: pick("rush_fd", 0), rec_fd: pick("rec_fd", 0),
    bonus_pass_300: pick("bonus_pass_yd_300", 0), bonus_pass_400: pick("bonus_pass_yd_400", 0), bonus_rush_100: pick("bonus_rush_yd_100", 0), bonus_rush_200: pick("bonus_rush_yd_200", 0),
    bonus_rec_100: pick("bonus_rec_yd_100", 0), bonus_rec_200: pick("bonus_rec_yd_200", 0),
    pass_td_40: pick("pass_td_40p", 0), pass_td_50: pick("pass_td_50p", 0), rush_td_40: pick("rush_td_40p", 0), rush_td_50: pick("rush_td_50p", 0), rec_td_40: pick("rec_td_40p", 0), rec_td_50: pick("rec_td_50p", 0),
    st_td: pick("st_td", 0), xp_miss: pick("xpmiss", 0), fum: pick("fum", 0),
    preset: "custom",
  };
  // Plain PPR / half / standard keep their preset name so the settings screen shows it.
  for (const p of ["ppr", "half_ppr", "standard"] as const) {
    const ref = presetScoring(p) as unknown as Record<string, unknown>;
    const mine = s as unknown as Record<string, unknown>;
    if (Object.keys(mine).every((k) => k === "preset" || (mine[k] ?? 0) === (ref[k] ?? 0))) return { ...s, preset: p };
  }
  return s;
}

/** The whole settings object for the new league. */
export function sleeperSettings(lg: SleeperLeague): { settings: LeagueSettings; notes: string[] } {
  const st = lg.settings ?? {};
  const notes: string[] = [];
  const { slots, dropped } = sleeperSlots(lg.roster_positions, num(st["reserve_slots"]));
  if (dropped.length) notes.push(`These lineup spots don't exist here and were left out: ${dropped.join(", ")}.`);
  const format = num(st["type"]) === 2 ? "dynasty" : num(st["type"]) === 1 ? "keeper" : "redraft";
  const teamCount = Math.max(4, Math.min(16, Math.floor(lg.total_rosters) || 12));
  if (teamCount !== lg.total_rosters) notes.push(`The app runs 4 to 16 teams; this league has ${lg.total_rosters}.`);
  const start = num(st["playoff_week_start"]) || 15;
  const playoffTeams = Math.max(2, Math.min(teamCount, num(st["playoff_teams"]) || 6));
  const rounds = Math.max(1, Math.ceil(Math.log2(playoffTeams)));
  const faab = num(st["waiver_type"]) === 2;
  const taxi = Math.max(0, Math.min(10, num(st["taxi_slots"])));
  const settings: LeagueSettings = {
    ...DEFAULT_SETTINGS,
    format,
    teamCount,
    slots,
    scoring: sleeperScoring(lg.scoring_settings),
    waivers: { ...DEFAULT_SETTINGS.waivers, type: faab ? "faab" : "rolling", faab_budget: faab ? num(st["waiver_budget"]) || 100 : DEFAULT_SETTINGS.waivers.faab_budget },
    schedule: {
      ...DEFAULT_SETTINGS.schedule,
      regular_season_weeks: Math.max(4, start - 1),
      playoff_teams: playoffTeams,
      playoff_weeks: Array.from({ length: rounds }, (_, i) => start + i).filter((w) => w <= 18),
      median_game: num(st["league_average_match"]) === 1,
    },
    dynasty: {
      ...DEFAULT_DYNASTY,
      rookieRounds: Math.max(2, Math.min(6, num(st["draft_rounds"]) || DEFAULT_DYNASTY.rookieRounds)),
      taxiEnabled: format !== "redraft" && taxi > 0,
      taxiSize: taxi || DEFAULT_DYNASTY.taxiSize,
      taxiMaxYears: Math.max(1, Math.min(3, num(st["taxi_years"]) || 1)),
      taxiLocksInSeason: false,
    },
  };
  return { settings, notes };
}

/** Team names in roster order; the importing manager's roster first (it becomes the team he owns). */
export function sleeperTeams(rosters: SleeperRoster[], users: SleeperUser[], myUserId: string | null): { rosterId: number; name: string; owner: string }[] {
  const by = new Map(users.map((u) => [u.user_id, u]));
  const list = [...rosters].sort((a, b) => a.roster_id - b.roster_id).map((r) => {
    const u = r.owner_id ? by.get(r.owner_id) : undefined;
    return { rosterId: r.roster_id, name: (u?.metadata?.team_name || u?.display_name || `Team ${r.roster_id}`).trim().slice(0, 40), owner: u?.display_name ?? "", mine: Boolean(myUserId && r.owner_id === myUserId) };
  });
  list.sort((a, b) => Number(b.mine) - Number(a.mine));
  return list.map(({ mine: _m, ...t }) => t);
}

/** Traded rookie picks as (season, round, original roster, current roster), for the seasons the new league has picks in. */
export function sleeperPickMoves(traded: SleeperTradedPick[], seasons: number[], maxRound: number): { season: number; round: number; from: number; to: number }[] {
  const ok = new Set(seasons);
  return traded
    .map((t) => ({ season: Number(t.season), round: Number(t.round), from: Number(t.roster_id), to: Number(t.owner_id) }))
    .filter((t) => ok.has(t.season) && t.round >= 1 && t.round <= maxRound && t.from !== t.to && Number.isFinite(t.from) && Number.isFinite(t.to));
}
