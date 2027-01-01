/**
 * Rebuild — a save, its season and the NFL calendar logic. Pure.
 *
 * A save is plain data (stored on the device, later synced): the league's
 * players, depth charts, schedule, results and stats. Every game is simulated
 * from mixSeed(save.seed, game id), so simming the same game from the same
 * rosters always gives the same result and a reopened app can't reroll it.
 */
import { newBumps } from "@/lib/injuries-more";
import { makeRng, mixSeed } from "../games/rng";
import { autoDepth, cleanDepth, lineupFrom, type Lineup } from "./depth";
import { gameLineup } from "./game-lineup";
import { weeklyAwards } from "./awards";
import { gameNews, injuryNews, txNews } from "./game-news";
import { finishCall } from "./live";
import { assists, type AssistState } from "./assist-core";
import { assistDepth, assistRoster, assistScout } from "./assistant";
import { planTrust } from "./gameplan";
import { newJob, startSeasonGoals } from "./owner";
import { holdoutWeek, tradeRequests } from "./people";
import { checkGameRecords, checkRunningRecords, initRecords } from "./records";
import { initStaff, sideCtx } from "./staff";
import type { RawProspect, RebuildPack } from "./pack";
import type { ProgressReport, Retired } from "./progress";
import { aiRosterUpkeep, healWeek, processWaivers, rollInjuries } from "./office";
import { buildClass, earnScouting } from "./prospects";
import { POSITIONS } from "./positions";
import { ratingCurve } from "./progress";
import { developAfterWeek, developGame } from "./development";
import { seedTraits } from "./traits";
import { simGame, type GameResult, type PlanCtx, type PlayLog, type TeamBox } from "./sim";
import { aiTrades } from "./trade";
import type { AwardRow } from "./awards";
import type { HofEntry, RecordHolder, RingEntry } from "./records";
import type { NewsItem } from "./news";
import type { JobState } from "./owner";
import type { PlayerPromise } from "./people";
import type { Coach, TeamStaff } from "./staff";
import type { DepthChart, Player, Pos, ScheduledGame, StatKey, StatLine, Team } from "./types";

export const SAVE_VERSION = 5;
export const SAVE_SLOTS = 3;

/** Week numbers after the regular season. */
export const WILD_CARD = 19;
export const DIVISIONAL = 20;
export const CONFERENCE = 21;
export const SUPER_BOWL = 22;
export const SEASON_OVER = 23;

/**
 * The league year money belongs to. `save.season` only moves on when the re-sign window opens
 * (offseason.ts rollYear), so from the Super Bowl until then the cap, cap hits and contracts on
 * screen are next year's. Full picture: phase.ts.
 */
export const inWrapUp = (save: { week: number }) => save.week >= SEASON_OVER;
export const leagueYear = (save: { season: number; week: number }) => save.season + (inWrapUp(save) ? 1 : 0);

export type Difficulty = "casual" | "realistic" | "shark";

export interface SaveSettings {
  difficulty: Difficulty;
  /** Owner can fire the GM (later phases). */
  firing: boolean;
  /** Sandbox: rating edits and forced moves allowed. */
  sandbox: boolean;
}

export interface BoxScore {
  team: [TeamBox, TeamBox];
  players: Record<string, StatLine>;
  side: Record<string, 0 | 1>;
}

