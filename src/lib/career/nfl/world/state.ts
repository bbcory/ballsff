/**
 * Career · Football world — the shape of the world kept inside the career save (WorldKit's `W`).
 * Plain JSON. Rosters of made-up teams are rebuilt from the seed when needed; only his own team's is kept.
 */
import type { Player } from "@/lib/rebuild/types";
import type { RebuildSave } from "@/lib/rebuild/season";
import type { MateBook } from "../../box";
import type { BoxScore, DraftPick, Person, SeasonLine, Squad, Stage, Guy } from "../../contract";
import type { Prospect } from "../../prospect";
import type { TaleWorld } from "../tale/friend";
import type { Rec } from "./league";

export const WORLD_VERSION = 1;

/** A team as the screens show it. */
export interface TeamTag {
  name: string;
  ab: string;
  c: string;
  c2: string;
}

/** One game on his schedule. */
export interface SchedGame {
  /** Todo id of the game ("g:2027:hs:3"). */
  id: string;
  /** Week label for the screens. */
  when: string;
  vs: TeamTag;
  /** The opponent's strength (average starter). */
  str: number;
  home: boolean;
  neutral?: boolean;
  kind: "reg" | "conf" | "title" | "bowl" | "po" | "showcase";
  /** Name of the game (a rivalry, a bowl, a playoff round). */
  name?: string;
  /** How many scouts / what is on the line, one line for the pre-game screen. */
  stakes?: string;
  res?: { us: number; them: number; won: boolean; grade: number; mode: string; line: string };
}

export interface SeasonRun {
  year: number;
  games: SchedGame[];
  /** His totals this season by stat key. */
  stats: Record<string, number>;
  gp: number;
  gs: number;
  grades: number[];
  /** Weeks out hurt still to go. */
  hurt: number;
  /** Did the weekly choice this week (index of the game it goes with). */
  chose: number[];
  /** Did the weekly drill (index of the game it goes with). */
  drilled?: number[];
  /** This season's box scores by game id (gone with the season), and his teammates' totals from them. */
  boxes?: Record<string, BoxScore>;
  mates?: MateBook;
}

export interface Coach {
  name: string;
  /** 0…100. */
  trust: number;
  /** Years at the school. */
  yrs: number;
  /** 0…100: how hot his seat is. */
  seat?: number;
}

export interface HsState {
  team: TeamTag;
  str: number;
  /** 2.0…5.0, moves with play. */
  stars: number;
  starsLine: number[];
  /** School ab → interest 0…100. */
  interest: Record<string, number>;
  offers: string[];
  visits: string[];
  top3: string[] | null;
  signed: string | null;
  /** A coach's promise made in recruiting ("start as a freshman"). */
  promise: Record<string, string>;
  /** School ab → where he'd stand on its depth chart at his position as a freshman, as he is today. */
  spot?: Record<string, number>;
  coach: Coach;
  /** Schools that saw him up close at a weekend camp: each likes him a bit more from then on. */
  camps?: string[];
  /** New offers rule: the ones that took theirs back (they don't ask again), and the ones he held before it came in (those are never taken). */
  /** His position, for what the signing list says about his place (new offers rule). */
  pos?: string;
  pulled?: string[];
  kept?: string[];
  run: SeasonRun;
}

export interface ColState {
  ab: string;
  /** Seasons played (0 before the first). */
  played: number;
  /** Seasons since high school. */
  years: number;
  redshirt: boolean;
  usedRedshirt: boolean;
  str: number;
  roster: Player[];
  /** Win-the-job (win-job.ts): what he has earned on top of his ratings, camp's line, and whether the man ahead has been out. */
  boost?: number;
  camp?: string;
  opened?: boolean;
  /** Ids at his position, first = starter (his own id "me-…" included). */
  depth: string[];
  /** The rival at his position: same class, same spot. */
  rival: string;
  coach: Coach;
  pos: Coach;
  /** A promise from recruiting or the portal and the week it has to come true by. */
  promise?: { what: string; by: number; kept?: boolean };
  run: SeasonRun;
  /** Every school's strength and record this season. */
  strength: Record<string, number>;
  table: Record<string, Rec>;
  /** Next week to play in the whole league (1-based). */
  week: number;
  /** The weekly top 25, newest last (his team's rank each week, null = unranked). */
  ranks: (number | null)[];
  champs: string[];
  field?: string[];
  /** Post-season games still alive: playoff bracket by round. */
  bracket?: string[][];
  champion?: string;
  phase: "season" | "post" | "awards" | "offseason";
  /** Choices waiting in the offseason. */
  portal?: string[];
  /** Awards this season (ids). */
  awards: string[];
  transfers: number;
  /** Where his old head coach went (the portal can follow him). */
  coachLeftFor?: string;
}

export interface PreState {
  /** Combine numbers once run. */
  combine?: Record<string, number>;
  combineGrade?: string;
  /** How each combine event went when he played it, 0…100. */
  scores?: Record<string, number>;
  interviews: Record<string, number>;
  /** What he answered in each team's room (tale/call.ts reads it back to him). */
  said?: Record<string, string>;
  workouts: string[];
  agent?: string;
  showcase?: SchedGame;
  done: string[];
}

