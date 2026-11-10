/**
 * Becoming a Baller: the career after a Build-a-Baller build. The build's
 * skills decide the draft slot; the team that drafts you is a real team from
 * that year; every season sims against the real league with your real
 * teammates; when a contract ends, teams make offers and you pick one; then
 * you retire with a Hall of Fame verdict. Pure and seeded: the same build,
 * class and actions always replay to the same career.
 */
import { makeRng, mixSeed, type Rng } from "../rng";
import { teamOf, teamSeason, type PackIndex } from "../pack";
import { AWARDS, IMPACT, builderVersion, finishBuild, leaderMark, nearest, overallFrom, replayBuild, seasonLine, skillRating, skillWeights, type BuilderAction, type BuilderConfig, type BuilderVersion } from "../builder";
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

export type CareerAction = { t: "sim" } | { t: "train"; skill: string } | { t: "sign"; team: number; years: number } | { t: "retire" };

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

function effective(state: Pick<CareerState, "base" | "trained">): number[] {
  return state.base.map((b, k) => clamp(b + (state.trained[k] ?? 0), 0, 0.995));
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

/** How much one offseason of training adds to a skill at this age (in 1–99 points). */
export function trainingGain(age: number): number {
  const g = age < 24 ? 0.06 : age < 27 ? 0.04 : age < 30 ? 0.015 : 0;
  return Math.round(g * 98);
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

function simSeason(index: PackIndex, state: CareerState, values: readonly number[]): SeasonRecord {
  const cfg = state.config;
  const sport = cfg.sport;
  const v = state.version;
  const r = rules(sport, cfg.version);
  const games = SPORT_GAMES[sport];
  const rng = makeRng(mixSeed(cfg.seed, `season-${state.seasons.length}`));
  const factor = ageFactor(r, state.age);
  const ovr = overallFrom(skillWeights(index, v, values), effective(state));
  const rating = seasonRating(ovr, factor);
  const sl = seasonLine(index, v, effective(state), factor, rng);
  const { season: realS, projected } = realSeason(index, state.season);
  const myTs = franchiseTs(index, state.team, realS);
  const myMargin = actualMargin(index, myTs) + impact(sport, v, rating);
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

  const names = AWARDS[sport](cfg.version);
  const awards: string[] = [];
  if (champion) awards.push("Champion");
  if (rating >= 95 && wins >= g * 0.62) awards.push(names.big);
  if (rating >= 93) awards.push(names.first);
  else if (rating >= 88) awards.push(names.second);
  else if (rating >= 84) awards.push(names.third);
  if (sl.headline >= leaderMark(index, v) * 0.97) awards.push(names.title);
  if (state.seasons.length === 0 && rating >= 76) awards.push(r.rookieAward);
  if (champion && rating >= 86) awards.push(r.finalsMvp);

  const info = teamInfo(index, state.team, realS);
  return {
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
    line: sl.line,
    games: sl.games,
    wins,
    losses,
    playoffs,
    result,
    champion,
    awards: [...new Set(awards)],
  };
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
    // A team wanting you back pays a little more; a contender pays a little less.
    const pay = salaryFor(cfg.sport, nextSeason, rating) * (current ? 1.05 : 1) * (exp > 0.62 ? 0.92 : 1);
    return {
      team,
      teamName: info.name,
      abbr: info.abbr,
      color: info.color,
      lastRecord: last.record,
      projWins: Math.round(exp * games.seasonGames),
      role: roleFor(rating),
      maxYears,
      salary: Math.round(pay),
      current,
    };
  });
}

export function applyCareer(index: PackIndex, state: CareerState, action: CareerAction, values: readonly number[]): CareerState {
  const cfg = state.config;
  const r = rules(cfg.sport, cfg.version);
  if (state.phase === "retired") throw new CareerError("This career is over.");
  switch (action.t) {
    case "sim": {
      if (state.phase !== "season") throw new CareerError("Finish the offseason first.");
      const rec = simSeason(index, state, values);
      const next: CareerState = { ...state, seasons: [...state.seasons, rec], earned: state.earned + state.salary, contractLeft: state.contractLeft - 1, phase: "offseason", trainedThisOffseason: null, offers: [] };
      // Forced retirement: too old, or nobody would sign you.
      if (state.age + 1 > r.maxAge) return { ...next, phase: "retired", retiredReason: `Retired at ${state.age} after ${next.seasons.length} seasons.` };
      if (rec.rating < 60 && next.contractLeft <= 0) return { ...next, phase: "retired", retiredReason: "No team offered a contract. Retired." };
      return next;
    }
    case "train": {
      if (state.phase !== "offseason") throw new CareerError("Training happens in the offseason.");
      const k = state.version.skills.findIndex((s) => s.key === action.skill);
      if (k < 0) throw new CareerError("Unknown skill.");
      const gain = state.age < 24 ? 0.06 : state.age < 27 ? 0.04 : state.age < 30 ? 0.015 : 0;
      const trained = state.trained.map((t, i) => (i === k ? Math.min(0.995 - (state.base[i] ?? 0), t + gain) : t));
      const aged = { ...state, trained, trainedThisOffseason: action.skill, age: state.age + 1, season: state.season + 1 };
      if (state.contractLeft > 0) return { ...aged, phase: "season" };
      const ovr = overallFrom(skillWeights(index, state.version, values), effective(aged));
      const rating = seasonRating(ovr, ageFactor(r, aged.age));
      const offers = makeOffers(index, aged, rating);
      if (!offers.length) return { ...aged, phase: "retired", retiredReason: "No team offered a contract. Retired." };
      return { ...aged, phase: "freeAgency", offers };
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
        phase: "season",
        offers: [],
        teamsPlayedFor: state.teamsPlayedFor.includes(offer.team) ? state.teamsPlayedFor : [...state.teamsPlayedFor, offer.team],
      };
    }
    case "retire": {
      if (state.seasons.length === 0) throw new CareerError("Play at least one season first.");
      return { ...state, phase: "retired", retiredReason: `Retired at ${state.age} after ${state.seasons.length} seasons.` };
    }
  }
}

export function replayCareer(index: PackIndex, cfg: CareerConfig, actions: readonly CareerAction[], values: readonly number[]): CareerState {
  let s = startCareer(index, cfg, values);
  for (const a of actions) s = applyCareer(index, s, a, values);
  return s;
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
  const legacy = Math.round(seasons.reduce((n, s) => n + Math.max(0, s.rating - 84) + s.awards.reduce((m, a) => m + weight(a), 0), 0));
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
  return { seasons: seasons.length, verdict, legacy, titles, bigAwards, allLeague, peak, totals, honors, comp, teams, earnings };
}

/** Your current team as it looks this season. */
export function currentTeam(index: PackIndex, state: CareerState): { name: string; abbr: string; color: string } {
  const info = teamInfo(index, state.team, realSeason(index, state.season).season);
  return { name: info.name, abbr: info.abbr, color: info.color };
}

/** Skill ratings 1–99 right now (build + training). */
export function skillRatings(state: CareerState): Array<{ key: string; label: string; rating: number; trained: number }> {
  const eff = effective(state);
  return state.version.skills.map((s, k) => ({ key: s.key, label: s.label, rating: skillRating(eff[k] ?? 0.5), trained: Math.round((state.trained[k] ?? 0) * 98) }));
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

