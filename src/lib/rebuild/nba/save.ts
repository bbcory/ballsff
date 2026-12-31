/**
 * Rebuild NBA — the save: one plain object (kept on the device) holding the whole league.
 * Types and small read helpers only; nothing here changes a save.
 */
import type { Stand } from "./play/stretch";
import type { RotationPlan } from "./rotation";
import type { CoachAct } from "./engine";
import type { NBox, NCoach, NGame, NNews, NPick, NPlayer, NPos, NStat, NTeam } from "./types";

export const NBA_SAVE_VERSION = 1;
/** Basketball saves live beside football's in the same device store, in their own slot range. */
export const NBA_SLOT_BASE = 100;
export const NBA_SLOTS = 3;

export type Phase = "reg" | "playin" | "po" | "off";
export type TeamMode = "contend" | "middle" | "rebuild";

/** A team's front office: coach, direction, and where it stands with the money rules this season. */
/** What the owner can ask of you: the clubs' own goals, and two more on the new goals. */
export type JobGoal = Front["owner"]["goal"] | "winning" | "better";

export interface Front {
  coach: NCoach;
  mode: TeamMode;
  /** Locked under an apron for the rest of the season (0 = no, 1 = first, 2 = second). */
  hard: 0 | 1 | 2;
  /** Mid-level money used this season ($K) and which kind, and the last season the bi-annual was used. */
  mle: number;
  mleKind?: "full" | "tax" | "room";
  bae: number;
  /** Money still owed to players no longer here: name and amounts by season from `s`. */
  dead: { n: string; s: number; y: number[] }[];
  /** Seasons this team paid the tax (for the repeater rate). */
  taxed: number[];
  /** Owner: how willing to pay tax (0–100), patience (0–100) and what he expects this season. */
  owner: { spend: number; patience: number; goal: "title" | "contend" | "playoffs" | "playin" | "develop" };
  /** The user's saved rotation (computer teams make theirs each night). */
  plan?: RotationPlan;
  /** Tempo and three-point emphasis, each −2…2. */
  pace: number;
  three: number;
  /** How this team's general manager deals: 0 careful … 1 bold. */
  gm: number;
  /** Last day this team played (for back-to-backs). */
  last: number;
  /** Players the user has put on the trade block (user's team only). */
  block?: string[];
}

export interface Series {
  /** Round 1–4 (4 = the Finals), conference (0 East, 1 West, 2 Finals) and slot in the round. */
  rd: number;
  conf: number;
  sr: number;
  /** Higher seed (home court) and lower seed, and their seed numbers. */
  hi: number;
  lo: number;
  sh: number;
  sl: number;
  /** Wins: [hi, lo]. */
  w: [number, number];
  /** Day game one is played. */
  d0: number;
}

export interface Playoffs {
  /** Play-in: [seven, eight, nine, ten] by conference, then the results as they come. */
  pi: { teams: number[]; seven?: number; eight?: number; out: number[] }[];
  /** Final seeds 1–8 by conference once the play-in is over. */
  seeds: number[][];
  series: Series[];
  champ?: number;
  /** Finals MVP player id. */
  fmvp?: string;
}

export interface AwardWin {
  id: string;
  n: string;
  t: number;
  /** One line of why (his numbers). */
  x: string;
}

export interface SeasonAwards {
  mvp?: AwardWin;
  dpoy?: AwardWin;
  roy?: AwardWin;
  six?: AwardWin;
  mip?: AwardWin;
  coy?: AwardWin;
  eoy?: AwardWin;
  fmvp?: AwardWin;
  cup?: AwardWin;
  /** All-League first, second and third teams, All-Defense, All-Rookie (player ids). */
  all: string[][];
  def: string[][];
  rook: string[][];
  /** All-Stars by conference. */
  asg?: string[][];
}

