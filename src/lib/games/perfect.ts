/**
 * Perfect Season (82-0, 17-0, 162-0…): spin a team-season, draft one player into
 * an open slot, repeat, then play the year. A run is a config (seed, mode, era)
 * plus a list of actions; replaying them always gives the same state, which is
 * how the server checks a result before paying or ranking it.
 */
import { makeRng, mixSeed } from "./rng";
import { SPORT_GAMES, type GameSport } from "./sports";
import { row, rowStat, teamSeason, type PackIndex } from "./pack";
import { fitsSlot, ratingCache, rowSeason, seasonRankOf, valuePercentile } from "./ratings";
import { availability, marginFrom, rosterFeatures, type DraftedPlayer } from "./strength";
import { isFlawless, isPerfect, opponentPool, playoffText, projectedRecord, simulateSeason, type SimSeason } from "./season";

export type PerfectMode = "classic" | "knower" | "cap" | "nomvp" | "franchise" | "season" | "role" | "daily";

export const PERFECT_MODES: Array<{ key: PerfectMode; label: string; blurb: string; level: number }> = [
  { key: "classic", label: "Classic", blurb: "Names, stats and positions on the board.", level: 1 },
  { key: "daily", label: "Daily", blurb: "Same spins for everyone today. One attempt.", level: 1 },
  { key: "knower", label: "Ball Knower", blurb: "You get the team and season. Type the player yourself.", level: 3 },
  { key: "cap", label: "Salary Cap", blurb: "Every player has a price. Stay under the cap.", level: 5 },
  { key: "franchise", label: "One Franchise", blurb: "Pick your team. Only the season spins.", level: 8 },
  { key: "season", label: "One Season", blurb: "Pick the year. Only the team spins.", level: 8 },
  { key: "nomvp", label: "No MVPs", blurb: "No MVP and no top-5 player that season.", level: 12 },
  { key: "role", label: "Role Players Only", blurb: "No All-Star-level player that season.", level: 12 },
];

export interface PerfectConfig {
  sport: GameSport;
  seed: number;
  mode: PerfectMode;
  /** "all" or a decade key ("2010s"). */
  era: string;
  /** Kept for old saved runs; the playoffs now follow any season that makes the cut. */
  /** One Franchise: team index. One Season: season year. */
  team?: number;
  season?: number;
  playoffs: boolean;
  /** Level 15 perk: a second team re-spin (never in Daily). */
  extraSkip?: boolean;
  /** Team-seasons to avoid (recent spins from earlier runs, Unlimited only, max 50). */
  avoid?: number[];
}

export type PerfectAction = { t: "pick"; row: number; slot: string } | { t: "skipTeam" } | { t: "skipSeason" } | { t: "coach" };

export interface PerfectPick {
  slot: string;
  row: number;
  /** Team-season it came from. */
  ts: number;
  price: number;
}

export interface PerfectState {
  config: PerfectConfig;
  /** Spins made so far (every spin and re-spin counts). */
  spins: number;
  /** The team-season on the board (−1 when the draft is over). */
  board: number;
  phase: "draft" | "coach" | "done";
  picks: PerfectPick[];
  skipsTeam: number;
  skipsSeason: number;
  budget: number;
  /** Team-seasons already dealt this run. */
  dealt: number[];
  coach: string;
  coachTs: number;
}

export interface PerfectResult {
  projected: { wins: number; losses: number; winPct: number; margin: number };
  season: SimSeason;
  /** Unbeaten regular season. */
  perfect: boolean;
  /** Unbeaten season plus a title without a playoff loss. */
  flawless: boolean;
  /** Regular-season record ("82-0"), or the full record when flawless ("98-0"). */
  record: string;
  /** How the playoffs went ("Champions", "Lost in the NBA Finals", "Missed the playoffs"). */
  playoffs: string;
}