export interface RebuildSave {
  /** Made with more injuries (lib/injuries-more.ts). */
  bumps?: true;
  v: number;
  slot: number;
  created: number;
  updated: number;
  /** Pack the save started from. */
  packBuilt: string;
  season: number;
  /** Next week to play (1–18 regular season, 19–22 playoffs, 23 = season over). */
  week: number;
  /** The user's team index. */
  team: number;
  seed: number;
  settings: SaveSettings;
  teams: Team[];
  players: Player[];
  /** Depth chart per team index. */
  depth: DepthChart[];
  /** Whom he picked for the fullback's spot on the lineup page (formations.ts). Nobody is listed as one. */
  fullback?: string;
  /** Men he put in a spot for one formation only (play/men.ts), by formation, spot and id. */
  men?: Partial<Record<string, Partial<Record<string, string>>>>;
  /** Begun with kicks that can be blocked (kick-block.ts). An older one keeps the games it knows. */
  blk?: 1;
  /** The front he calls in the games he plays, until he changes it (play/fronts.ts). Without one his coach picks. */
  front?: "43" | "34" | "nickel" | "dime";
  schedule: ScheduledGame[];
  /** Regular-season totals by player id (real stats before the save + simulated games). */
  stats: Record<string, StatLine>;
  /** This season's playoff totals by player id. */
  post?: Record<string, StatLine>;
  /** Box scores of simulated games by game id. */
  box: Record<string, BoxScore>;
  /** Play-by-play of the user's games by game id. */
  plays: Record<string, PlayLog[]>;
  /** Super Bowl winner once the season is over. */
  champion?: number;
  // ---- front office (Phase 2) ----
  /** This season's salary cap ($K). */
  cap: number;
  /** Cap room each team carried over into this season ($K). */
  carry: number[];
  /** Dead money still on the books. */
  dead: DeadCharge[];
  /** Draft picks this season and the next two. */
  picks: DraftPick[];
  /** Everything that happened, newest last. */
  tx: Transaction[];
  /** Players waived this week; claims are settled when the week is played. */
  waivers: WaiverEntry[];
  /** Players the user put a claim in for. */
  claims: string[];
  /** Last week trades are allowed before the season's deadline passes. */
  deadline: number;
  /** A player who decides about his own contract (Career's man): no team extends, re-signs or tags him by itself, and he doesn't hold out. */
  own?: string;
  // ---- offseason and years (Phase 3) ----
  /** Offseason in progress (absent during the season). */
  off?: OffState;
  /** One line per finished season. */
  history: SeasonSummary[];
  /** Past seasons' stat lines by player id. */
  career: Record<string, CareerLine[]>;
  /** Notable retired players. */
  retired: Retired[];
  /** The next draft class (draft year = the next draft). */
  prospects: Player[];
  /** Real board names for later classes, used when that class is built. */
  rawClasses: Record<string, RawProspect[]>;
  /** Your scouting: points to spend and your own board (starred, in your order). */
  scout: { pts: number; star: string[] };
  /** 1 = the computer's rebuilding teams play their young men (youth.ts). */
  youth?: 1;
  /** The draft, while it runs and after (until the next season starts). */
  draft?: DraftState;
  /** The starting league's ratings by rank per position; progression keeps the league's shape near it. */
  normDist?: Partial<Record<Pos, number[]>>;
  /** 1 = a franchise started on the new owner goals (new look, Dec 31 on). */
  goals2?: 1;
  /** 2 = made on the new overalls (pack 8 on): the league is held to its first-day spread. Older saves have none. */
  ratings?: 2;
  // ---- the franchise (Phase 4) ----
  /** Every coach in the league and in the pool. */
  coaches: Coach[];
  coachSeq?: number;
  /** Each team's staff, schemes and playbook. */
  staff: TeamStaff[];
  /** Your job: owner goal, job security, firing. */
  job: JobState;
  /** Promises you made to players. */
  promises: PlayerPromise[];
  /** Headlines, newest last. */
  news: NewsItem[];
  /** Weekly and season awards. */
  awards: AwardRow[];
  /** Record book: current holder of each record. */
  records: Record<string, RecordHolder>;
  /** Real career totals before the save, by player id. */
  pre: Record<string, StatLine>;
  /** Hall of Fame and each team's Ring of Honor. */
  hof: HofEntry[];
  ring: RingEntry[];
  /** Each team's preseason strength rank this season (1 = best), for goals and Coach of the Year. */
  preRank?: number[];
  /** Career: what a defender did in his own downs this season (awards.ts OWN). */
  handD?: Record<string, { pd: number; dint: number; tfl: number; sks: number; tk: number }>;
  /** A play-called game in progress: its id, mode and every call made so far (leaving finishes it with the coordinators). */
  call?: { g: string; answers: (string | null)[]; mode?: "moments" | "full" | "jump" | "jumpoff" | "jumpdef"; /** A down was snapped on the field and its result not written yet: `answers.length` then. Closing there doesn't give the down again (live.ts). */ snapped?: number; /** Started since kickoffs can be asked (live.ts asks): the answers may include a kickoff choice. */ k?: 1; /** Started since he can kick extra points himself (new look, play/kick-hand.ts): the answers include them. */ xp?: 1; /** Started since the coaches know the clock (coach-clock.ts). */ w?: 1; /** He calls timeouts and spikes himself (two-minute.tsx). */ tm?: 1; /** He has called one, and the down after it isn't over yet. */ tp?: 1; /** Rain or snow, and cuts are slippery (play/weather.ts). */ wet?: "rain" | "snow"; /** Two-point tries by the coach's card, and his own choice after his touchdowns (coach-clock.ts TWO_TRIES). */ tt?: 1; /** Every team plays its own way (play/style.ts). */ st?: 1; /** The lane a back is shown is an honest guess (play/sight.ts LANE). */ ln?: 1; /** Fourth down as a coach weighs it (fourths.ts). */ fd?: 1; /** The game plan's shadow counts by hand (play/shadow.ts). */ sh?: 1; /** Started since he can take the kickoffs (KICKOFF_HAND): every one of his team's is asked. */ ko?: 1; /** And he has left the rest of this game's to the kicker. */ kr?: 1; /** Started since kicks to him can be run back by hand (RETURN_HAND). */ rt?: 1; /** And he has skipped them for the rest of this game. */ rr?: 1; /** Arcade football: how full both meters are, the user's team first (play/arcade.ts). */ heat?: [number, number] };
  /** Week whose pre-game work (waivers, AI moves) has run. */
  prepWeek?: string;
  /** Transaction log position already turned into headlines. */
  newsTx?: number;
  /** Assistant GM: jobs it handles and what it did. */
  assist?: AssistState;
  /** Your game plan (featured players, splits, tempo, aggression, defensive habits). */
  plan?: PlanCtx;
}

