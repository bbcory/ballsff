/**
 * Becoming a Baller: the career after a Build-a-Baller build. The build's
 * skills decide the draft slot; the team that drafts you is a real team from
 * that year; every season sims against the real league with your real
 * teammates; when a contract ends, teams make offers and you pick one; then
 * you retire with a Hall of Fame verdict. Pure and seeded: the same build,
 * class and actions always replay to the same career.
 *
 * Variety (Nov 2026): a hidden potential rolled at the draft (shown as a scout
 * grade), safe/push training rolls, natural summer growth, injuries (some with
 * lasting losses), one offseason event with a choice, trades (forced, rumored
 * or requested), offers that differ by type with incentives and counters, award
 * races against the real players of that season, and a season story (signature
 * games, milestones, real players passed on the career list).
 */
import { makeRng, mixSeed, type Rng } from "../rng";
import { player as packPlayer, row as packRow, rowStat, teamOf, teamSeason, isLiveTs, type PackIndex } from "../pack";
import { AWARDS, IMPACT, builderVersion, finishBuild, nearest, overallFrom, replayBuild, rowSkills, seasonLine, skillCache, skillRating, skillWeights, type BuilderAction, type BuilderConfig, type BuilderVersion } from "../builder";
import { actualMargin, phi } from "../strength";
import { SPORT_GAMES, seasonLabel, type GameSport } from "../sports";

export class CareerError extends Error {}

/** Sports with a pro draft and a pro league in the data. */
export const CAREER_SPORTS: readonly GameSport[] = ["nba", "wnba", "nfl", "mlb", "nhl"];
export function careerSport(sport: GameSport): boolean {
  return CAREER_SPORTS.includes(sport);
}

interface SportRules {
  startAge: number;
  peak: number;
  /** Decline per year past peak + 2. */
  fade: number;
  rookieYears: number;
  draftRounds: number;
  maxAge: number;
  rookieAward: string;
  finalsMvp: string;
  /** League salary cap (or a typical payroll) in its first data year and yearly growth, for contract flavor. */
  cap: { year: number; amount: number; growth: number };
}

const RULES: Record<string, SportRules> = {
  nba: { startAge: 20, peak: 27, fade: 0.06, rookieYears: 4, draftRounds: 2, maxAge: 40, rookieAward: "Rookie of the Year", finalsMvp: "Finals MVP", cap: { year: 2002, amount: 42.5e6, growth: 0.055 } },
  wnba: { startAge: 22, peak: 28, fade: 0.06, rookieYears: 3, draftRounds: 3, maxAge: 40, rookieAward: "Rookie of the Year", finalsMvp: "Finals MVP", cap: { year: 2003, amount: 0.62e6, growth: 0.045 } },
  nfl: { startAge: 22, peak: 27, fade: 0.06, rookieYears: 4, draftRounds: 7, maxAge: 40, rookieAward: "Offensive Rookie of the Year", finalsMvp: "Super Bowl MVP", cap: { year: 1999, amount: 57e6, growth: 0.06 } },
  mlb: { startAge: 22, peak: 28, fade: 0.055, rookieYears: 6, draftRounds: 10, maxAge: 41, rookieAward: "Rookie of the Year", finalsMvp: "World Series MVP", cap: { year: 1901, amount: 2e5, growth: 0.055 } },
  nhl: { startAge: 19, peak: 27, fade: 0.06, rookieYears: 3, draftRounds: 7, maxAge: 41, rookieAward: "Calder Trophy", finalsMvp: "Conn Smythe", cap: { year: 2010, amount: 59.4e6, growth: 0.035 } },
};

function rules(sport: GameSport, version: string): SportRules {
  const base = RULES[sport] ?? RULES["nba"]!;
  // Backs and quarterbacks age differently from the league average.
  if (sport === "nfl" && version === "rb") return { ...base, peak: 25, fade: 0.08, maxAge: 34 };
  if (sport === "nfl" && version === "qb") return { ...base, peak: 29, fade: 0.035, maxAge: 43 };
  return base;
}

// ---------------------------------------------------------------- shapes

export interface CareerConfig {
  sport: GameSport;
  version: string;
  /** The finished Build-a-Baller run this career starts from. */
  build: { config: BuilderConfig; actions: BuilderAction[] };
  /** Your rookie season (the stored season number: NBA/NHL the year it ended). */
  rookieSeason: number;
  name: string;
  number: string;
  seed: number;
}

export type TrainMode = "safe" | "push";

export type CareerAction =
  | { t: "sim" }
  | { t: "train"; skill: string; mode?: TrainMode }
  | { t: "sign"; team: number; years: number }
  | { t: "retire" }
  | { t: "event"; choice: string }
  | { t: "requestTrade" }
  | { t: "tradeTo"; team: number }
  | { t: "counter"; team: number };

export interface OffseasonEvent {
  id: string;
  title: string;
  text: string;
  choices: Array<{ key: string; label: string; detail: string }>;
  /** Event data the choice needs (legend's skill, extension terms…). */
  data: Record<string, number | string>;
}

export interface Injury {
  season: number;
  label: string;
  missed: number;
  /** "−3 Motor" when it cost skill for good. */
  lasting: string | null;
}

export interface Incentive {
  award: string;
  label: string;
  amount: number;
}

export interface DraftPick {
  overall: number;
  round: number;
  pick: number;
  team: number;
  teamName: string;
  abbr: string;
  color: string;
  /** Real player taken there (NFL only, where the data has draft picks). */
  name?: string;
  pos?: string;
  you?: boolean;
}

export interface DraftResult {
  year: number;
  label: string;
  undrafted: boolean;
  overall: number;
  round: number;
  pick: number;
  team: number;
  /** A few picks either side of yours, in order. */
  board: DraftPick[];
  /** Your build overall going in. */
  rating: number;
}

export interface SeasonRecord {
  n: number;
  season: number;
  label: string;
  age: number;
  team: number;
  teamName: string;
  abbr: string;
  color: string;
  /** Beyond the last real season the league repeats its last real teams. */
  projected: boolean;
  rating: number;
  line: Array<{ label: string; value: string }>;
  games: number;
  wins: number;
  losses: number;
  playoffs: boolean;
  /** "Lost in the Conference finals", "Won the NBA Finals", "Missed the playoffs". */
  result: string;
  champion: boolean;
  awards: string[];
  /** Season story: award races, signature game, milestones, injuries, bonuses. */
  notes: string[];
  /** "Missed 23 games (hamstring strain)". */
  injury: string | null;
  /** Share of the season you played (0–1). */
  share: number;
}

export interface Offer {
  team: number;
  teamName: string;
  abbr: string;
  color: string;
  lastRecord: string;
  /** Projected wins next season with you. */
  projWins: number;
  role: string;
  maxYears: number;
  salary: number;
  current: boolean;
  /** What kind of deal: your team, a contender (less money), a max offer from a team building around you, or a role deal. */
  kind: "home" | "contender" | "max" | "role";
  pitch: string;
  incentive: Incentive | null;
  countered: boolean;
}

export type Phase = "season" | "offseason" | "freeAgency" | "retired";

export interface CareerState {
  config: CareerConfig;
  version: BuilderVersion;
  /** Built percentiles (0–1) per skill, plus training on top. */
  base: number[];
  trained: number[];
  buildOverall: number;
  draft: DraftResult;
  team: number;
  contractLeft: number;
  contractYears: number;
  salary: number;
  season: number;
  age: number;
  seasons: SeasonRecord[];
  phase: Phase;
  /** Set during free agency. */
  offers: Offer[];
  /** Trained skill this offseason (training comes before free agency). */
  trainedThisOffseason: string | null;
  retiredReason: string | null;
  teamsPlayedFor: number[];
  /** Salary earned so far (flavor). */
  earned: number;
  /** Hidden development potential (z-score), rolled at the draft. */
  potential: number;
  /** What the scouts said on draft night. */
  scoutGrade: string;
  /** Permanent skill lost to injuries (percentile points). */
  loss: number[];
  injuries: Injury[];
  /** This offseason's event, until answered. */
  event: OffseasonEvent | null;
  /** What happened this offseason (shown until the next season is played). */
  news: string[];
  /** Destinations after a trade request is granted (pick one). */
  tradeOffers: Offer[];
  tradeAsked: boolean;
  /** Traded this offseason already. */
  tradedThisOffseason: boolean;
  /** Trained with a legend instead of your own plan. */
  skipTraining: boolean;
  /** Multiplier on this offseason's training. */
  trainBoost: number;
  /** Games lost at the start of next season (rehab, holdout). */
  carry: { label: string; share: number } | null;
  /** Extra injury chance next season. */
  injuryRisk: number;
  incentive: Incentive | null;
  legacyBonus: number;
  /** Best single game of the headline stat so far. */
  bestGame: number;
  /** Career total of the headline counting stat. */
  careerStat: number;
  trades: number;
}

// ---------------------------------------------------------------- league helpers

function seasonTs(index: PackIndex, season: number): number[] {
  return index.tsBySeason.get(season) ?? [];
}

/** The real seasons this career can use, and the one projected seasons copy. */
function realSeason(index: PackIndex, season: number): { season: number; projected: boolean } {
  if (season <= index.lastFull && seasonTs(index, season).length) return { season, projected: false };
  return { season: index.lastFull, projected: true };
}

/** A franchise's team-season in a season, falling back to its last one before it. */
function franchiseTs(index: PackIndex, team: number, season: number): number {
  const exact = index.tsByKey.get(`${team}-${season}`);
  if (exact !== undefined) return exact;
  const list = (index.tsByTeam[team] ?? []).filter((ts) => teamSeason(index, ts).s <= season);
  return list.length ? list[list.length - 1]! : (index.tsByTeam[team]?.[0] ?? 0);
}