/** Salary cap budget and the price scale. */
export function capBudget(sport: GameSport): number {
  // About $20 a spot plus room for two stars.
  const budgets: Partial<Record<GameSport, number>> = { nfl: 160, ncaaf: 145, mlb: 210 };
  return budgets[sport] ?? 130;
}

/** Price 1–50 from a row's value percentile (stars cost a lot more than role players). */
export function rowPrice(index: PackIndex, rowIdx: number): number {
  const pct = valuePercentile(index, rowIdx);
  return Math.max(1, Math.min(50, 1 + Math.round(49 * Math.pow(pct, 2.2))));
}

/** "All-Star level" cut per season: top N overall (basketball) or top N at the position (football). */
const ROLE_CUT: Record<string, number> = { all: 24, QB: 6, RB: 8, WR: 12, TE: 6, EDGE: 16, DB: 16, DEF: 10, C: 8, W: 16, D: 12, G: 6, BAT: 30, SP: 15, RP: 10 };

/** Is this row allowed in this mode? */
export function rowAllowed(index: PackIndex, config: PerfectConfig, rowIdx: number): boolean {
  const r = row(index, rowIdx);
  if (rowStat(r, "gp") <= 0) return false;
  if (config.mode === "nomvp") {
    if (index.mvpKeys.has(`${rowSeason(index, rowIdx)}-${r.p}`)) return false;
    if (seasonRankOf(index, rowIdx) <= 5) return false;
  }
  if (config.mode === "role") {
    const g = SPORT_GAMES[index.pack.sport].family !== "hoops" ? (ratingCache(index).group[rowIdx] ?? "") : "all";
    if (seasonRankOf(index, rowIdx) <= (ROLE_CUT[g] ?? 12)) return false;
  }
  return true;
}

function openSlots(index: PackIndex, state: Pick<PerfectState, "picks">): string[] {
  const taken = new Set(state.picks.map((p) => p.slot));
  return SPORT_GAMES[index.pack.sport].slots.map((s) => s.key).filter((k) => !taken.has(k));
}

/** Rows on the board that can go somewhere right now, with the slots each fits. */
export function boardOptions(index: PackIndex, state: PerfectState): Array<{ row: number; slots: string[] }> {
  if (state.board < 0) return [];
  const open = openSlots(index, state);
  const drafted = new Set(state.picks.map((p) => row(index, p.row).p));
  const out: Array<{ row: number; slots: string[] }> = [];
  for (const ri of index.byTeamSeason[state.board] ?? []) {
    if (drafted.has(row(index, ri).p)) continue;
    if (!rowAllowed(index, state.config, ri)) continue;
    const slots = open.filter((s) => fitsSlot(index, ri, s));
    if (slots.length) out.push({ row: ri, slots });
  }
  return out;
}

/** Is there anyone on this team-season who can go somewhere now? (Stops at the first one.) */
function hasOption(index: PackIndex, state: PerfectState, tsIdx: number, open: readonly string[], drafted: ReadonlySet<number>): boolean {
  for (const ri of index.byTeamSeason[tsIdx] ?? []) {
    if (drafted.has(row(index, ri).p)) continue;
    if (!rowAllowed(index, state.config, ri)) continue;
    for (const slot of open) if (fitsSlot(index, ri, slot)) return true;
  }
  return false;
}

/** Team-seasons that may be dealt, given mode, era and what's been dealt. */
function candidates(index: PackIndex, state: PerfectState, keep?: { team?: number; season?: number }): number[] {
  const c = state.config;
  const seasons = new Set(eraSeasonsOf(index, c.era));
  const avoid = new Set([...(c.avoid ?? []).slice(0, 50), ...state.dealt]);
  const out: number[] = [];
  index.pack.ts.forEach((t, i) => {
    if (t.g <= 0 || avoid.has(i) || !seasons.has(t.s)) return;
    if (c.mode === "franchise" && c.team !== undefined && t.t !== c.team) return;
    if (c.mode === "season" && c.season !== undefined && t.s !== c.season) return;
    if (keep?.team !== undefined && t.t !== keep.team) return;
    if (keep?.season !== undefined && t.s !== keep.season) return;
    out.push(i);
  });
  return out;
}