export interface ProState {
  /** Today's real Rebuild league at its real date (never shifted to fit him). */
  league: RebuildSave;
  /** His team index last time we looked (to see moves). */
  t: number;
  /** Contract years left, last time we looked. */
  seasons: number;
  /** Chose this week (season:week). */
  chose: string[];
  /** Did the weekly drill (season:week). */
  drilled?: string[];
  /** Asked for a trade (season). */
  ask?: number;
  /** Offers when his deal ran out (team index → [years, apy $K]). */
  offers?: { t: number; years: number; apy: number }[];
  /** How often he has waited for a better call this summer. */
  waited?: number;
  /** What he has tapped in the contract talks that are open (lib/career/talks.ts). */
  talk?: import("../../talks").Act[];
  retired?: boolean;
  /** Season-by-season pro lines already filed. */
  filed: number[];
  /** Awards and records the league gave him (ids already turned into facts). */
  seen: string[];
  phase?: "season" | "decide";
  /** Offseason decisions already made this year ("retire", "contract", "trade"). */
  decided?: string[];
  /** Games started by league season (the league keeps games played only). */
  starts?: Record<string, number>;
  /** His own totals by league season, from the games he played (regular season and playoffs). */
  lines?: Record<string, { gp: number; gs: number; stats: Record<string, number> }>;
  /** Seasons in a row he finished without a team. */
  unsigned?: number;
  /** Starter or backup as last reported, and a change waiting a second week before it's news. */
  role?: { now: "starter" | "backup"; pending?: "starter" | "backup" };
  /** One league season's box scores of his team's games, by the league's game id, and which season (emptied at the next season's first game). */
  boxes?: Record<string, BoxScore>;
  boxYear?: number;
}

/** A guy as the world keeps him. `src` is his id on the roster he plays on (a box score line's id). */
export interface GuyState extends Guy {
  src: string;
  /** The fall of his senior year of high school. */
  cls: number;
  /** Asked to come along already (once per move). */
  asked?: boolean;
  /** Where he signs if nobody talks him out of it. */
  bound?: string;
}

export interface NflWorld {
  /** How he was recruited, kept from signing day for the scenes that bring it back (tale/recruit.ts). */
  came?: { stars: number; offers: number; pulled: string[]; ab: string; walkon: boolean; job?: boolean };
  /** Made since the mends from two whole readings: a quiet offseason is one screen. */
  sight?: true;
  /** The season said to be his last one (late.ts). */
  lastRun?: number;
  /** The season he was first told his years are running out (late.ts). */
  warned?: number;
  /** The season his number was last asked about (number-choice.ts). */
  numAsked?: number;
  /** Made with the short school (arcade): two high school games, and the draft open after one college season. */
  short?: true;
  /** New look, made since Dec 30, 2026: no high school on his schedule has his own school's nickname. */
  apart?: true;
  /** Made with more injuries to him (lib/injuries-more.ts). */
  bumps?: true;
  /** New look, careers made since Dec 31, 2026: streaks are spoken of, and a man who neither starts nor helps isn't kept (hard-truths.ts). */
  hard?: true;
  stand?: import("../../hard-truths").Standing;
  /** New look, careers made since Dec 31, 2026: elite and small schools feel different (school-life.ts). */
  schools?: true;
  /** Who at which school has said their piece. */
  talked?: string[];
  /** Made since Dec 28, 2026. (A title is filed once and nobody but him signs his contract: from Dec 29 on that holds for every career, so nothing asks for this any more.) */
  own?: true;
  /** Where each rotating line is up to (run.ts turn). */
  said?: Record<string, number>;
  v: number;
  /** The new story (tale/): his friend and his rival in this world. Missing = a career without it. */
  tale?: TaleWorld;
  seed: number;
  /** The year of his senior season of high school. */
  start: number;
  year: number;
  stage: Stage;
  origin: string;
  /** Careers where nobody picked an origin (`origin` is "open"): his nights and the name they gave him. */
  prospect?: Prospect;
  /** Counts every action, so seeds never repeat. */
  n: number;
  /** How many people follow him. */
  followers: number;
  /** Injuries so far (the draft's health part). */
  injuries?: number;
  hs?: HsState;
  col?: ColState;
  pre?: PreState;
  pro?: ProState;
  /** Every finished season. */
  hist: SeasonLine[];
  /** His team in every finished season: who he played with and what they did. */
  squads?: Squad[];
  /** His guys: teammates and rivals followed for the whole career (guys.ts). */
  guys?: GuyState[];
  /** What each teammate has done WITH him this season, by roster id (guys.ts `linkOf`). */
  links?: Record<string, number>;
  /** A school he has just signed with or transferred to, while he can still ask his guys to come. */
  pitch?: string;
  cast: Person[];
  /** Each college season's score for the draft grade's production part. */
  prod?: { year: number; sc: number; power: boolean; gs: number }[];
  /** The draft view's weekly graph. */
  mocks: { when: string; pick: number | null }[];
  night?: DraftPick[];
  /** The facts the Hall of Fame vote counts (awards, titles, records), kept by the world as they happen. */
  factLog?: { k: string; v?: number | string }[];
  /** Hall of Fame vote inputs, once he retires. */
  hof?: { score: number; inputs: { k: string; t: string; v: number }[]; result: "in" | "out"; pct?: number };
}