function franchisesIn(index: PackIndex, season: number): number[] {
  return [...new Set(seasonTs(index, season).map((ts) => teamSeason(index, ts).t))];
}

function teamInfo(index: PackIndex, team: number, season: number) {
  const ts = franchiseTs(index, team, season);
  const t = teamSeason(index, ts);
  const f = teamOf(index, ts);
  return { ts, name: t.n, abbr: t.a, color: f.c, record: `${t.w}-${t.l}${t.d ? `-${t.d}` : ""}` };
}

const winPct = (w: number, l: number) => (w + l > 0 ? w / (w + l) : 0.5);

function seriesWin(p: number, best: number): number {
  if (best <= 1) return p;
  const need = Math.ceil(best / 2);
  // Probability of reaching `need` wins before the opponent does.
  let total = 0;
  for (let losses = 0; losses < need; losses++) {
    total += comb(need - 1 + losses, losses) * p ** need * (1 - p) ** losses;
  }
  return total;
}

function comb(n: number, k: number): number {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}

function clamp(x: number, a: number, b: number) {
  return Math.max(a, Math.min(b, x));
}

// ---------------------------------------------------------------- player math

function ageFactor(r: SportRules, age: number): number {
  if (age < r.peak) return 0.82 + 0.18 * Math.pow(clamp((age - r.startAge) / Math.max(1, r.peak - r.startAge), 0, 1), 0.8);
  if (age <= r.peak + 2) return 1;
  const past = age - r.peak - 2;
  return Math.max(0.5, 1 - r.fade * past - (age > 33 ? 0.03 * (age - 33) : 0));
}

function effective(state: Pick<CareerState, "base" | "trained"> & { loss?: number[] }): number[] {
  return state.base.map((b, k) => clamp(b + (state.trained[k] ?? 0) - (state.loss?.[k] ?? 0), 0, 0.995));
}

/** Your overall right now (build + training, before age). */
export function currentOverall(index: PackIndex, state: CareerState, values: readonly number[]): number {
  return overallFrom(skillWeights(index, state.version, values), effective(state));
}

/** What a season at this age would rate right now (header number). */
export function nextSeasonRating(index: PackIndex, state: CareerState, values: readonly number[]): number {
  const r = rules(state.config.sport, state.config.version);
  return seasonRating(currentOverall(index, state, values), ageFactor(r, state.age));
}

/** Base training gain at an age (percentile points), before potential and the roll. */
function baseGain(age: number): number {
  return age < 24 ? 0.06 : age < 27 ? 0.04 : age < 30 ? 0.02 : 0.008;
}

/** How potential scales growth: an A+ grows almost twice as fast as a C. */
export function potentialMult(z: number): number {
  return clamp(1 + 0.38 * z, 0.35, 1.85);
}

const GRADES: Array<[number, string]> = [
  [1.5, "A+"],
  [1.0, "A"],
  [0.6, "A-"],
  [0.25, "B+"],
  [-0.1, "B"],
  [-0.45, "B-"],
  [-0.8, "C+"],
  [-1.2, "C"],
  [-99, "D"],
];
export function gradeOf(z: number): string {
  return GRADES.find(([min]) => z >= min)![1];
}

/** True potential shows after this many seasons (or at retirement). */
export const REVEAL_AFTER = 3;
export function potentialShown(state: CareerState): { label: string; grade: string; revealed: boolean } {
  const revealed = state.seasons.length >= REVEAL_AFTER || state.phase === "retired";
  return revealed ? { label: "Potential", grade: gradeOf(state.potential), revealed } : { label: "Scouts", grade: state.scoutGrade, revealed };
}

/** What this offseason's training can add, in 1–99 points: safe = sure, push = range. */
export function trainingPreview(state: CareerState): { safe: number; low: number; high: number } {
  // The player sees the scouts' read of his potential until it's revealed.
  const z = potentialShown(state).revealed ? state.potential : (GRADES.find(([, g]) => g === state.scoutGrade)?.[0] ?? 0) + 0.2;
  const g = baseGain(state.age) * potentialMult(z) * state.trainBoost * 98;
  return { safe: Math.max(0, Math.round(g * 0.6)), low: 0, high: Math.max(1, Math.round(g * 2)) };
}

/** Kept for older callers: the safe gain at an age with average potential. */
export function trainingGain(age: number): number {
  return Math.round(baseGain(age) * 0.6 * 98);
}

/** Season rating: overall shaped by age, like the quick career. */
function seasonRating(ovr: number, factor: number): number {
  return clamp(Math.round(ovr + (factor - 1) * 40), 40, 99);
}

function impactKind(v: BuilderVersion): keyof typeof IMPACT {
  return v.key === "qb" || v.key === "baller" ? "lead" : v.key === "ace" ? "ace" : "role";
}

function impact(sport: GameSport, v: BuilderVersion, rating: number): number {
  // Relative to the starter he replaces (about a 75), and toned down: the real team already had someone in that spot.
  return ((rating - 75) / 24) * SPORT_GAMES[sport].sigma * IMPACT[impactKind(v)] * 0.6;
}

export function salaryFor(sport: GameSport, season: number, rating: number): number {
  const c = (RULES[sport] ?? RULES["nba"]!).cap;
  const cap = c.amount * Math.pow(1 + c.growth, Math.max(0, season - c.year));
  const share = rating >= 95 ? 0.35 : rating >= 90 ? 0.3 : rating >= 85 ? 0.24 : rating >= 80 ? 0.17 : rating >= 75 ? 0.1 : rating >= 70 ? 0.05 : 0.02;
  return Math.round(cap * share);
}

export function money(n: number): string {
  if (n >= 1e6) return `$${(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)}M`;
  if (n >= 1e3) return `$${Math.round(n / 1e3)}K`;
  return `$${n}`;
}

function roleFor(rating: number): string {
  return rating >= 90 ? "Franchise star" : rating >= 82 ? "Star starter" : rating >= 75 ? "Starter" : rating >= 68 ? "Sixth man" : "Bench";
}

// ---------------------------------------------------------------- draft

/** Where an overall goes, in rounds (0 = first pick, 1 = end of round one), before noise. NBA scale; longer drafts stretch it. */
const SLOT_CURVE: Array<[number, number]> = [
  [99, 0],
  [95, 0.03],
  [90, 0.15],
  [85, 0.4],
  [80, 0.7],
  [75, 1.0],
  [70, 1.6],
  [66, 2.05],
  [40, 4],
];

export function draftPosition(ovr: number): number {
  for (let i = 1; i < SLOT_CURVE.length; i++) {
    const [hiO, hiP] = SLOT_CURVE[i - 1]!;
    const [loO, loP] = SLOT_CURVE[i]!;
    if (ovr >= loO) return hiP + ((hiO - ovr) / (hiO - loO)) * (loP - hiP);
  }
  return 4;
}

export function draftYearOf(sport: GameSport, rookieSeason: number): number {
  return SPORT_GAMES[sport].splitYear ? rookieSeason - 1 : rookieSeason;
}

function runDraft(index: PackIndex, cfg: CareerConfig, rating: number, rng: Rng): DraftResult {
  const r = rules(cfg.sport, cfg.version);
  const prev = cfg.rookieSeason - 1;
  const orderSeason = seasonTs(index, prev).length ? prev : realSeason(index, cfg.rookieSeason).season;
  const order = seasonTs(index, orderSeason)
    .map((ts) => teamSeason(index, ts))
    .sort((a, b) => winPct(a.w, a.l) - winPct(b.w, b.l) || a.pf - a.pa - (b.pf - b.pa))
    .map((t) => t.t);
  const teams = Math.max(1, order.length);
  // Round one reads the same in every sport; longer drafts stretch only the later rounds.
  const raw = Math.max(0, draftPosition(rating) + rng.normal() * 0.06);
  const pos = raw <= 1 ? raw : 1 + (raw - 1) * (r.draftRounds - 1);
  const year = draftYearOf(cfg.sport, cfg.rookieSeason);
  const label = `${year} ${SPORT_GAMES[cfg.sport].label} Draft`;
  const undrafted = pos >= r.draftRounds;
  const overall = undrafted ? teams * r.draftRounds + 1 : Math.min(teams * r.draftRounds, Math.floor(pos * teams) + 1);
  const round = undrafted ? r.draftRounds + 1 : Math.ceil(overall / teams);
  const pick = undrafted ? 0 : overall - (round - 1) * teams;
  // Undrafted: a camp deal with one of the weaker teams.
  const team = undrafted ? (order[rng.int(Math.max(1, Math.ceil(teams / 2)))] ?? order[0]!) : order[pick - 1]!;

  // Real draft names where the data has them (NFL).
  const real = new Map<number, { name: string; pos: string }>();
  if (cfg.sport === "nfl") {
    index.pack.players.forEach((p) => {
      if (p.dy === year && p.dr > 0 && p.dp > 0) real.set(p.dp, { name: p.n, pos: p.p });
    });
  }
  const board: DraftPick[] = [];
  const from = Math.max(1, overall - 3);
  const to = Math.min(teams * r.draftRounds, overall + 3);
  if (!undrafted) {
    for (let o = from; o <= to; o++) {
      const rd = Math.ceil(o / teams);
      const pk = o - (rd - 1) * teams;
      const tm = order[pk - 1] ?? order[0]!;
      const info = teamInfo(index, tm, orderSeason + 1 <= index.lastFull ? orderSeason + 1 : orderSeason);
      // Players at and after your pick slide one spot down.
      const realPick = o < overall ? real.get(o) : o > overall ? real.get(o - 1) : undefined;
      board.push({
        overall: o,
        round: rd,
        pick: pk,
        team: tm,
        teamName: info.name,
        abbr: info.abbr,
        color: info.color,
        ...(realPick ? { name: realPick.name, pos: realPick.pos } : {}),
        ...(o === overall ? { you: true } : {}),
      });
    }
  }
  return { year, label, undrafted, overall, round, pick, team, board, rating };
}