function eraSeasonsOf(index: PackIndex, era: string): number[] {
  if (era === "all" || !/^\d{4}s$/.test(era)) return index.fullSeasons;
  const start = Number(era.slice(0, 4));
  return index.fullSeasons.filter((s) => s >= start && s < start + 10);
}

/** Deal the next board. Every eligible team-season has the same chance. */
function deal(index: PackIndex, state: PerfectState, keep?: { team?: number; season?: number }): number {
  const rng = makeRng(mixSeed(state.config.seed, `spin-${state.spins}`));
  const open = openSlots(index, state);
  const drafted = new Set(state.picks.map((p) => row(index, p.row).p));
  const pool = candidates(index, state, keep).filter((i) => (state.phase === "coach" ? teamSeason(index, i).coach !== "" : hasOption(index, state, i, open, drafted)));
  if (pool.length) return pool[rng.int(pool.length)] ?? -1;
  if (keep) return deal(index, state);
  return -1;
}

export function startRun(index: PackIndex, config: PerfectConfig): PerfectState {
  const daily = config.mode === "daily";
  const state: PerfectState = {
    config: { ...config, avoid: daily ? [] : (config.avoid ?? []).slice(0, 50) },
    spins: 0,
    board: -1,
    phase: "draft",
    picks: [],
    skipsTeam: config.mode === "season" ? 2 : config.mode === "franchise" ? 0 : 1 + (config.extraSkip && !daily ? 1 : 0),
    skipsSeason: config.mode === "franchise" ? 2 : config.mode === "season" ? 0 : 1,
    budget: config.mode === "cap" ? capBudget(config.sport) : 0,
    dealt: [],
    coach: "",
    coachTs: -1,
  };
  return spin(index, state);
}

function spin(index: PackIndex, state: PerfectState, keep?: { team?: number; season?: number }): PerfectState {
  const board = deal(index, state, keep);
  const next: PerfectState = { ...state, spins: state.spins + 1, board, dealt: board >= 0 ? [...state.dealt, board] : state.dealt };
  if (state.phase === "coach" && board >= 0) {
    next.coach = teamSeason(index, board).coach;
    next.coachTs = board;
  }
  return next;
}

export class PerfectError extends Error {}

/** Apply one action; throws PerfectError when it isn't allowed. */
export function applyAction(index: PackIndex, state: PerfectState, action: PerfectAction): PerfectState {
  if (state.phase === "done") throw new PerfectError("The draft is over.");
  if (action.t === "skipTeam" || action.t === "skipSeason") {
    const team = action.t === "skipTeam";
    if (team ? state.skipsTeam <= 0 : state.skipsSeason <= 0) throw new PerfectError("No re-spins left.");
    if (state.board < 0) throw new PerfectError("Nothing to re-spin.");
    const cur = teamSeason(index, state.board);
    const after = { ...state, skipsTeam: state.skipsTeam - (team ? 1 : 0), skipsSeason: state.skipsSeason - (team ? 0 : 1) };
    return spin(index, after, team ? { season: cur.s } : { team: cur.t });
  }
  if (action.t === "coach") {
    if (state.phase !== "coach") throw new PerfectError("No coach to take yet.");
    return { ...state, phase: "done", board: -1 };
  }
  if (state.phase !== "draft") throw new PerfectError("Take the coach first.");
  const opt = boardOptions(index, state).find((o) => o.row === action.row);
  if (!opt) throw new PerfectError("That player isn't on the board.");
  if (!opt.slots.includes(action.slot)) throw new PerfectError("He can't play that spot.");
  const price = state.config.mode === "cap" ? rowPrice(index, action.row) : 0;
  const after: PerfectState = { ...state, picks: [...state.picks, { slot: action.slot, row: action.row, ts: state.board, price }] };
  if (state.config.mode === "cap") {
    const left = state.budget - price;
    const stillOpen = openSlots(index, after).length;
    if (left < stillOpen) throw new PerfectError("Over the cap: save at least 1 for every open spot.");
    after.budget = left;
  }
  if (!openSlots(index, after).length) {
    if (SPORT_GAMES[index.pack.sport].coach) {
      return spin(index, { ...after, phase: "coach" });
    }
    return { ...after, phase: "done", board: -1 };
  }
  return spin(index, after);
}