export interface SeasonHist {
  s: number;
  champ: number;
  runner: number;
  /** Each team's record and how far it went (0 = missed, 1 = play-in, 2 = first round … 6 = champion). */
  rec: [number, number, number][];
  aw: SeasonAwards;
  /** The user's team that season. */
  team: number;
  /** League leaders: points, rebounds, assists per game. */
  lead: { k: string; n: string; t: number; v: number }[];
}

/** Something waiting on the user. */
export interface Inbox {
  id: number;
  d: number;
  k: "offer" | "injury" | "talk" | "deadline" | "contract" | "owner" | "league" | "vote" | "key";
  t: string;
  x?: string;
  /** Player or offer the item points at. */
  ref?: string;
  /** Tapped or settled. */
  done?: 1;
}

export interface TradeAsset {
  /** Player id, or a pick as "pk:year:round:original". */
  k: string;
}
export interface TradeOffer {
  id: number;
  d: number;
  from: number;
  /** What the other team sends and what it wants. */
  give: string[];
  want: string[];
  why: string;
  /** Day it expires. */
  until: number;
}

/** A real player who hasn't been drafted yet in a past-era save: [id, name, position, second position, number, birth year, height, weight, draft year, overall pick (0 = undrafted), best overall, skills in NATTRS order, tendencies us/t3/rim/fd]. */
export type FutureMan = [string, string, NPos, NPos | 0, string, number, number, number, number, number, number, number[], [number, number, number, number]];

/** What belongs to one GM rather than to the league: his desk, his offers, his scouting. */
export interface Seat {
  inbox: Inbox[];
  offers: TradeOffer[];
  assist: AssistSwitches;
  job: NbaSave["job"];
  scout: number;
  gp?: { feed?: string; dbl?: string };
  talks?: NbaSave["talks"];
  off?: Pick<OffState, "offers" | "seen" | "pol" | "rep" | "sl" | "sheets">;
  /** His read on the draft class: [how much he knows, starred, place on his own board]. */
  board?: Record<string, [number, 0 | 1, number?]>;
}

/** Following one player's career inside a save. */
export interface Story {
  id: string;
  /** Season it started, and this season's targets (kept with how they turned out). */
  since: number;
  goals: { k: string; v: number; t: string; done?: 1 }[];
  /** What he's working on, and since which day. */
  work: string;
  /** A moment waiting for an answer, the ones already used, and the day of the last one. */
  ask?: { k: string; d: number };
  used: string[];
  last: number;
  /** The career so far, newest first. */
  log: { s: number; d: number; t: string }[];
  /** Finished: he retired. */
  over?: 1;
}

export interface AllStar {
  /** Twelve a side, starters first (player ids), East then West. */
  teams: string[][];
  score?: [number, number];
  mvp?: { id: string; x: string };
  three?: { id: string; x: string };
  dunk?: { id: string; x: string };
}

export interface OffState {
  step: "recap" | "lottery" | "draft" | "options" | "fa" | "summer" | "camp";
  /** Draft order once the lottery has run: [round, pick in round, team whose record made the pick, how it changed hands]. The owner is read from the pick itself, so draft-night trades show. */
  slots?: [number, number, number, string?][];
  lottery?: { t: number; odds: number; pick: number; before: number }[];
  /** Picks made: [pick number, team, player id]. */
  picks?: [number, number, string][];
  /** Free agency: day of the signing period (0 = the moratorium), and the user's standing offers. */
  faDay?: number;
  offers?: { id: string; y: number[]; opt?: "P" | "T"; exc: string }[];
  /** Things already shown or decided this offseason. */
  seen?: Record<string, 1>;
  /** What the user's own players did with their player options: [player id, stayed, the reason]. */
  pol?: [string, boolean, string][];
  /** The last day of free agency: who signed where, and what became of the user's offers. */
  rep?: { d: number; signed: { id: string; t: number; first: number; years: number }[]; missed: { id: string; why: string }[] };
  /** Summer League results for the user's team. */
  sl?: { w: number; l: number; lines: { id: string; g: number; pts: number; reb: number; ast: number }[] };
  /** Retirements this summer (names for the recap). */
  ret?: { n: string; id: string; t: number; age: number; ovr: number }[];
  /** Offer sheets to the user's restricted free agents waiting on a match. */
  sheets?: { id: string; from: number; y: number[] }[];
}