// ---------------------------------------------------------------- headline stat, races, story

interface HeadStat {
  col: string;
  label: string;
  /** Basketball's headline is per game. */
  perGame: boolean;
  /** Career milestone step. */
  step: number;
}

function headStat(v: BuilderVersion): HeadStat {
  const family = SPORT_GAMES[v.sport].family;
  if (family === "hoops") return { col: "pts", label: "points", perGame: true, step: 5000 };
  if (family === "hockey") return { col: "g", label: "goals", perGame: false, step: 100 };
  if (v.key === "slugger") return { col: "hr", label: "home runs", perGame: false, step: 100 };
  if (v.key === "ace") return { col: "pso", label: "strikeouts", perGame: false, step: 500 };
  if (v.key === "qb") return { col: "pyd", label: "passing yards", perGame: false, step: 10000 };
  if (v.key === "rb") return { col: "ryd", label: "rushing yards", perGame: false, step: 2500 };
  return { col: "wyd", label: "receiving yards", perGame: false, step: 2500 };
}

function rowHead(index: PackIndex, v: BuilderVersion, i: number): number {
  const r = packRow(index, i);
  const h = headStat(v);
  return h.perGame ? rowStat(r, h.col) / Math.max(1, rowStat(r, "gp")) : rowStat(r, h.col);
}

const fmtNum = (n: number, perGame = false) => (perGame ? n.toFixed(1) : Math.round(n).toLocaleString("en-US"));