export interface CareerLine {
  s: number;
  t: number;
  l: StatLine;
}

export interface SeasonSummary {
  s: number;
  champ: number | null;
  runnerUp: number | null;
  rows: { t: number; w: number; l: number; ties: number; pf: number; pa: number }[];
  /** How far each team got: 0 missed, 1 wild card, 2 divisional, 3 conference, 4 Super Bowl loss, 5 champion. */
  finish: number[];
}

export type Stage = "recap" | "retire" | "progress" | "resign" | "combine" | "fa" | "draft" | "udfa" | "cutdown";

export const STAGES: Stage[] = ["recap", "retire", "progress", "resign", "combine", "fa", "draft", "udfa", "cutdown"];

export const STAGE_LABEL: Record<Stage, string> = {
  recap: "Season recap",
  retire: "Retirements",
  progress: "Progression",
  resign: "Re-sign window",
  combine: "Combine",
  fa: "Free agency",
  draft: "The draft",
  udfa: "Undrafted free agents",
  cutdown: "Cut-down day",
};

export interface OffState {
  stage: Stage;
  retired?: Retired[];
  progress?: ProgressReport;
  /** Tag used per team this offseason: team → player id. */
  tags: Record<string, string>;
  /** Re-sign talks with the user's players: patience left, outcome. */
  talks: Record<string, { pat: number; last?: number; done?: "signed" | "walked" }>;
  /** What the assistant did when asked to re-sign, with what stood before, so each can be taken back. */
  aide?: { id: string; txt: string; k: Player["k"]; st: Player["st"]; talk?: { pat: number; last?: number; done?: "signed" | "walked" } | undefined; tagged: boolean }[];
  /** What the assistant signed for you in free agency, so each can be taken back. */
  aideFa?: { id: string; apy: number; years: number; n: string; k: Player["k"]; st: Player["st"] }[];
  /** One line when the assistant couldn't afford what you needed. */
  aideFaNote?: string;
  /** Offer sheets other teams signed your tendered players to, waiting on match-or-let-go. */
  sheets: OfferSheet[];
  fa?: FaState;
  /** Undrafted players the user signed. */
  udfa?: number;
}

export interface FaOffer {
  id: string;
  t: number;
  apy: number;
  years: number;
  gtd: number;
  r: number;
}

export interface FaState {
  /** Rounds 1–8 are the opening rush; 9 and 10 are the slower weeks after it. */
  round: number;
  offers: FaOffer[];
  /** Asking-price multiplier per player as the market cools. */
  ask: Record<string, number>;
  /** Signings during free agency (for the ticker and recap). */
  signed: { id: string; t: number; apy: number; years: number; r: number; from: number }[];
}

export interface OfferSheet {
  id: string;
  /** Team that signed him to the sheet. */
  t: number;
  apy: number;
  years: number;
  gtd: number;
  /** Compensation if you let him go: a pick in this round of the next draft (0 = none). */
  comp: number;
}

export interface DraftSlot {
  /** Overall pick number (1-based). */
  n: number;
  r: number;
  /** Original team. */
  o: number;
  own: number;
  /** Prospect taken. */
  id?: string;
  /** Pick grade (A+…F) and a one-line reaction. */
  g?: string;
  note?: string;
  /** Why that grade, from the board and the need. */
  why?: string;
  /** The grade the new look shows: by the share of the pick's worth gained or lost. */
  g2?: string;
}

export interface DraftState {
  y: number;
  slots: DraftSlot[];
  /** Index of the pick on the clock (slots.length when finished). */
  on: number;
  /** A trade-up offer for the user's pick on the clock. */
  offer?: { t: number; give: { s: number; r: number; o: number }[] };
}

export interface DeadCharge {
  t: number;
  s: number;
  amt: number;
  id: string;
  n: string;
}

export interface DraftPick {
  /** Draft year. */
  s: number;
  r: number;
  /** Team the pick originally belonged to. */
  o: number;
  /** Team that owns it now. */
  own: number;
}

export type TxKind = "cut" | "sign" | "trade" | "claim" | "ir" | "activate" | "promote" | "demote" | "restructure" | "injury" | "waive" | "coach";

export interface Transaction {
  s: number;
  w: number;
  /** Teams involved. */
  t: number[];
  k: TxKind;
  txt: string;
  ids?: string[];
}

export interface WaiverEntry {
  id: string;
  /** Team that waived him. */
  from: number;
  /** Week placed. */
  w: number;
  /** Going back to the practice squad if nobody claims him. */
  ps?: 1;
  /** Salary the old team already paid him this season (it keeps that, plus his bonus, if he's claimed). */
  dead?: number;
}

export const DEFAULT_SETTINGS: SaveSettings = { difficulty: "realistic", firing: true, sandbox: false };