/** Replay a whole run (throws if any action is illegal). */
export function replayRun(index: PackIndex, config: PerfectConfig, actions: readonly PerfectAction[]): PerfectState {
  let s = startRun(index, config);
  for (const a of actions) s = applyAction(index, s, a);
  return s;
}

export function rosterOf(state: PerfectState): DraftedPlayer[] {
  return state.picks.map((p) => ({ slot: p.slot, row: p.row }));
}

/** Opponents a run plays: the run's era. */
export function runPool(index: PackIndex, config: PerfectConfig): number[] {
  return opponentPool(index, eraSeasonsOf(index, config.era));
}

export function finishRun(index: PackIndex, state: PerfectState): PerfectResult {
  if (state.phase !== "done") throw new PerfectError("The draft isn't finished.");
  const pool = runPool(index, state.config);
  const roster = rosterOf(state);
  const projected = projectedRecord(index, roster, state.coach, pool);
  const season = simulateSeason(index, roster, state.coach, pool, state.config.seed);
  const perfect = isPerfect(season);
  const flawless = isFlawless(season);
  const cfg = SPORT_GAMES[index.pack.sport];
  let record = `${season.wins}-${cfg.seasonGames - season.wins}`;
  if (flawless) record = `${season.wins + (season.playoffs ?? []).reduce((n, s) => n + s.wins, 0)}-0`;
  return { projected, season, perfect, flawless, record, playoffs: playoffText(index, season) };
}

/** Live roster features while drafting (for the chemistry meter and the running projection). */
export function liveFeatures(index: PackIndex, state: PerfectState): number[] {
  const roster = rosterOf(state);
  return rosterFeatures(index, roster, roster.map((d) => availability(index, d.row)));
}

export function liveMargin(index: PackIndex, state: PerfectState): number {
  return marginFrom(index.pack.model, liveFeatures(index, state)) + (index.pack.model.coaches[state.coach] ?? 0);
}

/**
 * The calibration bot: always takes the most valuable legal pick on the board
 * (what a sharp player does), never re-spins. Used offline to tune `boost` so
 * perfect seasons land at the target rarity, and in tests.
 */
export function botRun(index: PackIndex, config: PerfectConfig): PerfectState {
  let s = startRun(index, config);
  const c = ratingCache(index);
  let guard = 0;
  while (s.phase !== "done" && guard++ < 40) {
    if (s.phase === "coach") {
      s = applyAction(index, s, { t: "coach" });
      continue;
    }
    let opts = boardOptions(index, s);
    if (s.config.mode === "cap") {
      const open = SPORT_GAMES[index.pack.sport].slots.length - s.picks.length;
      opts = opts.filter((o) => rowPrice(index, o.row) <= s.budget - (open - 1));
    }
    if (!opts.length) break;
    let best = opts[0]!;
    for (const o of opts) if ((c.value[o.row] ?? 0) > (c.value[best.row] ?? 0)) best = o;
    // Put him in the most restrictive slot he fits (keeps flexible spots open).
    const slot = [...best.slots].sort((a, b) => slotWidth(index, a) - slotWidth(index, b))[0] ?? best.slots[0] ?? "";
    try {
      s = applyAction(index, s, { t: "pick", row: best.row, slot });
    } catch {
      break;
    }
  }
  return s;
}

function slotWidth(index: PackIndex, key: string): number {
  return SPORT_GAMES[index.pack.sport].slots.find((s) => s.key === key)?.fits.length || 99;
}