export function ordinal(n: number): string {
  return `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
}

interface Candidate {
  p: number;
  name: string;
  ovr: number;
  pct: number;
  mvp: boolean;
  head: number;
}

const candCache = new WeakMap<PackIndex, Map<string, Candidate[]>>();

/** The real players of a season who fit this player type, rated on the same 40–99 scale as you. */
function candidates(index: PackIndex, v: BuilderVersion, season: number, values: readonly number[]): Candidate[] {
  let m = candCache.get(index);
  if (!m) {
    m = new Map();
    candCache.set(index, m);
  }
  const key = `${v.key}-${season}`;
  const hit = m.get(key);
  if (hit) return hit;
  const weights = skillWeights(index, v, values);
  const best = new Map<number, Candidate>();
  for (const i of skillCache(index, v).pool) {
    const r = packRow(index, i);
    const t = teamSeason(index, r.ts);
    if (t.s !== season) continue;
    const ovr = overallFrom(weights, rowSkills(index, v, i));
    const prev = best.get(r.p);
    if (prev && prev.ovr >= ovr) continue;
    best.set(r.p, { p: r.p, name: packPlayer(index, r.p).n, ovr, pct: winPct(t.w, t.l), mvp: index.mvpKeys.has(`${season}-${r.p}`), head: rowHead(index, v, i) });
  }
  const out = [...best.values()].sort((a, b) => b.ovr - a.ovr);
  m.set(key, out);
  return out;
}

/** All-league slots per player type: [first team, second team, third tier]. */
function slots(sport: GameSport, version: string): [number, number, number] {
  if (sport === "nba" || sport === "wnba") return [5, 10, 24];
  if (sport === "nfl") return version === "qb" ? [1, 3, 4] : version === "rb" ? [2, 5, 6] : [3, 8, 9];
  if (sport === "mlb") return version === "ace" ? [3, 14, 14] : [12, 30, 30];
  if (sport === "nhl") return [6, 12, 40];
  return [5, 10, 24];
}

const careerTotals = new WeakMap<PackIndex, Map<string, Array<{ p: number; total: number }>>>();

/** Real career totals of a counting stat, most first (finished seasons in the data). */
function totalsFor(index: PackIndex, col: string): Array<{ p: number; total: number }> {
  let m = careerTotals.get(index);
  if (!m) {
    m = new Map();
    careerTotals.set(index, m);
  }
  const hit = m.get(col);
  if (hit) return hit;
  const sums = new Map<number, number>();
  for (const r of index.rows) {
    if (isLiveTs(index, r.ts)) continue;
    sums.set(r.p, (sums.get(r.p) ?? 0) + rowStat(r, col));
  }
  const out = [...sums.entries()].map(([p, total]) => ({ p, total })).filter((x) => x.total > 0).sort((a, b) => b.total - a.total);
  m.set(col, out);
  return out;
}

/** Scale counting stats in a line to the share of the season played. Rates stay. */
function scaleLine(line: Array<{ label: string; value: string }>, share: number, family: string): Array<{ label: string; value: string }> {
  if (share >= 0.999) return line;
  const rate = /%|\/|AVG|ERA|WHIP|OBP|SLG|TOI|MPG/;
  return line.map((x) => {
    if (family === "hoops" && x.label !== "GP") return x;
    if (rate.test(x.label)) return x;
    if (x.label === "W-L") {
      const [w, l] = x.value.split("-").map((n) => Number(n));
      return { ...x, value: `${Math.round((w ?? 0) * share)}-${Math.round((l ?? 0) * share)}` };
    }
    const n = Number(x.value.replace(/,/g, ""));
    if (!Number.isFinite(n)) return x;
    const scaled = n * share;
    const dec = x.value.includes(".") ? 1 : 0;
    return { ...x, value: dec ? scaled.toFixed(1) : Math.round(scaled).toLocaleString("en-US") };
  });
}

const INJURIES: Record<string, [string[], string[], string[]]> = {
  hoops: [["sprained ankle", "hamstring strain", "back spasms", "bruised knee"], ["knee sprain", "broken hand", "calf strain", "stress reaction in his foot"], ["torn ACL", "Achilles tear", "broken leg"]],
  football: [["high ankle sprain", "hamstring strain", "rib injury", "concussion"], ["MCL sprain", "broken collarbone", "turf toe", "shoulder separation"], ["torn ACL", "Achilles tear", "broken leg"]],
  baseball: [["oblique strain", "hamstring strain", "sore shoulder", "jammed wrist"], ["wrist fracture", "elbow inflammation", "knee sprain", "shoulder strain"], ["torn UCL (Tommy John)", "torn labrum", "torn ACL"]],
  hockey: [["upper-body injury", "lower-body injury", "groin strain", "concussion"], ["broken foot", "high ankle sprain", "shoulder separation", "knee sprain"], ["torn ACL", "broken leg", "torn labrum"]],
};

function injuryNames(sport: GameSport, version: string): [string[], string[], string[]] {
  const family = SPORT_GAMES[sport].family;
  const list = INJURIES[family] ?? INJURIES["hoops"]!;
  // Only pitchers tear a UCL; position players get a torn ACL instead.
  if (family === "baseball" && version !== "ace") return [list[0], list[1], list[2].filter((n) => !/UCL/.test(n))] as [string[], string[], string[]];
  return list;
}

/** Your durability skill (0–1) if the player type has one. */
function durability(state: CareerState): number {
  const k = state.version.skills.findIndex((sk) => sk.key === "iron" || sk.key === "motor");
  return k >= 0 ? (effective(state)[k] ?? 0.5) : 0.5;
}

function rollInjury(state: CareerState, rng: Rng): { label: string; miss: number; lost: Array<{ k: number; amount: number }> } | null {
  const chance = (0.09 + 0.012 * Math.max(0, state.age - 28) + state.injuryRisk) * (1.3 - 0.6 * durability(state));
  if (rng.next() >= chance) return null;
  const [minor, major, severe] = injuryNames(state.config.sport, state.config.version);
  const roll = rng.next();
  const pickSkill = () => rng.int(state.version.skills.length);
  if (roll < 0.65) return { label: rng.pick(minor), miss: 0.05 + rng.next() * 0.13, lost: [] };
  if (roll < 0.9) return { label: rng.pick(major), miss: 0.25 + rng.next() * 0.3, lost: rng.next() < 0.5 ? [{ k: pickSkill(), amount: 0.02 + rng.next() * 0.02 }] : [] };
  const lost = [{ k: pickSkill(), amount: 0.03 + rng.next() * 0.04 }];
  if (rng.next() < 0.4) lost.push({ k: pickSkill(), amount: 0.02 + rng.next() * 0.02 });
  return { label: rng.pick(severe), miss: 0.7 + rng.next() * 0.3, lost };
}

function lostText(state: CareerState, lost: Array<{ k: number; amount: number }>): string | null {
  if (!lost.length) return null;
  return lost.map((x) => `−${Math.max(1, Math.round(x.amount * 98))} ${state.version.skills[x.k]?.label ?? "skill"}`).join(", ");
}

/** A signature game from a season (stat scaled from your per-game level, real opponent). */
function signatureGame(index: PackIndex, state: CareerState, season: number, head: number, games: number, rng: Rng): { text: string; value: number } | null {
  if (games <= 0 || rng.next() > 0.75) return null;
  const opps = franchisesIn(index, season).filter((t) => t !== state.team);
  if (!opps.length) return null;
  const opp = teamInfo(index, rng.pick(opps), season).name;
  const v = state.version;
  const family = SPORT_GAMES[v.sport].family;
  const pg = headStat(v).perGame ? head : head / Math.max(1, games);
  if (family === "hoops") {
    const pts = Math.max(Math.round(pg) + 6, Math.round(pg * (1.5 + rng.next() * 0.7)));
    return { text: `Scored ${pts} against the ${opp}`, value: pts };
  }
  if (family === "hockey") {
    if (head >= 18 && rng.next() < 0.6) return { text: `Hat trick against the ${opp}`, value: 3 };
    return head >= 30 && rng.next() < 0.5 ? { text: `Four-point night against the ${opp}`, value: 2 } : { text: `Two-goal night against the ${opp}`, value: 2 };
  }
  if (v.key === "ace") {
    const k = Math.max(9, Math.round(pg * (1.6 + rng.next() * 0.5)));
    return { text: `Struck out ${k} against the ${opp}`, value: k };
  }
  if (family === "baseball") {
    const hr = head >= 25 && rng.next() < 0.45 ? 3 : 2;
    return rng.next() < 0.3 ? { text: `Walk-off homer against the ${opp}`, value: 1 } : { text: `${hr === 3 ? "Three" : "Two"} home runs against the ${opp}`, value: hr };
  }
  const yds = Math.max(Math.round(pg) + 30, Math.round(pg * (1.3 + rng.next() * 0.5)));
  const what = v.key === "qb" ? `Threw for ${yds} yards` : v.key === "rb" ? `Ran for ${yds} yards` : `Had ${yds} receiving yards`;
  return { text: `${what} against the ${opp}`, value: yds };
}

// ---------------------------------------------------------------- start & replay

export function startCareer(index: PackIndex, cfg: CareerConfig, values: readonly number[]): CareerState {
  if (!careerSport(cfg.sport)) throw new CareerError("No career mode for this sport yet.");
  const v = builderVersion(cfg.sport, cfg.version);
  if (!v) throw new CareerError("Unknown builder.");
  if (cfg.build.config.sport !== cfg.sport || cfg.build.config.version !== cfg.version) throw new CareerError("That build is for a different player type.");
  const build = replayBuild(index, cfg.build.config, cfg.build.actions);
  if (!build.done) throw new CareerError("Finish the build first.");
  const first = index.seasons[0] ?? cfg.rookieSeason;
  if (cfg.rookieSeason <= first || cfg.rookieSeason > index.lastFull + 1) throw new CareerError("That draft class isn't available.");
  const base = v.skills.map((s) => build.taken[s.key]?.pct ?? 0.5);
  const r = rules(cfg.sport, cfg.version);
  const ovr = overallFrom(skillWeights(index, v, values), base);
  const rng = makeRng(mixSeed(cfg.seed, "draft"));
  const draft = runDraft(index, cfg, ovr, rng);
  // Hidden potential, and what the scouts think it is (they're often a grade off).
  const prng = makeRng(mixSeed(cfg.seed, "potential"));
  const potential = clamp(prng.normal(), -2.2, 2.2);
  const scoutGrade = gradeOf(potential + prng.normal() * 0.55);
  return {
    config: cfg,
    version: v,
    base,
    trained: v.skills.map(() => 0),
    buildOverall: ovr,
    draft,
    team: draft.team,
    contractLeft: draft.undrafted ? 1 : r.rookieYears,
    contractYears: draft.undrafted ? 1 : r.rookieYears,
    salary: draft.undrafted ? salaryFor(cfg.sport, cfg.rookieSeason, 60) : salaryFor(cfg.sport, cfg.rookieSeason, Math.min(ovr, 78)),
    season: cfg.rookieSeason,
    age: r.startAge,
    seasons: [],
    phase: "season",
    offers: [],
    trainedThisOffseason: null,
    retiredReason: null,
    teamsPlayedFor: [draft.team],
    earned: 0,
    potential,
    scoutGrade,
    loss: v.skills.map(() => 0),
    injuries: [],
    event: null,
    news: [],
    tradeOffers: [],
    tradeAsked: false,
    tradedThisOffseason: false,
    skipTraining: false,
    trainBoost: 1,
    carry: null,
    injuryRisk: 0,
    incentive: null,
    legacyBonus: 0,
    bestGame: 0,
    careerStat: 0,
    trades: 0,
  };
}

/** The league that season with your team's margin swapped in. */
function leagueMargins(index: PackIndex, season: number, myTeam: number, myMargin: number): Array<{ team: number; margin: number; pct: number; mine: boolean }> {
  const { season: real } = realSeason(index, season);
  return seasonTs(index, real).map((ts) => {
    const t = teamSeason(index, ts);
    const mine = t.t === myTeam;
    return { team: t.t, margin: mine ? myMargin : actualMargin(index, ts), pct: winPct(t.w, t.l), mine };
  });
}

function simSeason(index: PackIndex, state: CareerState, values: readonly number[]): { rec: SeasonRecord; patch: Partial<CareerState> } {
  const cfg = state.config;
  const sport = cfg.sport;
  const v = state.version;
  const r = rules(sport, cfg.version);
  const games = SPORT_GAMES[sport];
  const family = games.family;
  const rng = makeRng(mixSeed(cfg.seed, `season-${state.seasons.length}`));
  // Separate streams so the season's luck doesn't shift with the story rolls.
  const irng = makeRng(mixSeed(cfg.seed, `injury-${state.seasons.length}`));
  const srng = makeRng(mixSeed(cfg.seed, `story-${state.seasons.length}`));
  const factor = ageFactor(r, state.age);
  const ovr = overallFrom(skillWeights(index, v, values), effective(state));
  const rating = seasonRating(ovr, factor);
  const sl = seasonLine(index, v, effective(state), factor, rng);
  const { season: realS, projected } = realSeason(index, state.season);

  // Availability: rehab/holdout carried in from the offseason, then the in-season injury roll.
  const notes: string[] = [];
  let share = 1 - (state.carry?.share ?? 0);
  const hurt = rollInjury(state, irng);
  let injuryText: string | null = null;
  let loss = state.loss;
  const injuries = [...state.injuries];
  if (hurt) share -= hurt.miss;
  share = clamp(share, 0, 1);
  const playedGames = Math.round(sl.games * share);
  const missed = sl.games - playedGames;
  if (hurt) {
    const lasting = lostText(state, hurt.lost);
    if (hurt.lost.length) loss = loss.map((x, k) => x + hurt.lost.filter((l) => l.k === k).reduce((n, l) => n + l.amount, 0));
    const whole = share <= 0.02;
    injuryText = whole ? `Missed the season (${hurt.label})` : `Missed ${Math.max(1, missed - Math.round(sl.games * (state.carry?.share ?? 0)))} games (${hurt.label})`;
    injuries.push({ season: state.season, label: hurt.label, missed: Math.max(1, missed), lasting });
    if (lasting) notes.push(`Lasting damage: ${lasting}`);
  }
  if (state.carry) notes.unshift(`${state.carry.label}: missed the start of the season`);
  const line = scaleLine(sl.line, share, family);
  const hs = headStat(v);
  const head = hs.perGame ? sl.headline : sl.headline * share;

  const myTs = franchiseTs(index, state.team, realS);
  const myMargin = actualMargin(index, myTs) + impact(sport, v, rating) * share;
  const league = leagueMargins(index, state.season, state.team, myMargin);
  if (!league.some((t) => t.mine)) league.push({ team: state.team, margin: myMargin, pct: 0.5, mine: true });

  // Regular season: expected wins against everyone else, plus a little luck.
  const others = league.filter((t) => !t.mine);
  const exp = others.reduce((n, o) => n + phi((myMargin - o.margin) / games.sigma), 0) / Math.max(1, others.length);
  const g = games.seasonGames;
  const wins = clamp(Math.round(exp * g + rng.normal() * Math.sqrt(g * 0.25) * 0.7), 0, g);
  const losses = g - wins;
  const mine = league.find((t) => t.mine)!;
  mine.pct = wins / g;

  // Playoffs: the top 2^rounds teams by record, seeded 1 v N.
  const rounds = games.playoffSeries.length;
  const field = league
    .map((t) => ({ ...t, tie: rng.next() }))
    .sort((a, b) => b.pct - a.pct || b.margin - a.margin || a.tie - b.tie)
    .slice(0, Math.min(league.length, 2 ** rounds));
  const playoffs = field.some((t) => t.mine);
  let result = "Missed the playoffs";
  let champion = false;
  if (playoffs) {
    let alive = field;
    for (let round = 0; round < rounds && alive.length > 1; round++) {
      const next: typeof alive = [];
      const best = games.playoffSeries[round] ?? 1;
      for (let i = 0; i < alive.length / 2; i++) {
        const a = alive[i]!;
        const b = alive[alive.length - 1 - i]!;
        const p = phi((a.margin - b.margin) / games.sigma);
        const aWins = rng.next() < seriesWin(p, best);
        const winner = aWins ? a : b;
        const loser = aWins ? b : a;
        next.push(winner);
        if (loser.mine) result = `Lost in the ${games.playoffRounds[round] ?? "playoffs"}`;
      }
      // Keep seeding order for the next round.
      next.sort((x, y) => field.indexOf(x) - field.indexOf(y));
      alive = next;
    }
    if (alive.length === 1 && alive[0]!.mine) {
      champion = true;
      result = `Won the ${games.playoffRounds[rounds - 1]}`;
    }
  }

  // Award races against the real players of that season.
  const names = AWARDS[sport](cfg.version);
  const awards: string[] = [];
  if (champion) awards.push("Champion");
  const field2 = candidates(index, v, realS, values);
  const tag = projected ? " (projected league)" : "";
  if (share >= 0.65 && field2.length) {
    const vote = (o: number, pct: number, mvp: boolean) => o + 10 * (pct - 0.5) + (mvp ? 3 : 0) + srng.normal() * 1.2;
    const mineScore = vote(rating, wins / g, false);
    const scored = field2.slice(0, 40).map((c) => ({ c, score: vote(c.ovr, c.pct, c.mvp) })).sort((a, b) => b.score - a.score);
    const place = 1 + scored.filter((x) => x.score > mineScore).length;
    if (place === 1 && rating >= 88) awards.push(names.big);
    else if (place <= 5 && rating >= 84) {
      // Name the winner only where the data has the real one (league MVP); other awards just show your place.
      const real = index.pack.mvp[String(realS)];
      const named = typeof real === "number" && (sport === "nba" || sport === "wnba" || sport === "nhl" || (sport === "nfl" && cfg.version === "qb")) ? packPlayer(index, real).n : null;
      notes.push(`${ordinal(place)} in ${names.big} voting${named ? ` — ${named} won` : ""}${tag}`);
    }
  }
  const [s1, s2, s3] = slots(sport, cfg.version);
  const rank = 1 + field2.filter((c) => c.ovr > rating).length;
  if (share >= 0.6 && rank <= s1 && rating >= 84) awards.push(names.first);
  else if (share >= 0.6 && rank <= s2 && rating >= 80) awards.push(names.second);
  if (share >= 0.5 && rank <= s3 && rating >= 77 && names.third !== names.first) awards.push(names.third);
  // Stat title against that season's real leader.
  const leader = field2.reduce<Candidate | null>((b, c) => (!b || c.head > b.head ? c : b), null);
  if (leader && share >= 0.5) {
    if (head >= leader.head) awards.push(names.title);
    else if (head >= leader.head * 0.9) notes.push(`2nd in ${hs.perGame ? `${hs.label} per game` : hs.label} (${fmtNum(head, hs.perGame)}) — ${leader.name} led with ${fmtNum(leader.head, hs.perGame)}${tag}`);
  }
  if (state.seasons.length === 0 && rating >= 76 && share >= 0.5) awards.push(r.rookieAward);
  if (champion && rating >= 86 && share >= 0.7) awards.push(r.finalsMvp);

  // Season story: a signature game, milestones, real players passed.
  let bestGame = state.bestGame;
  const sig = signatureGame(index, state, realS, head, playedGames, srng);
  if (sig) {
    const counts = family === "hoops" || family === "football" || cfg.version === "ace";
    // Only big nights get called a career high.
    const big = family === "hoops" ? 35 : cfg.version === "qb" ? 350 : cfg.version === "ace" ? 12 : 150;
    const high = counts && sig.value > bestGame && sig.value >= big && state.seasons.length > 0;
    if (counts) bestGame = Math.max(bestGame, sig.value);
    notes.push(`${sig.text}${high ? " — a career high" : ""}`);
  }
  const seasonTotal = hs.perGame ? sl.headline * playedGames : head;
  const before = state.careerStat;
  const after = before + seasonTotal;
  const crossed = Math.floor(after / hs.step) * hs.step;
  if (crossed > 0 && crossed > before) notes.push(`Reached ${fmtNum(crossed)} career ${hs.label}`);
  const totals = totalsFor(index, hs.col);
  const passed = totals.filter((t) => t.total > before && t.total <= after);
  if (passed.length) {
    const top = passed[0]!;
    const place = 1 + totals.filter((t) => t.total > after).length;
    if (place <= 100) notes.push(`Passed ${packPlayer(index, top.p).n} (${fmtNum(top.total)}): now ${ordinal(place)} in career ${hs.label} since ${index.pack.first}`);
  }

  // Contract incentive.
  let bonus = 0;
  const uniq = [...new Set(awards)];
  if (state.incentive && uniq.includes(state.incentive.award)) {
    bonus = state.incentive.amount;
    notes.push(`Earned the ${state.incentive.label}: +${money(bonus)}`);
  }
  if (injuryText) notes.unshift(injuryText);

  const info = teamInfo(index, state.team, realS);
  const rec: SeasonRecord = {
    n: state.seasons.length + 1,
    season: state.season,
    label: seasonLabel(sport, state.season),
    age: state.age,
    team: state.team,
    teamName: info.name,
    abbr: info.abbr,
    color: info.color,
    projected,
    rating,
    line,
    games: playedGames,
    wins,
    losses,
    playoffs,
    result,
    champion,
    awards: uniq,
    notes: notes.slice(0, 5),
    injury: injuryText,
    share,
  };
  return { rec, patch: { loss, injuries, bestGame, careerStat: after, earned: state.earned + state.salary + bonus } };
}

function makeOffers(index: PackIndex, state: CareerState, rating: number): Offer[] {
  const cfg = state.config;
  const r = rules(cfg.sport, cfg.version);
  const nextSeason = state.season;
  const { season: realS } = realSeason(index, nextSeason);
  const prevS = realSeason(index, nextSeason - 1).season;
  const rng = makeRng(mixSeed(cfg.seed, `offers-${state.seasons.length}`));
  let count = rating >= 92 ? 6 : rating >= 86 ? 5 : rating >= 80 ? 4 : rating >= 74 ? 3 : rating >= 68 ? 2 : rating >= 62 ? 1 : 0;
  if (state.age >= 34) count = Math.max(0, count - 1);
  // Older players need more left in the tank to get a deal.
  const floor = state.age >= 35 ? 79 : state.age >= 33 ? 74 : state.age >= 31 ? 69 : 63;
  if (rating < floor) count = 0;
  if (count === 0) return [];
  const teams = franchisesIn(index, realS);
  const bias = (rating - 70) / 20;
  const scored = teams
    .map((team) => {
      const ts = franchiseTs(index, team, realS);
      const m = actualMargin(index, ts);
      return { team, m, score: (m / SPORT_GAMES[cfg.sport].sigma) * bias * 2 - Math.log(-Math.log(Math.max(1e-9, rng.next()))) };
    })
    .sort((a, b) => b.score - a.score);
  const picked: number[] = [];
  if (rating >= 64 && teams.includes(state.team)) picked.push(state.team);
  for (const s of scored) {
    if (picked.length >= count + (picked.includes(state.team) ? 1 : 0)) break;
    if (!picked.includes(s.team)) picked.push(s.team);
  }
  const maxYears = state.age >= 35 ? 1 : state.age >= 33 ? 2 : state.age >= 30 ? 3 : 5;
  const games = SPORT_GAMES[cfg.sport];
  return picked.map((team) => {
    const ts = franchiseTs(index, team, realS);
    const myM = actualMargin(index, ts) + impact(cfg.sport, state.version, rating);
    const league = leagueMargins(index, nextSeason, team, myM).filter((t) => !t.mine);
    const exp = league.reduce((n, o) => n + phi((myM - o.margin) / games.sigma), 0) / Math.max(1, league.length);
    const last = teamInfo(index, team, prevS);
    const info = teamInfo(index, team, realS);
    const current = team === state.team;
    // Your team pays a little more; a contender pays less; a weak team building around you pays the most.
    const kind: Offer["kind"] = current ? "home" : exp > 0.6 ? "contender" : exp < 0.45 && rating >= 80 ? "max" : "role";
    const mult = kind === "home" ? 1.05 : kind === "contender" ? 0.82 + rng.next() * 0.08 : kind === "max" ? 1.12 + rng.next() * 0.08 : 0.95 + rng.next() * 0.1;
    const pay = salaryFor(cfg.sport, nextSeason, rating) * mult;
    const pitch =
      kind === "home" ? "Wants you back" : kind === "contender" ? "Title contender — less money, real shot at a ring" : kind === "max" ? "Rebuilding around you — top money, keys to the team" : "Solid team, fair deal";
    const names = AWARDS[cfg.sport](cfg.version);
    const incRoll = rng.next();
    const incentive: Incentive | null =
      incRoll < 0.45
        ? kind === "contender"
          ? { award: "Champion", label: "title bonus", amount: Math.round(pay * 0.12) }
          : rating >= 90 && incRoll < 0.2
            ? { award: names.big, label: `${names.big} bonus`, amount: Math.round(pay * 0.15) }
            : { award: names.third, label: `${names.third} bonus`, amount: Math.round(pay * 0.08) }
        : null;
    return {
      team,
      teamName: info.name,
      abbr: info.abbr,
      color: info.color,
      lastRecord: last.record,
      projWins: Math.round(exp * games.seasonGames),
      role: roleFor(rating),
      maxYears: kind === "contender" ? Math.min(maxYears, 3) : maxYears,
      salary: Math.round(pay),
      current,
      kind,
      pitch,
      incentive,
      countered: false,
    };
  });
}

// ---------------------------------------------------------------- offseason: growth, events, trades

function lastRating(state: CareerState): number {
  return state.seasons[state.seasons.length - 1]?.rating ?? state.buildOverall;
}

function projectedWins(index: PackIndex, state: CareerState, team: number, rating: number): number {
  const games = SPORT_GAMES[state.config.sport];
  const { season: realS } = realSeason(index, state.season);
  const myM = actualMargin(index, franchiseTs(index, team, realS)) + impact(state.config.sport, state.version, rating);
  const league = leagueMargins(index, state.season, team, myM).filter((t) => !t.mine);
  const exp = league.reduce((n, o) => n + phi((myM - o.margin) / games.sigma), 0) / Math.max(1, league.length);
  return Math.round(exp * games.seasonGames);
}

/** Teams that would trade for you (contenders first when `contender`). */
function tradeTargets(index: PackIndex, state: CareerState, rng: Rng, count: number, contender: boolean): Offer[] {
  const { season: realS } = realSeason(index, state.season);
  const prevS = realSeason(index, state.season - 1).season;
  const sigma = SPORT_GAMES[state.config.sport].sigma;
  const rating = lastRating(state);
  return franchisesIn(index, realS)
    .filter((t) => t !== state.team)
    .map((team) => ({ team, key: contender ? actualMargin(index, franchiseTs(index, team, realS)) + rng.normal() * sigma * 0.15 : rng.next() }))
    .sort((a, b) => b.key - a.key)
    .slice(0, count)
    .map(({ team }) => {
      const info = teamInfo(index, team, realS);
      return {
        team,
        teamName: info.name,
        abbr: info.abbr,
        color: info.color,
        lastRecord: teamInfo(index, team, prevS).record,
        projWins: projectedWins(index, state, team, rating),
        role: roleFor(rating),
        maxYears: Math.max(1, state.contractLeft),
        salary: state.salary,
        current: false,
        kind: "role" as const,
        pitch: "Same contract, new team",
        incentive: null,
        countered: false,
      };
    });
}

function doTrade(index: PackIndex, state: CareerState, team: number, why: string): CareerState {
  const name = teamInfo(index, team, realSeason(index, state.season).season).name;
  return {
    ...state,
    team,
    teamsPlayedFor: state.teamsPlayedFor.includes(team) ? state.teamsPlayedFor : [...state.teamsPlayedFor, team],
    trades: state.trades + 1,
    tradedThisOffseason: true,
    tradeOffers: [],
    news: [...state.news, `${why} — traded to the ${name}`],
  };
}

function randomTrade(index: PackIndex, state: CareerState, rng: Rng, why: string): CareerState {
  const t = tradeTargets(index, state, rng, 1, false)[0];
  return t ? doTrade(index, state, t.team, why) : state;
}

interface Legend {
  p: number;
  name: string;
  last: number;
  skill: number;
}
const legendCache = new WeakMap<PackIndex, Map<string, Legend[]>>();

/** The best players of this type in the data (by their best season), for summer camps. */
function legends(index: PackIndex, v: BuilderVersion, values: readonly number[]): Legend[] {
  let m = legendCache.get(index);
  if (!m) {
    m = new Map();
    legendCache.set(index, m);
  }
  const hit = m.get(v.key);
  if (hit) return hit;
  const weights = skillWeights(index, v, values);
  const best = new Map<number, { ovr: number; i: number }>();
  for (const i of skillCache(index, v).pool) {
    const ovr = overallFrom(weights, rowSkills(index, v, i));
    const p = packRow(index, i).p;
    if ((best.get(p)?.ovr ?? 0) < ovr) best.set(p, { ovr, i });
  }
  const out = [...best.entries()]
    .sort((a, b) => b[1].ovr - a[1].ovr)
    .slice(0, 60)
    .map(([p, b]) => {
      const sk = rowSkills(index, v, b.i);
      const skill = sk.reduce((bi, x, k) => (x > (sk[bi] ?? 0) ? k : bi), 0);
      const last = Math.max(...(index.byPlayer[p] ?? []).map((ri) => teamSeason(index, packRow(index, ri).ts).s));
      return { p, name: packPlayer(index, p).n, last, skill };
    });
  m.set(v.key, out);
  return out;
}

/** One offseason event (or none), rolled after a season. */
function makeEvent(index: PackIndex, state: CareerState, values: readonly number[]): OffseasonEvent | null {
  const rng = makeRng(mixSeed(state.config.seed, `event-${state.seasons.length}`));
  if (rng.next() > 0.7) return null;
  const sport = state.config.sport;
  const rating = lastRating(state);
  const last = state.seasons[state.seasons.length - 1];
  const team = teamInfo(index, state.team, realSeason(index, state.season).season).name;
  const skills = state.version.skills;
  const list: Array<() => OffseasonEvent | null> = [];

  list.push(() => {
    const pool = legends(index, state.version, values).filter((l) => l.last < Math.min(state.season, index.lastFull) - 1);
    if (!pool.length) return null;
    const l = rng.pick(pool.slice(0, 30));
    const gain = Math.round((0.03 + rng.next() * 0.03) * 98);
    const sk = skills[l.skill]!;
    return {
      id: "legend",
      title: "Summer camp invite",
      text: `${l.name} runs a private summer camp and wants you there. It would replace your own training this summer.`,
      choices: [
        { key: "go", label: `Train with ${l.name.split(" ").slice(-1)[0]}`, detail: `+${gain} ${sk.label}, no regular training` },
        { key: "pass", label: "Stick to your plan", detail: "Train as usual" },
      ],
      data: { skill: l.skill, gain, name: l.name },
    };
  });
  if (state.seasons.length >= 1)
    list.push(() => {
      const a = rng.int(skills.length);
      let b = rng.int(skills.length);
      if (b === a) b = (a + 1) % skills.length;
      const up = 2 + rng.int(3);
      const down = 1 + rng.int(2);
      const choices = [{ key: "buy", label: "Buy in", detail: `+${up} ${skills[a]!.label}, −${down} ${skills[b]!.label}` }];
      if (state.contractLeft > 0) choices.push({ key: "trade", label: "Ask for a trade", detail: "The front office may or may not say yes" });
      else choices.push({ key: "pass", label: "Shrug it off", detail: "You're a free agent anyway" });
      return { id: "coach", title: "New head coach", text: `The ${team} hired a new coach with a whole new system.`, choices, data: { a, b, up, down } };
    });
  if (state.contractLeft === 1 && rating >= 78)
    list.push(() => {
      const years = 3 + rng.int(2);
      const salary = Math.round(salaryFor(sport, state.season + 1, rating) * (0.9 + rng.next() * 0.08));
      return {
        id: "extension",
        title: "Extension offer",
        text: `The ${team} want to lock you up before you hit free agency: ${years} more years at ${money(salary)} a year.`,
        choices: [
          { key: "sign", label: "Sign the extension", detail: `${years} more years, ${money(salary)}/yr` },
          { key: "bet", label: "Bet on yourself", detail: "Play it out and test free agency" },
        ],
        data: { years, salary },
      };
    });
  const market = salaryFor(sport, state.season + 1, rating);
  if (state.contractLeft >= 2 && rating >= 82 && state.salary < market * 0.7)
    list.push(() => ({
      id: "holdout",
      title: "Underpaid",
      text: `You're making ${money(state.salary)} and players like you get ${money(market)}. Your agent says hold out.`,
      choices: [
        { key: "hold", label: "Hold out", detail: "Could get paid, could get traded, could miss games" },
        { key: "report", label: "Report to camp", detail: "Play out your deal" },
      ],
      data: { market },
    }));
  if (state.age >= 30)
    list.push(() => ({
      id: "mentor",
      title: "The young guys look up to you",
      text: "The front office asks you to take the rookies under your wing this summer.",
      choices: [
        { key: "mentor", label: "Mentor them", detail: "Legacy boost, normal training" },
        { key: "focus", label: "Focus on your own game", detail: "Training counts 50% more this summer" },
      ],
      data: {},
    }));
  if (rating >= 85 || (last?.awards.length ?? 0) > 1)
    list.push(() => {
      const amount = Math.round(salaryFor(sport, state.season, rating) * (0.2 + rng.next() * 0.25));
      return {
        id: "endorsement",
        title: "Endorsement deal",
        text: `A shoe and apparel brand wants you as the face of a campaign: ${money(amount)}.`,
        choices: [
          { key: "sign", label: "Sign the deal", detail: `+${money(amount)}` },
          { key: "pass", label: "Stay locked in", detail: "Training counts 25% more this summer" },
        ],
        data: { amount },
      };
    });
  list.push(() => ({
    id: "scare",
    title: "Injury scare",
    text: "You tweaked your knee in a summer pickup run. The doctors say it's nothing serious — probably.",
    choices: [
      { key: "rehab", label: "Rehab it slowly", detail: "Miss the start of next season, no risk" },
      { key: "play", label: "Play through it", detail: "Full season, but a much higher injury risk" },
    ],
    data: {},
  }));
  if (state.contractLeft >= 1 && last && last.wins / Math.max(1, last.wins + last.losses) < 0.45 && rating < 90)
    list.push(() => ({
      id: "rumors",
      title: "Trade rumors",
      text: `Reports say the ${team} are shopping you after a ${last.wins}-${last.losses} season.`,
      choices: [
        { key: "stay", label: "Say you want to stay", detail: "They might keep you… or not" },
        { key: "welcome", label: "Welcome a move", detail: "Pick from contenders that want you" },
      ],
      data: {},
    }));

  for (const make of rng.shuffle(list)) {
    const e = make();
    if (e) return e;
  }
  return null;
}