/** Start a save from the pack at "today": real rosters, real results so far. */
export function newSave(pack: RebuildPack, team: number, slot: number, seed: number, settings: SaveSettings = DEFAULT_SETTINGS): RebuildSave {
  const players: Player[] = pack.players.map((p) => ({ ...p, a: { ...p.a } }));
  const depth = pack.teams.map((_, t) => autoDepth(players.filter((p) => p.t === t)));
  const now = Date.now();
  const save: RebuildSave = {
    ...(newBumps() ? { bumps: true as const } : {}),
    v: SAVE_VERSION,
    slot,
    created: now,
    updated: now,
    packBuilt: pack.built,
    season: pack.season,
    week: pack.week,
    team,
    seed: seed >>> 0,
    settings: { ...settings },
    teams: pack.teams.map((t) => ({ ...t })),
    players,
    depth,
    schedule: pack.schedule.map((g) => ({ ...g })),
    stats: Object.fromEntries(Object.entries(pack.stats).map(([k, v]) => [k, { ...v }])),
    box: {},
    plays: {},
    cap: pack.cap,
    carry: [...pack.capCarry],
    dead: [],
    picks: startingPicks(pack.season, pack.teams.length),
    tx: [],
    waivers: [],
    claims: [],
    // The real deadline is week 9; a save started later gets two weeks to deal.
    deadline: Math.max(TRADE_DEADLINE, pack.week + 1),
    history: [],
    career: {},
    retired: [],
    prospects: [],
    rawClasses: {},
    scout: { pts: 30, star: [] },
    coaches: [],
    staff: [],
    job: { sec: 60, goal: "po", since: pack.season, hist: [], jobs: [] },
    promises: [],
    news: [],
    awards: [],
    records: {},
    pre: {},
    hof: [],
    ring: [],
  };
  addClasses(save, pack);
  initFranchise(save, pack);
  // The pack's development speeds are replaced by traits rolled for this save.
  seedTraits(save);
  return save;
}

/** Phase 4: coaches, schemes, playbooks, owner, records, real careers. */
export function initFranchise(save: RebuildSave, pack: RebuildPack) {
  initStaff(save, pack);
  save.promises = [];
  save.news = [];
  save.awards = [];
  save.hof = [];
  save.ring = [];
  initRecords(save);
  const ids = new Set(save.players.map((p) => p.id));
  save.pre = Object.fromEntries(Object.entries(pack.career ?? {}).filter(([id]) => ids.has(id)));
  startSeasonGoals(save);
  save.job = newJob(save);
}

/** First draft class from the pack's real board; later real names are kept for when their class is built. */
function addClasses(save: RebuildSave, pack: RebuildPack) {
  if (pack.v >= 8) save.ratings = 2;
  save.normDist = Object.fromEntries(POSITIONS.map((pos) => [pos, ratingCurve(save, pos)]));
  const y = save.season + 1;
  save.prospects = buildClass(save, y, pack.prospects?.[String(y)] ?? []);
  save.rawClasses = Object.fromEntries(Object.entries(pack.prospects ?? {}).filter(([k]) => Number(k) > y));
}

export const TRADE_DEADLINE = 9;

/** Seven rounds for this season's draft and the next two. */
export function startingPicks(season: number, teams: number): DraftPick[] {
  const out: DraftPick[] = [];
  for (let y = 1; y <= 3; y++) for (let r = 1; r <= 7; r++) for (let t = 0; t < teams; t++) out.push({ s: season + y, r, o: t, own: t });
  return out;
}

/**
 * Saves up to version 4 (the franchise) are brought to 4 here; later steps are in migrateSave.
 * Phase 1 saves had no contracts: players take their deal from the current pack by id; anyone
 * not in it gets a minimum deal.
 */
function migrateToFour(save: RebuildSave, pack: RebuildPack) {
  if ((save.v ?? 1) >= 4) return;
  if ((save.v ?? 1) === 3) {
    initFranchise(save, pack);
    save.v = 4;
    return;
  }
  if ((save.v ?? 1) === 2) {
    save.history = [];
    save.career = {};
    save.retired = [];
    save.scout = { pts: 30, star: [] };
    addClasses(save, pack);
    initFranchise(save, pack);
    save.v = 4;
    return;
  }
  const fromPack = new Map(pack.players.map((p) => [p.id, p]));
  for (const p of save.players) {
    const src = fromPack.get(p.id);
    if (!p.k && src?.k) p.k = { ...src.k, base: [...src.k.base], pro: [...src.k.pro], gtd: [...src.k.gtd] };
    if (!p.k) p.k = { s: save.season, base: [885], pro: [0], gtd: [0] };
  }
  const have = new Set(save.players.map((p) => p.id));
  for (const p of pack.players) if (p.st === "fa" && !have.has(p.id)) save.players.push({ ...p, a: { ...p.a } });
  save.cap = pack.cap;
  save.carry = [...pack.capCarry];
  save.dead = [];
  save.picks = startingPicks(save.season, save.teams.length);
  save.tx = [];
  save.waivers = [];
  save.claims = [];
  save.deadline = Math.max(TRADE_DEADLINE, save.week + 1);
  save.history = [];
  save.career = {};
  save.retired = [];
  save.scout = { pts: 30, star: [] };
  addClasses(save, pack);
  initFranchise(save, pack);
  save.v = 4;
}