export interface LiveState {
  gid: number;
  /** Possession reached (so a reopened game picks up where it was). */
  at?: number;
  mode: "watch" | "coach";
  /** Coaching moves so far: possession number and the move. */
  acts: [number, CoachAct][];
  /** A game he is playing himself, as it stood when last written down (play/stretch.ts). */
  /** `gold`: begun since gold free throws by hand always go in (play/ft-line.ts); a game without it finishes by the old ones. */
  stand?: { game: Stand; five?: [number[], number[]]; gold?: true };
  /** A game he is playing himself (play/franchise.ts): it goes on in the game screen, not the bench's. */
  play?: true;
  /**
   * Begun by hand in the new look with the newer rules: free throws by the free-throw rating, the computer's late-game coaching, passes to the man
   * pointed at. A game half played before them goes on without.
   */
  byFt?: true;
  /** Begun since the computer's players play like the men they are (`ArcadeRules.like`). A game half played without it finishes as it started. */
  like?: true;
}

export interface AssistSwitches {
  rotation: boolean;
  roster: boolean;
  scout: boolean;
  resign: boolean;
  fa: boolean;
  draft: boolean;
  gleague: boolean;
}

export interface NbaSettings {
  /** Trade difficulty: how much extra the other team wants (0 easy … 2 hard). */
  diff: 0 | 1 | 2;
  /** Stop "sim to my next decision" on key nights. */
  keyStop: boolean;
  /** Injuries on. */
  inj: boolean;
  /** The owner can fire you. */
  fire: boolean;
  /** Sandbox: no money rules enforced on the user's team. */
  sandbox?: boolean;
}