function addSkill(state: CareerState, k: number, amount: number): number[] {
  return state.trained.map((t, i) => (i === k ? Math.min(0.995 - (state.base[i] ?? 0) + (state.loss[i] ?? 0), t + amount) : t));
}

function resolveEvent(index: PackIndex, state: CareerState, choice: string): CareerState {
  const e = state.event;
  if (!e) throw new CareerError("No event to answer.");
  if (!e.choices.some((c) => c.key === choice)) throw new CareerError("Pick one of the choices.");
  const rng = makeRng(mixSeed(state.config.seed, `event-choice-${state.seasons.length}`));
  const skills = state.version.skills;
  const s: CareerState = { ...state, event: null };
  const num = (k: string) => Number(e.data[k] ?? 0);
  const news = (line: string) => ({ ...s, news: [...s.news, line] });
  switch (`${e.id}:${choice}`) {
    case "legend:go": {
      const k = num("skill");
      return { ...news(`Spent the summer with ${String(e.data["name"])}: +${num("gain")} ${skills[k]?.label}`), trained: addSkill(s, k, num("gain") / 98), skipTraining: true };
    }
    case "coach:buy": {
      const a = num("a");
      const b = num("b");
      const trained = addSkill(s, a, num("up") / 98).map((t, i) => (i === b ? t - num("down") / 98 : t));
      return { ...news(`Bought into the new system: +${num("up")} ${skills[a]?.label}, −${num("down")} ${skills[b]?.label}`), trained };
    }
    case "coach:trade":
      return requestTrade(index, s);
    case "extension:sign":
      return {
        ...news(`Signed a ${num("years")}-year extension at ${money(num("salary"))}/yr`),
        contractLeft: s.contractLeft + num("years"),
        contractYears: s.contractLeft + num("years"),
        salary: num("salary"),
        incentive: null,
      };
    case "extension:bet":
      return news("Turned down the extension — free agency next summer");
    case "holdout:hold": {
      const r = rng.next();
      if (r < 0.55) return { ...news(`The holdout worked: new deal at ${money(num("market"))}/yr`), salary: num("market") };
      if (r < 0.8) return randomTrade(index, s, rng, "The holdout got ugly");
      return { ...news("The holdout dragged on: you'll miss the start of the season"), carry: { label: "Holdout", share: 0.12 } };
    }
    case "holdout:report":
      return news("Reported to camp on time");
    case "mentor:mentor":
      return { ...news("Mentored the rookies (legacy boost)"), legacyBonus: s.legacyBonus + 4 };
    case "mentor:focus":
      return { ...news("Locked in on your own game: training counts 50% more"), trainBoost: s.trainBoost * 1.5 };
    case "endorsement:sign":
      return { ...news(`Signed the endorsement: +${money(num("amount"))}`), earned: s.earned + num("amount") };
    case "endorsement:pass":
      return { ...news("Passed on the deal to stay locked in: training counts 25% more"), trainBoost: s.trainBoost * 1.25 };
    case "scare:rehab":
      return { ...news("Rehabbing the knee: you'll miss the start of the season"), carry: { label: "Knee rehab", share: 0.08 + rng.next() * 0.07 } };
    case "scare:play":
      return { ...news("Playing through the knee — injury risk is up this season"), injuryRisk: s.injuryRisk + 0.3 };
    case "rumors:stay":
      return rng.next() < 0.3 ? randomTrade(index, s, rng, "They traded you anyway") : news("The team kept you");
    case "rumors:welcome":
      return { ...news("Contenders are calling — pick your next team"), tradeOffers: tradeTargets(index, s, rng, 3, true), tradeAsked: true };
    default:
      return news("Moved on");
  }
}