/**
 * Bring an older save up to date. Version 5 added development traits: every
 * player gets one (leaning on the development speed he had), with knowledge
 * and field time worked out from the games he has played. Nothing else in the
 * save changes.
 */
export function migrateSave(save: RebuildSave, pack: RebuildPack): RebuildSave {
  if ((save.v ?? 1) >= SAVE_VERSION) return save;
  migrateToFour(save, pack);
  if ((save.v ?? 1) < 5) seedTraits(save, { migrate: true });
  save.v = SAVE_VERSION;
  return save;
}

export const rosterOf = (save: RebuildSave, t: number) => save.players.filter((p) => p.t === t);

export const playerMap = (save: RebuildSave) => new Map(save.players.map((p) => [p.id, p]));

export function depthOf(save: RebuildSave, t: number): DepthChart {
  return cleanDepth(save.depth[t], rosterOf(save, t));
}

const SUM_KEYS: StatKey[] = ["gp", "pc", "pa", "py", "ptd", "int", "sk", "sky", "ra", "ry", "rtd", "fum", "tg", "rc", "wy", "wtd", "tk", "tfl", "sks", "dint", "pd", "ff", "dtd", "fgm", "fga", "xpm", "xpa", "pn", "pny", "pi20"];
const MAX_KEYS: StatKey[] = ["rl", "wl", "fgl"];

export function addLine(into: StatLine, line: StatLine) {
  for (const k of SUM_KEYS) {
    const v = line[k];
    if (v) (into[k] as number) = ((into[k] as number | undefined) ?? 0) + v;
  }
  for (const k of MAX_KEYS) {
    const v = line[k];
    if (v != null && (into[k] == null || (into[k] as number) < v)) (into[k] as number) = v;
  }
}

export const isUserGame = (save: RebuildSave, g: ScheduledGame) => g.h === save.team || g.a === save.team;

/** The seed for blocked kicks, where this save has them: the same whether the game is simmed or played. */
export const blocksIn = (save: Pick<RebuildSave, "blk" | "seed">, g: Pick<ScheduledGame, "id">): { blocks?: number } => (save.blk ? { blocks: mixSeed(save.seed, `${g.id}:blocks`) } : {});

/** Simulate one scheduled game and write its result into the save. */
export function playGame(save: RebuildSave, g: ScheduledGame): GameResult {
  const home = gameLineup(save, g.h);
  const away = gameLineup(save, g.a);
  const rng = makeRng(mixSeed(save.seed, g.id));
  const keepPlays = isUserGame(save, g);
  const c0 = save.staff ? sideCtx(save, g.h) : undefined;
  const c1 = save.staff ? sideCtx(save, g.a) : undefined;
  const res = simGame(home, away, rng, { keepPlays, playoff: !!g.po, neutral: g.po === 4, ctx: c0 && c1 ? [c0, c1] : undefined, ...blocksIn(save, g) });
  applyResult(save, g, res, home, away);
  return res;
}

/** Write a finished game into the save: score, stats, box score, plays, injuries, records. */
export function applyResult(save: RebuildSave, g: ScheduledGame, res: GameResult, home: Lineup, away: Lineup) {
  const keepPlays = isUserGame(save, g);
  g.hs = res.hs;
  g.as = res.as;
  if (res.ot) g.ot = true;
  // Everyone who suited up as a starter gets a game played.
  const appeared = new Set<string>([...home.rating.keys(), ...away.rating.keys(), ...Object.keys(res.players)]);
  // Season stats are regular season only (like the NFL's); playoff games count separately.
  const into = g.po ? (save.post ??= {}) : save.stats;
  for (const id of appeared) {
    const line = { ...(res.players[id] ?? {}), gp: 1 };
    addLine((into[id] ??= {}), line);
  }
  save.box[g.id] = { team: res.team, players: res.players, side: res.side };
  if (keepPlays && res.plays) save.plays[g.id] = res.plays;
  if (save.dead) {
    const byIdMap = playerMap(save);
    rollInjuries(save, g.id, [...appeared].map((id) => byIdMap.get(id)).filter((p): p is Player => !!p && p.t >= 0));
  }
  if (save.records) checkGameRecords(save, res.players);
  if (save.news) gameNews(save, g, res);
  developGame(save, res, home, away);
}

/** Before a week's games (once per week): waiver claims settle, AI teams tidy rosters and sometimes deal, holdouts and requests move. */
export function beginWeek(save: RebuildSave) {
  if (save.prepWeek === `${save.season}:${save.week}`) return;
  save.prepWeek = `${save.season}:${save.week}`;
  if (!save.dead) return;
  processWaivers(save);
  aiTrades(save);
  aiRosterUpkeep(save);
  if (assists(save, "roster")) assistRoster(save);
  else if (assists(save, "depth")) assistDepth(save);
  if (save.job) {
    holdoutWeek(save);
    tradeRequests(save);
  }
}

export const gamesInWeek = (save: RebuildSave, week: number) => save.schedule.filter((g) => g.week === week);