export interface NbaSave {
  /** 1 = the computer's rebuilding teams play their young men (youth.ts). */
  youth?: 1;
  v: number;
  sport: "nba";
  slot: number;
  seed: number;
  created: number;
  updated: number;
  /** The user's team, the season (year it ends), today, and where the calendar is. */
  team: number;
  season: number;
  day: number;
  phase: Phase;
  /** This season's cap ($K) and the first season of the save. */
  cap: number;
  first: number;
  teams: NTeam[];
  players: NPlayer[];
  fo: Front[];
  games: NGame[];
  /** Box scores kept: the user's games and every playoff game this season. */
  box: Record<number, NBox>;
  picks: NPick[];
  news: NNews[];
  po?: Playoffs;
  off?: OffState;
  hist: SeasonHist[];
  /** This season's awards once the regular season ends. */
  aw?: SeasonAwards;
  inbox: Inbox[];
  offers: TradeOffer[];
  live?: LiveState;
  assist: AssistSwitches;
  settings: NbaSettings;
  /** The starting league's ratings by rank (best first). Each summer the league is nudged back toward this spread so star counts hold steady over decades. */
  norm: number[];
  /** The starting league's average skills and tendencies among rotation players, held steady the same way (so the game doesn't drift toward all shooting or no threes). */
  normA: Record<string, number>;
  /** Next id for generated players, games and inbox items. */
  nid: number;
  /** In-season tournament state for the season (see cup.ts). */
  cup?: { groups: number[][]; done?: 1; champ?: number; mvp?: string };
  /** All-Star weekend this season. */
  asg?: AllStar;
  /** Players waiting to talk to the user. */
  talks?: { p: string; k: "min" | "win" | "req"; d: number }[];
  /** Coaches looking for a job. */
  coaches?: NCoach[];
  /** Deadline day: hours played so far and what happened in each. */
  dl?: { s: number; h: number; log: string[] };
  /** The user's game plan: who to run it through and who to double-team (player ids). Stays until changed. */
  gp?: { feed?: string; dbl?: string };
  /** Veterans just bought out: who, and the day he picks a team. */
  bo?: { id: string; by: number }[];
  /** Scouting points the user has to spend, and how many he earns a week. */
  scout: number;
  /** League-level changes made in the save: expansion, votes, rule changes (see expansion.ts / votes.ts). */
  lg: {
    /** Expansion: the summer the new teams stock their rosters, the clubs, and how far along it is (1 approved, 2 drafting, 3 done). */
    exp?: { y: number; teams: number[]; step: 1 | 2 | 3; prot: string[]; run?: number; names: [string, string]; taken: [number, string][]; pool: string[] };
    votes: { s: number; k: string; yes: boolean; t: string }[]; lottery: "321" | "flat" | "classic"; playIn: boolean; cupOn: boolean; pending?: { k: string; t: string; x: string; pro: string; con: string }; last?: { t: string; yes: number; no: number; pass: boolean; mine?: boolean } };
  /** Single-game and season records set in this save: key → [value, player name, team, season]. */
  rec: Record<string, [number, string, number, number]>;
  /** Era the save started in when it isn't today's league (label for screens). */
  era?: string;
  /** How the game was played then: a shift in shooting and how much longer a possession took. */
  eraK?: { off: number; slow: number };
  /** 1 = a franchise started on the new owner goals (new look, Dec 31 on). */
  goals2?: 1;
  /** The blocks mend is on for this franchise (the word "blocks" when it was started). */
  blk2?: 1;
  /** 2 = started on the new overalls (pack 2): the computer holds to the trade rules. */
  ratings?: 2;
  /** The same for the fouls mend (the word "fouls"). */
  ft2?: 1;
  /** Past eras: real players still to be drafted, by draft year, with where their careers topped out. */
  future?: FutureMan[];
  /** One-player story mode state (see story.ts). */
  story?: Story;
  /** Friends league this save belongs to: the teams people run, and (on the server only) what each GM keeps to himself. See seats.ts. */
  league?: { id: string; name: string; gms: number[]; seats?: Record<number, Seat> };
  /**
   * Career mode (src/lib/career/nba/world): nobody runs a team here. `team` is only the club he's with, every front
   * office is the computer's, and nothing is written to "you".
   */
  watch?: 1;
  /** Career mode: the created player. He picks his own deals and retires when he says so; his ratings come from the career. */
  hold?: string;
  /** The user's own job: seasons here, standing with the owner (0–100). */
  job: {
    since: number;
    trust: number;
    fired?: 1;
    offers?: number[];
    /** What the owner asked for this season and the payroll he'd like you to stay under ($K). */
    goal?: JobGoal;
    /** The goal he judged last season (new goals never ask for the same twice running). */
    judged?: JobGoal;
    budget?: number;
    /** The owner's verdict on the season just finished. */
    review?: { from: number; to: number; x: string[] };
    /** Last season the user changed systems during the schedule. */
    sysS?: number;
  };
  /** Players retired with honors (Hall of Fame). */
  hof: { id: string; n: string; s: number; pts: number; hon: number; t: number }[];
  /** Career lines of notable retired players, so record books keep them. */
  ret: { id: string; n: string; cs: NStat; hon?: string[] }[];
}

// ---------------------------------------------------------------- read helpers

const idCache = new WeakMap<NPlayer[], { n: number; m: Map<string, number> }>();
/** A player's index in the save's list, by id. */
export function indexOfId(save: Pick<NbaSave, "players">, id: string): number {
  let c = idCache.get(save.players);
  if (!c || c.n !== save.players.length) {
    c = { n: save.players.length, m: new Map(save.players.map((p, i) => [p.id, i])) };
    idCache.set(save.players, c);
  }
  return c.m.get(id) ?? -1;
}
export function byId(save: Pick<NbaSave, "players">, id: string | undefined): NPlayer | undefined {
  if (!id) return undefined;
  const i = indexOfId(save, id);
  return i >= 0 ? save.players[i] : undefined;
}