function requestTrade(index: PackIndex, state: CareerState): CareerState {
  if (state.contractLeft <= 0) throw new CareerError("You're a free agent — no trade needed.");
  if (state.tradeAsked || state.tradedThisOffseason) throw new CareerError("You already asked this offseason.");
  const rng = makeRng(mixSeed(state.config.seed, `trade-request-${state.seasons.length}`));
  const yes = rng.next() < clamp(0.45 + (lastRating(state) - 75) * 0.02, 0.2, 0.85);
  if (!yes) return { ...state, tradeAsked: true, news: [...state.news, "The front office turned down your trade request"] };
  return { ...state, tradeAsked: true, tradeOffers: tradeTargets(index, state, rng, 3, false), news: [...state.news, "Trade request granted — pick your next team"] };
}

/** Natural growth for young players (from potential), and the potential reveal. */
function summerGrowth(state: CareerState): CareerState {
  const r = rules(state.config.sport, state.config.version);
  const rng = makeRng(mixSeed(state.config.seed, `growth-${state.seasons.length}`));
  const news: string[] = [];
  let trained = state.trained;
  if (state.age < r.peak) {
    const total = 0.025 * potentialMult(state.potential) * (0.2 + rng.next() * 1.6);
    const a = rng.int(state.base.length);
    const b = rng.int(state.base.length);
    const split = 0.5 + rng.next() * 0.4;
    const parts = a === b ? [{ k: a, x: total }] : [{ k: a, x: total * split }, { k: b, x: total * (1 - split) }];
    const tmp = { ...state };
    const out: string[] = [];
    for (const part of parts) {
      tmp.trained = addSkill(tmp, part.k, part.x);
      const pts = Math.round(part.x * 98);
      if (pts > 0) out.push(`+${pts} ${state.version.skills[part.k]?.label}`);
    }
    trained = tmp.trained;
    if (out.length) news.push(`Natural growth: ${out.join(", ")}`);
  }
  if (state.seasons.length === REVEAL_AFTER) {
    const g = gradeOf(state.potential);
    news.push(g === state.scoutGrade ? `The scouts were right: ${g} potential` : `True potential: ${g} (scouts said ${state.scoutGrade})`);
  }
  return { ...state, trained, news: [...state.news, ...news] };
}