export const isPlayed = (g: ScheduledGame) => g.hs != null && g.as != null;

/** Simulate every unplayed game of the current week, then move the calendar on. */
export function simWeek(save: RebuildSave): ScheduledGame[] {
  const run = weekSteps(save);
  let r = run.next();
  while (!r.done) r = run.next();
  return r.value;
}

/** The same week with a stop after each game, for a screen that has to go on painting. */
export function* weekSteps(save: RebuildSave): Generator<void, ScheduledGame[]> {
  if (save.week >= SEASON_OVER) return [];
  const week = save.week;
  const office = !!save.dead;
  // A play-called game left unfinished is finished by the coordinators first.
  if (save.call) finishCall(save);
  beginWeek(save);
  yield;
  const games = gamesInWeek(save, week).filter((g) => !isPlayed(g));
  for (const g of games) {
    playGame(save, g);
    yield;
  }
  if (office) healWeek(save, week);
  // Players who just healed go straight back into the assistant's lineup.
  if (assists(save, "depth")) assistDepth(save);
  if (save.scout) earnScouting(save);
  if (save.scout && assists(save, "scout")) assistScout(save);
  if (save.awards) weeklyAwards(save, week);
  if (save.plan) planTrust(save);
  if (save.records) checkRunningRecords(save);
  yield;
  developAfterWeek(save, week);
  yield;
  if (save.news) {
    txNews(save);
    injuryNews(save, week);
  }
  advanceCalendar(save);
  save.updated = Date.now();
  return games;
}

/** Move to the next week, building the next playoff round when a round ends. */
export function advanceCalendar(save: RebuildSave) {
  while (save.week < SEASON_OVER && gamesInWeek(save, save.week).every(isPlayed)) {
    if (save.week === 18) {
      buildPlayoffRound(save, WILD_CARD);
      save.week = WILD_CARD;
      continue;
    }
    if (save.week >= WILD_CARD && save.week < SUPER_BOWL) {
      buildPlayoffRound(save, save.week + 1);
      save.week++;
      continue;
    }
    if (save.week === SUPER_BOWL) {
      const sb = gamesInWeek(save, SUPER_BOWL)[0];
      if (sb) save.champion = winnerOf(sb) ?? sb.h;
      save.week = SEASON_OVER;
      return;
    }
    save.week++;
  }
}

export function winnerOf(g: ScheduledGame): number | null {
  if (!isPlayed(g)) return null;
  if ((g.hs ?? 0) > (g.as ?? 0)) return g.h;
  if ((g.as ?? 0) > (g.hs ?? 0)) return g.a;
  return null;
}

// ---------------------------------------------------------------- standings

export interface Standing {
  t: number;
  w: number;
  l: number;
  ties: number;
  pf: number;
  pa: number;
  divW: number;
  divL: number;
  divT: number;
  confW: number;
  confL: number;
  confT: number;
  /** Last results, newest last ("W"/"L"/"T"). */
  form: string[];
  pct: number;
}

const pctOf = (w: number, l: number, t: number) => (w + l + t ? (w + 0.5 * t) / (w + l + t) : 0);

export function standings(save: RebuildSave): Standing[] {
  const rows: Standing[] = save.teams.map((_, t) => ({ t, w: 0, l: 0, ties: 0, pf: 0, pa: 0, divW: 0, divL: 0, divT: 0, confW: 0, confL: 0, confT: 0, form: [], pct: 0 }));
  const regular = save.schedule.filter((g) => !g.po && isPlayed(g)).sort((a, b) => a.week - b.week);
  for (const g of regular) {
    const h = rows[g.h] as Standing;
    const a = rows[g.a] as Standing;
    const hs = g.hs ?? 0;
    const as = g.as ?? 0;
    h.pf += hs;
    h.pa += as;
    a.pf += as;
    a.pa += hs;
    const th = save.teams[g.h] as Team;
    const ta = save.teams[g.a] as Team;
    const sameConf = th.conf === ta.conf;
    const sameDiv = sameConf && th.div === ta.div;
    const res = hs > as ? 1 : hs < as ? -1 : 0;
    for (const [row, r] of [[h, res], [a, -res]] as [Standing, number][]) {
      if (r > 0) {
        row.w++;
        row.form.push("W");
        if (sameConf) row.confW++;
        if (sameDiv) row.divW++;
      } else if (r < 0) {
        row.l++;
        row.form.push("L");
        if (sameConf) row.confL++;
        if (sameDiv) row.divL++;
      } else {
        row.ties++;
        row.form.push("T");
        if (sameConf) row.confT++;
        if (sameDiv) row.divT++;
      }
    }
  }
  for (const r of rows) r.pct = pctOf(r.w, r.l, r.ties);
  return rows;
}