/** Everyone under contract to a team (15-man roster, two-ways and players sent to the G League). */
export function rosterOf(save: Pick<NbaSave, "players">, t: number): NPlayer[] {
  return save.players.filter((p) => p.t === t);
}
export const standardOf = (save: Pick<NbaSave, "players">, t: number) => save.players.filter((p) => p.t === t && p.r !== "tw");
export const twoWaysOf = (save: Pick<NbaSave, "players">, t: number) => save.players.filter((p) => p.t === t && p.r === "tw");
export const freeAgents = (save: Pick<NbaSave, "players">) => save.players.filter((p) => p.t === -1);
export const isHurt = (p: NPlayer) => !!p.inj && p.inj.d > 0;

/** Salary for a season ($K), 0 if his deal doesn't reach it. */
export function salaryIn(p: NPlayer, season: number): number {
  const c = p.c;
  if (!c) return 0;
  const i = season - c.s;
  return i >= 0 && i < c.y.length ? c.y[i]! : 0;
}
/** Seasons left on his deal including this one. */
export function yearsLeft(p: NPlayer, season: number): number {
  const c = p.c;
  if (!c) return 0;
  return Math.max(0, c.s + c.y.length - season);
}
/** Last season his contract covers. */
export const lastYear = (p: NPlayer) => (p.c ? p.c.s + p.c.y.length - 1 : 0);

export const pickKey = (p: NPick) => `pk:${p.y}:${p.r}:${p.o}`;
export function findPick(save: Pick<NbaSave, "picks">, key: string): NPick | undefined {
  return save.picks.find((p) => pickKey(p) === key && !p.sw);
}

/** Is a person running this team? (The user's team, or any GM's in a friends league.) */
export const isUser = (save: Pick<NbaSave, "team" | "league" | "watch">, t: number) => (!save.watch && t === save.team) || !!save.league?.gms.includes(t);
const HELP: AssistSwitches = { rotation: true, roster: false, scout: false, resign: false, fa: false, draft: false, gleague: true };
/** Which jobs a GM has handed to his staff. */
export const assistOf = (save: NbaSave, t: number): AssistSwitches => (t === save.team ? save.assist : (save.league?.seats?.[t]?.assist ?? HELP));
/** A person runs the team and hasn't handed this job to his staff, so nobody else should do it. */
export const handsOff = (save: NbaSave, t: number, job: keyof AssistSwitches) => isUser(save, t) && !assistOf(save, t)[job];

export function pushNews(save: NbaSave, n: Omit<NNews, "d" | "s">) {
  // In a friends league, a line written to "you" is only for the GM it's about.
  if (save.watch && /\b(you|your|you're)\b/i.test(`${n.t} ${n.x ?? ""}`)) return;
  const me = save.league && /\b(you|your|you're)\b/i.test(`${n.t} ${n.x ?? ""}`) ? { me: save.team } : {};
  save.news.unshift({ d: save.day, s: save.season, ...n, ...me });
  if (save.news.length > 420) save.news.length = 420;
}
export function pushInbox(save: NbaSave, item: Omit<Inbox, "id" | "d">, t = save.team) {
  if (save.watch) return;
  const box = t === save.team ? save.inbox : save.league?.seats?.[t]?.inbox;
  if (!box) return;
  box.unshift({ id: save.nid++, d: save.day, ...item });
  if (box.length > 60) box.length = 60;
}

/** Per-game number from a stat line, one decimal. */
export const per = (total: number, gp: number) => (gp > 0 ? Math.round((total / gp) * 10) / 10 : 0);
export const pct = (m: number, a: number) => (a > 0 ? m / a : 0);
export function statLine(s: NStat): string {
  if (!s.gp) return "No games yet";
  return `${per(s.pts, s.gp)} pts, ${per(s.orb + s.drb, s.gp)} reb, ${per(s.ast, s.gp)} ast`;
}
export type { NBox };