function train(index: PackIndex, state: CareerState, skill: string, mode: TrainMode, values: readonly number[]): CareerState {
  if (state.event) throw new CareerError("Answer this offseason's event first.");
  if (state.tradeOffers.length) throw new CareerError("Pick your new team first.");
  const r = rules(state.config.sport, state.config.version);
  const k = state.version.skills.findIndex((sk) => sk.key === skill);
  if (k < 0 && !state.skipTraining) throw new CareerError("Unknown skill.");
  const rng = makeRng(mixSeed(state.config.seed, `train-${state.seasons.length}`));
  let s: CareerState = state;
  const label = state.version.skills[k]?.label ?? "";
  if (!state.skipTraining) {
    const g = baseGain(state.age) * potentialMult(state.potential) * state.trainBoost;
    if (mode === "safe") {
      const x = g * 0.6;
      s = { ...s, trained: addSkill(s, k, x), news: [...s.news, `Training: +${Math.round(x * 98)} ${label}`] };
    } else {
      const roll = rng.next();
      if (roll < 0.1) {
        const x = g * 2;
        let other = rng.int(state.base.length);
        if (other === k) other = (k + 1) % state.base.length;
        const t1 = addSkill(s, k, x);
        const t2 = addSkill({ ...s, trained: t1 }, other, 0.02);
        s = { ...s, trained: t2, news: [...s.news, `Breakthrough summer: +${Math.round(x * 98)} ${label}, +2 ${state.version.skills[other]?.label}`] };
      } else if (roll < 0.22) {
        const hurt = rng.next() < 0.5;
        s = { ...s, news: [...s.news, hurt ? "Setback: pulled a hamstring pushing too hard — no gain, and you'll miss the start of the season" : "Setback: the summer didn't click — no gain"], ...(hurt ? { carry: { label: "Hamstring", share: 0.06 + rng.next() * 0.08 } } : {}) };
      } else {
        const x = g * (0.5 + rng.next() * 1.1);
        s = { ...s, trained: addSkill(s, k, x), news: [...s.news, `Training: +${Math.round(x * 98)} ${label}`] };
      }
    }
  }
  const aged: CareerState = { ...s, trainedThisOffseason: skill, age: s.age + 1, season: s.season + 1, skipTraining: false, trainBoost: 1, tradeAsked: false };
  if (aged.contractLeft > 0) {
    // Some trades just happen: more likely on a losing team when you're not the franchise.
    const last = aged.seasons[aged.seasons.length - 1];
    const losing = last ? last.wins / Math.max(1, last.wins + last.losses) < 0.4 : false;
    const trng = makeRng(mixSeed(state.config.seed, `forced-trade-${state.seasons.length}`));
    const chance = 0.05 + (losing && lastRating(aged) < 85 ? 0.07 : 0);
    if (!aged.tradedThisOffseason && trng.next() < chance) return { ...randomTrade(index, aged, trng, "Blockbuster deal"), phase: "season" };
    return { ...aged, phase: "season" };
  }
  const ovr = overallFrom(skillWeights(index, aged.version, values), effective(aged));
  const rating = seasonRating(ovr, ageFactor(r, aged.age));
  const offers = makeOffers(index, aged, rating);
  if (!offers.length) return { ...aged, phase: "retired", retiredReason: "No team offered a contract. Retired." };
  return { ...aged, phase: "freeAgency", offers };
}

function counter(index: PackIndex, state: CareerState, team: number, values: readonly number[]): CareerState {
  const offer = state.offers.find((o) => o.team === team);
  if (!offer) throw new CareerError("That team didn't make an offer.");
  if (offer.countered) throw new CareerError("You already countered them.");
  const r = rules(state.config.sport, state.config.version);
  const rating = seasonRating(overallFrom(skillWeights(index, state.version, values), effective(state)), ageFactor(r, state.age));
  const rng = makeRng(mixSeed(state.config.seed, `counter-${state.seasons.length}-${team}`));
  if (rng.next() < clamp(0.5 + (rating - 80) * 0.03, 0.25, 0.8)) {
    const salary = Math.round(offer.salary * (1.08 + rng.next() * 0.1));
    return { ...state, offers: state.offers.map((o) => (o.team === team ? { ...o, salary, countered: true } : o)), news: [...state.news, `The ${offer.teamName} raised their offer to ${money(salary)}/yr`] };
  }
  let offers = state.offers.filter((o) => o.team !== team);
  const news = [...state.news, `The ${offer.teamName} pulled their offer`];
  if (!offers.length) {
    // Nobody left: a late, smaller offer from somewhere.
    const late = tradeTargets(index, { ...state, contractLeft: 1 }, rng, 1, false)[0];
    if (late) {
      offers = [{ ...late, salary: Math.round(offer.salary * 0.8), maxYears: Math.min(2, offer.maxYears), pitch: "Late offer", kind: "role" }];
      news.push(`The ${late.teamName} came in late with an offer`);
    }
  }
  return { ...state, offers, news };
}