/** Head-to-head win pct of `t` against the other teams in `group` (null if they never met). */
function h2h(save: RebuildSave, t: number, group: number[]): number | null {
  let w = 0;
  let l = 0;
  let ties = 0;
  for (const g of save.schedule) {
    if (g.po || !isPlayed(g)) continue;
    const opp = g.h === t ? g.a : g.a === t ? g.h : -1;
    if (opp < 0 || !group.includes(opp)) continue;
    const mine = g.h === t ? (g.hs ?? 0) : (g.as ?? 0);
    const theirs = g.h === t ? (g.as ?? 0) : (g.hs ?? 0);
    if (mine > theirs) w++;
    else if (mine < theirs) l++;
    else ties++;
  }
  return w + l + ties ? pctOf(w, l, ties) : null;
}

/**
 * Order teams the NFL way (simplified): record, head-to-head among the tied
 * teams, division record (same division), conference record, point
 * differential, then a seeded coin flip so the order never changes on reload.
 */
export function rankTeams(save: RebuildSave, rows: Standing[], teams: number[]): number[] {
  const byT = new Map(rows.map((r) => [r.t, r]));
  const sorted = [...teams].sort((a, b) => (byT.get(b)?.pct ?? 0) - (byT.get(a)?.pct ?? 0));
  const out: number[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i + 1;
    const pct = byT.get(sorted[i] as number)?.pct ?? 0;
    while (j < sorted.length && Math.abs((byT.get(sorted[j] as number)?.pct ?? 0) - pct) < 1e-9) j++;
    const tied = sorted.slice(i, j);
    if (tied.length > 1) {
      const sameDiv = tied.every((t) => save.teams[t]?.div === save.teams[tied[0] as number]?.div && save.teams[t]?.conf === save.teams[tied[0] as number]?.conf);
      const key = (t: number): number[] => {
        const r = byT.get(t) as Standing;
        return [h2h(save, t, tied.filter((x) => x !== t)) ?? 0.5, sameDiv ? pctOf(r.divW, r.divL, r.divT) : 0, pctOf(r.confW, r.confL, r.confT), r.pf - r.pa, mixSeed(save.seed, `coin:${t}`) / 4294967296];
      };
      tied.sort((a, b) => {
        const ka = key(a);
        const kb = key(b);
        for (let k = 0; k < ka.length; k++) {
          const d = (kb[k] as number) - (ka[k] as number);
          if (Math.abs(d) > 1e-9) return d;
        }
        return 0;
      });
    }
    out.push(...tied);
    i = j;
  }
  return out;
}

export interface DivisionTable {
  conf: "AFC" | "NFC";
  div: string;
  teams: Standing[];
}

export function divisionTables(save: RebuildSave): DivisionTable[] {
  const rows = standings(save);
  const out: DivisionTable[] = [];
  for (const conf of ["AFC", "NFC"] as const) {
    for (const div of ["East", "North", "South", "West"]) {
      const ids = save.teams.map((t, i) => ({ t, i })).filter((x) => x.t.conf === conf && x.t.div === div).map((x) => x.i);
      out.push({ conf, div, teams: rankTeams(save, rows, ids).map((t) => rows[t] as Standing) });
    }
  }
  return out;
}

/** Seven playoff seeds per conference: four division winners, then three wild cards. */
export function playoffSeeds(save: RebuildSave): Record<"AFC" | "NFC", number[]> {
  const rows = standings(save);
  const tables = divisionTables(save);
  const out = { AFC: [] as number[], NFC: [] as number[] };
  for (const conf of ["AFC", "NFC"] as const) {
    const winners = tables.filter((d) => d.conf === conf).map((d) => d.teams[0]?.t as number);
    const rankedWinners = rankTeams(save, rows, winners);
    const rest = save.teams.map((t, i) => ({ t, i })).filter((x) => x.t.conf === conf && !winners.includes(x.i)).map((x) => x.i);
    const wild = rankTeams(save, rows, rest).slice(0, 3);
    out[conf] = [...rankedWinners, ...wild];
  }
  return out;
}

/** Saved seeds once the regular season is over (so later standings changes can't move them). */
function seedsAtWildCard(save: RebuildSave) {
  return playoffSeeds(save);
}

/** The first round again, from the standings as they now are: for a last week's result that came in after it was drawn. Nothing once it is under way. */
export function redoWildCard(save: RebuildSave) {
  if (save.week !== WILD_CARD || gamesInWeek(save, WILD_CARD).some(isPlayed)) return;
  save.schedule = save.schedule.filter((g) => g.po !== 1);
  buildPlayoffRound(save, WILD_CARD);
}