export function applyCareer(index: PackIndex, state: CareerState, action: CareerAction, values: readonly number[]): CareerState {
  const cfg = state.config;
  const r = rules(cfg.sport, cfg.version);
  if (state.phase === "retired") throw new CareerError("This career is over.");
  switch (action.t) {
    case "sim": {
      if (state.phase !== "season") throw new CareerError("Finish the offseason first.");
      const { rec, patch } = simSeason(index, state, values);
      let next: CareerState = {
        ...state,
        ...patch,
        seasons: [...state.seasons, rec],
        contractLeft: state.contractLeft - 1,
        phase: "offseason",
        trainedThisOffseason: null,
        offers: [],
        news: [],
        carry: null,
        injuryRisk: 0,
        tradedThisOffseason: false,
        tradeAsked: false,
        tradeOffers: [],
      };
      // Forced retirement: too old, or nobody would sign you.
      if (state.age + 1 > r.maxAge) return { ...next, phase: "retired", retiredReason: `Retired at ${state.age} after ${next.seasons.length} seasons.` };
      if (rec.rating < 60 && next.contractLeft <= 0) return { ...next, phase: "retired", retiredReason: "No team offered a contract. Retired." };
      next = summerGrowth(next);
      return { ...next, event: makeEvent(index, next, values) };
    }
    case "train": {
      if (state.phase !== "offseason") throw new CareerError("Training happens in the offseason.");
      return train(index, state, action.skill, action.mode ?? "safe", values);
    }
    case "event": {
      if (state.phase !== "offseason") throw new CareerError("Events happen in the offseason.");
      return resolveEvent(index, state, action.choice);
    }
    case "requestTrade": {
      if (state.phase !== "offseason") throw new CareerError("Ask in the offseason.");
      return requestTrade(index, state);
    }
    case "tradeTo": {
      if (state.phase !== "offseason") throw new CareerError("No trade right now.");
      if (!state.tradeOffers.some((o) => o.team === action.team)) throw new CareerError("That team isn't an option.");
      return doTrade(index, state, action.team, "You picked your spot");
    }
    case "counter": {
      if (state.phase !== "freeAgency") throw new CareerError("No offers right now.");
      return counter(index, state, action.team, values);
    }
    case "sign": {
      if (state.phase !== "freeAgency") throw new CareerError("No contract to sign right now.");
      const offer = state.offers.find((o) => o.team === action.team);
      if (!offer) throw new CareerError("That team didn't make an offer.");
      const years = clamp(Math.round(action.years), 1, offer.maxYears);
      return {
        ...state,
        team: offer.team,
        contractLeft: years,
        contractYears: years,
        salary: offer.salary,
        incentive: offer.incentive,
        phase: "season",
        offers: [],
        news: [...state.news, `Signed with the ${offer.teamName}: ${years} ${years === 1 ? "year" : "years"}, ${money(offer.salary)}/yr${offer.incentive ? ` + ${offer.incentive.label}` : ""}`],
        teamsPlayedFor: state.teamsPlayedFor.includes(offer.team) ? state.teamsPlayedFor : [...state.teamsPlayedFor, offer.team],
      };
    }
    case "retire": {
      if (state.seasons.length === 0) throw new CareerError("Play at least one season first.");
      return { ...state, phase: "retired", retiredReason: `Retired at ${state.age} after ${state.seasons.length} seasons.` };
    }
  }
}

/** Replays a saved career. A step that no longer applies (older saves from before an engine change) ends the replay there instead of failing the whole career; `applied` says how many steps counted so the save can be trimmed. */
export function replayCareerCounted(index: PackIndex, cfg: CareerConfig, actions: readonly CareerAction[], values: readonly number[]): { state: CareerState; applied: number } {
  let s = startCareer(index, cfg, values);
  let applied = 0;
  for (const a of actions) {
    try {
      s = applyCareer(index, s, a, values);
      applied++;
    } catch (e) {
      if (e instanceof CareerError) break;
      throw e;
    }
  }
  return { state: s, applied };
}

export function replayCareer(index: PackIndex, cfg: CareerConfig, actions: readonly CareerAction[], values: readonly number[]): CareerState {
  return replayCareerCounted(index, cfg, actions, values).state;
}

// ---------------------------------------------------------------- summary

export interface CareerSummary {
  seasons: number;
  verdict: string;
  legacy: number;
  titles: number;
  bigAwards: number;
  allLeague: number;
  peak: SeasonRecord | null;
  /** Per-label career numbers (counting stats summed, rates and per-game averaged by games). */
  totals: Array<{ label: string; value: string }>;
  honors: Array<{ label: string; count: number }>;
  comp: number;
  teams: Array<{ team: number; abbr: string; name: string; color: string; from: number; to: number }>;
  earnings: number;
  /** Scout grade on draft night vs the real thing. */
  potential: { scout: string; real: string };
  injuries: number;
  gamesMissed: number;
  trades: number;
}

const RATE = /%|\/|AVG|ERA|WHIP|OPS|OBP|SLG|TOI|\+\/-/;

export function summarize(index: PackIndex, state: CareerState): CareerSummary {
  const seasons = state.seasons;
  const family = SPORT_GAMES[state.config.sport].family;
  const names = AWARDS[state.config.sport](state.config.version);
  const count = (a: string) => seasons.filter((s) => s.awards.includes(a)).length;
  const titles = seasons.filter((s) => s.champion).length;
  const bigAwards = count(names.big);
  const allLeague = count(names.first) + count(names.second);
  const weight = (a: string) =>
    a === names.big ? 12 : a === names.first ? 6 : a === names.second ? 4 : a === names.third ? 2 : a === names.title ? 5 : a === "Champion" ? 6 : a === rules(state.config.sport, state.config.version).finalsMvp ? 6 : 2;
  const legacy = Math.round(seasons.reduce((n, s) => n + Math.max(0, s.rating - 84) * (s.share ?? 1) + s.awards.reduce((m, a) => m + weight(a), 0), 0) + (state.legacyBonus ?? 0));
  const verdict = legacy >= 190 ? "First-ballot Hall of Famer" : legacy >= 120 ? "Hall of Famer" : legacy >= 60 ? "Hall of Very Good" : seasons.length >= 10 ? "Long, solid career" : "Journeyman";

  const labels = seasons[0]?.line.map((x) => x.label) ?? [];
  const totals = labels.map((label) => {
    let sum = 0;
    let wsum = 0;
    let gsum = 0;
    for (const s of seasons) {
      const raw = s.line.find((x) => x.label === label)?.value ?? "0";
      const n = Number(raw.replace(/[,%$]/g, ""));
      if (!Number.isFinite(n)) continue;
      sum += n;
      wsum += n * s.games;
      gsum += s.games;
    }
    const avg = family === "hoops" || RATE.test(label);
    if (label === "GP") return { label, value: String(Math.round(sum)) };
    if (avg) return { label, value: (gsum ? wsum / gsum : 0).toFixed(1) };
    return { label, value: Math.round(sum).toLocaleString("en-US") };
  });

  const honorsMap = new Map<string, number>();
  for (const s of seasons) for (const a of s.awards) honorsMap.set(a, (honorsMap.get(a) ?? 0) + 1);
  const order = ["Champion", names.big, state.config.sport === "nba" ? "Finals MVP" : "", names.first, names.second, names.third, names.title];
  const honors = [...honorsMap.entries()]
    .map(([label, n]) => ({ label, count: n }))
    .sort((a, b) => (order.indexOf(a.label) === -1 ? 99 : order.indexOf(a.label)) - (order.indexOf(b.label) === -1 ? 99 : order.indexOf(b.label)));

  const teams: CareerSummary["teams"] = [];
  for (const s of seasons) {
    const last = teams[teams.length - 1];
    if (last && last.team === s.team) last.to = s.season;
    else teams.push({ team: s.team, abbr: s.abbr, name: s.teamName, color: s.color, from: s.season, to: s.season });
  }
  const peak = seasons.reduce<SeasonRecord | null>((best, s) => (!best || s.rating > best.rating ? s : best), null);
  const comp = nearest(index, state.version, effective(state)).row;
  const earnings = state.earned;
  return {
    seasons: seasons.length,
    verdict,
    legacy,
    titles,
    bigAwards,
    allLeague,
    peak,
    totals,
    honors,
    comp,
    teams,
    earnings,
    potential: { scout: state.scoutGrade, real: gradeOf(state.potential) },
    injuries: state.injuries.length,
    gamesMissed: state.injuries.reduce((n, i) => n + i.missed, 0),
    trades: state.trades,
  };
}

/** Your current team as it looks this season. */
export function currentTeam(index: PackIndex, state: CareerState): { name: string; abbr: string; color: string } {
  const info = teamInfo(index, state.team, realSeason(index, state.season).season);
  return { name: info.name, abbr: info.abbr, color: info.color };
}

/** Skill ratings 1–99 right now (build + training). */
export function skillRatings(state: CareerState): Array<{ key: string; label: string; rating: number; trained: number }> {
  const eff = effective(state);
  return state.version.skills.map((s, k) => ({ key: s.key, label: s.label, rating: skillRating(eff[k] ?? 0.5), trained: Math.round(((state.trained[k] ?? 0) - (state.loss[k] ?? 0)) * 98) }));
}

/** Rookie seasons a career can start in, newest first. */
export function draftClasses(index: PackIndex, sport: GameSport): Array<{ season: number; label: string; projected: boolean }> {
  const first = (index.seasons[0] ?? index.lastFull) + 1;
  const out: Array<{ season: number; label: string; projected: boolean }> = [];
  for (let s = index.lastFull + 1; s >= first; s--) out.push({ season: s, label: `${draftYearOf(sport, s)} Draft`, projected: s > index.lastFull });
  return out;
}

/** A finished build's overall, for the draft preview before a career starts. */
export function buildOverall(index: PackIndex, build: { config: BuilderConfig; actions: BuilderAction[] }, values: readonly number[]): number {
  const state = replayBuild(index, build.config, build.actions);
  return finishBuild(index, state, values).overall;
}