function buildPlayoffRound(save: RebuildSave, week: number) {
  if (gamesInWeek(save, week).length) return;
  const seeds = seedsAtWildCard(save);
  const add = (h: number, a: number, po: number, conf: string, n: number) =>
    save.schedule.push({ id: `${save.season}_P${po}_${conf}${n}`, week, h, a, po });
  if (week === WILD_CARD) {
    for (const conf of ["AFC", "NFC"] as const) {
      const s = seeds[conf];
      const pairs: [number, number][] = [[1, 6], [2, 5], [3, 4]];
      pairs.forEach(([hi, lo], n) => add(s[hi] as number, s[lo] as number, 1, conf, n));
    }
    return;
  }
  const alive = (conf: "AFC" | "NFC") => {
    const s = seeds[conf];
    const lost = new Set<number>();
    for (const g of save.schedule) {
      if (!g.po || !isPlayed(g)) continue;
      const w = winnerOf(g);
      lost.add(w === g.h ? g.a : g.h);
    }
    return s.filter((t) => !lost.has(t));
  };
  if (week === DIVISIONAL) {
    for (const conf of ["AFC", "NFC"] as const) {
      const left = alive(conf); // in seed order
      // Top seed hosts the lowest seed left; the other two play each other.
      add(left[0] as number, left[3] as number, 2, conf, 0);
      add(left[1] as number, left[2] as number, 2, conf, 1);
    }
    return;
  }
  if (week === CONFERENCE) {
    for (const conf of ["AFC", "NFC"] as const) {
      const left = alive(conf);
      add(left[0] as number, left[1] as number, 3, conf, 0);
    }
    return;
  }
  if (week === SUPER_BOWL) {
    const afc = alive("AFC")[0] as number;
    const nfc = alive("NFC")[0] as number;
    // Home team alternates by year (it's a neutral site either way).
    const afcHome = save.season % 2 === 0;
    add(afcHome ? afc : nfc, afcHome ? nfc : afc, 4, "SB", 0);
  }
}

export const ROUND_NAME: Record<number, string> = { 1: "Wild Card", 2: "Divisional", 3: "Conference Championship", 4: "Super Bowl" };

export function weekLabel(week: number): string {
  if (week <= 0) return "Offseason";
  if (week <= 18) return `Week ${week}`;
  if (week === WILD_CARD) return "Wild Card";
  if (week === DIVISIONAL) return "Divisional round";
  if (week === CONFERENCE) return "Conference championships";
  if (week === SUPER_BOWL) return "Super Bowl";
  return "Season over";
}

/** The user's next unplayed game (or null between seasons / when eliminated). */
export function nextGame(save: RebuildSave): ScheduledGame | null {
  return save.schedule.filter((g) => isUserGame(save, g) && !isPlayed(g)).sort((a, b) => a.week - b.week)[0] ?? null;
}

/** League leaders for a stat (regular season). */
export function leaders(save: RebuildSave, key: StatKey, n = 10, filter?: (p: Player) => boolean): { p: Player; v: number }[] {
  const byId = playerMap(save);
  const out: { p: Player; v: number }[] = [];
  for (const [id, line] of Object.entries(save.stats)) {
    const v = line[key];
    const p = byId.get(id);
    if (!v || !p || (filter && !filter(p))) continue;
    out.push({ p, v });
  }
  return out.sort((a, b) => b.v - a.v).slice(0, n);
}

/** Team strength summary used on team select and the hub. */
export function teamOverall(save: RebuildSave, t: number, roster = rosterOf(save, t)): { off: number; def: number; ovr: number } {
  const l = lineupFrom(cleanDepth(save.depth[t], roster), roster);
  const r = (p: Player | undefined) => (p ? (l.rating.get(p.id) ?? p.ovr) : 50);
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const off = 0.3 * r(l.QB) + 0.08 * r(l.RB[0]) + 0.27 * avg(l.WR.slice(0, 3).map(r)) + 0.08 * r(l.TE[0]) + 0.27 * avg([...l.OT, ...l.IOL].map(r));
  const def = 0.3 * avg([...l.EDGE, ...l.IDL].map(r)) + 0.2 * avg(l.LB.map(r)) + 0.35 * avg(l.CB.map(r)) + 0.15 * avg(l.S.map(r));
  // New overalls count more players honestly, so twenty starters average closer together: spread from 70 so the
  // best teams read about 89 and the worst about 70.
  const k = (x: number) => Math.round(save.ratings === 2 ? Math.max(40, Math.min(99, 70 + (x - 70) * 1.27)) : x);
  return { off: k(off), def: k(def), ovr: k(0.53 * off + 0.47 * def) };
}

/** Average age of the 22 starters (team select "roster age"). */
export function starterAge(save: RebuildSave, t: number): number {
  const l = lineupFrom(depthOf(save, t), rosterOf(save, t));
  const starters = [l.QB, l.RB[0], ...l.WR.slice(0, 3), l.TE[0], ...l.OT, ...l.IOL, ...l.EDGE, ...l.IDL, ...l.LB, ...l.CB, ...l.S].filter((p): p is Player => !!p);
  return starters.reduce((t2, p) => t2 + p.age, 0) / Math.max(1, starters.length);
}

/**
 * Rebuild difficulty 1–5 for team select: weak, old rosters are the hardest to
 * turn around. (Cap space joins this in Phase 2.)
 */
export function rebuildDifficulty(save: RebuildSave, t: number): number {
  const { ovr } = teamOverall(save, t);
  const age = starterAge(save, t);
  // The average team reads about 80 on the new overalls (84 on the old).
  const score = (save.ratings === 2 ? (80 - ovr) * 0.28 : (84 - ovr) * 0.35) + (age - 26.5) * 0.6;
  return Math.max(1, Math.min(5, Math.round(2.5 + score)));
}
