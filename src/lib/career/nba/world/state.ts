/**
 * Career · Basketball world — the world a career carries: plain JSON inside the career save. Everything that can be
 * rebuilt from a seed (other schools' rosters, a made-up player's skills) is left out so it stays small.
 */
import type { Prospect } from "../../prospect";
import type { Minutes } from "./minutes";
import type { NbaSave } from "@/lib/rebuild/nba/save";
import type { DraftPick, Fact, FiledFact, GameResult, SeasonLine, Stage, Step } from "../../contract";
import type { Coach, Mate } from "./people";
import type { TaleWorld } from "../tale/world";

export interface Offer {
  s: number;
  /** How much they want him, 0…1. */
  hot: number;
  /** Where the coach says he'd start out. */
  role: "start" | "rotation" | "earn";
  need: number;
  visited?: 1;
  /** What the coach promised on the visit. */
  say?: "start" | "minutes" | "develop";
}

export interface HsState {
  /** New offers rule: the schools that took theirs back, and the ones he held before it came in (never taken). */
  pulled?: number[];
  kept?: number[];
  /** Taken onto the new rule part way: his stars never go under what he had then. */
  floor?: number;
  /** What he is playing through (new look): fewer minutes in the next game. */
  hurt?: string;
  school: string;
  c: string;
  c2: string;
  /** Games: opponent, result once played. */
  games: { opp: string; ab: string; c: string; c2: string; str: number; home: boolean; res?: [number, number]; note: string }[];
  mates: Mate[];
  coach: string;
  trust: number;
  /** Scouting score 0…100 behind the star rating, and the most stars he has had. */
  rs: number;
  step: "games" | "visits" | "top3" | "sign" | "signed" | "done";
  /** The school he signed with. */
  going?: number;
  offers: Offer[];
  top3: number[];
  visits: number;
  weekDone: { drill?: 1; choice?: 1 };
  gp?: number;
  stats?: Record<string, number>;
}

/** The last few weeks at a glance: his team's run (wins up, losses down), nights in a row at the end of the bench, recent grades. */
export interface Form {
  run: number;
  sat: number;
  g: number[];
}

export interface CGame {
  wk: number;
  opp: number;
  home: boolean;
  k: "non" | "conf" | "ct" | "nt";
  /** Round in a tournament. */
  rd?: number;
  rival?: 1;
  res?: [number, number];
  ot?: 1;
}

export interface Bracket {
  /** School ids still in, in bracket order; byes are −1. */
  alive: number[];
  rd: number;
  /** National: seed by school. */
  seed?: Record<number, number>;
  champ?: number;
}

export interface CollegeState {
  s: number;
  /** A season drawn in the new look: nobody three times, home and away (college.ts weekPairs). */
  fair?: 1;
  /** Class year 1…4. */
  yr: number;
  wk: number;
  ph: "season" | "ct" | "nt" | "review" | "decide" | "portal";
  coach: Coach;
  pos: { n: string; g: string; good: number };
  tr: { hc: number; ac: number };
  chem: number;
  acad: number;
  squad: Mate[];
  /** Every school this season: wins, losses, league wins, league losses, and standing now. */
  w: number[];
  l: number[];
  cw: number[];
  cl: number[];
  pr: number[];
  games: CGame[];
  stats: Record<string, number>;
  gp: number;
  gs: number;
  grades: number[];
  wins: { v: number; opp: number }[];
  weekDone: { drill?: 1; choice?: 1 };
  br?: Bracket;
  ntSeed?: number;
  finish?: string;
  promise?: "start" | "minutes" | "develop";
  /** Weeks left out with an injury. */
  hurt: number;
  hurtWhat?: string;
  awards: string[];
  /** Winning a place (win-job.ts): the rating points he has earned with the coaches, and whether the man ahead has been out. */
  boost?: number;
  /** Of those, the ones from mop-up nights (capped). */
  earnedUp?: number;
  opened?: true;
  lastRole: "starter" | "bench" | null;
  /** Games running in a role that isn't `lastRole` yet. */
  swap?: number;
  bench: number;
  portal?: Offer[];
  form?: Form;
  /** Coach gone this spring: where he went. */
  left?: { n: string; to?: number; fired?: 1 };
}

export interface PreState {
  step: "agent" | "show" | "combine" | "interview" | "pick" | "workout" | "stay" | "lottery" | "night" | "undrafted" | "done";
  agent?: string;
  /** Drill id → score 0…100. */
  ev: Record<string, number>;
  meas?: { ht: number; arm: number; wt: number; reach: number };
  asked: number[];
  /** Teams that have had him in. */
  met?: number[];
  says: number;
  work: number[];
  /** The score of his last private workout. */
  lastWork?: number;
  worked: number;
  tv: Record<number, number>;
  show?: number;
  chances?: { t: number; why: string }[];
}

export interface ProState {
  /** Week of the season the drill and the choice belong to. */
  wk: number;
  /** Contract drafted on, for the story. */
  drafted?: { pick: number; round: number; t: number };
  trust: number;
  chem: number;
  weekDone: { drill?: 1; choice?: 1; ask?: 1 };
  /** Where today's game is: with the club or its G League side. */
  gl?: { opp: number; home: boolean; day: number; str: number };
  glStats: Record<string, number>;
  glGp: number;
  glW: [number, number];
  /** Where he was at the start of the last step, to notice trades and cuts. */
  t: number;
  r?: string;
  ph: "summer" | "camp" | "season" | "review" | "deal" | "free" | "retire";
  sl?: { left: number; won: number };
  offers?: { t: number; first: number; years: number; way: string; opt?: "P" | "T"; min: number; why: string; k?: "ext" | "opt" | "tw" | "camp" }[];
  want?: "loyal" | "win" | "role" | "pay";
  honSeen: number;
  grades: number[];
  starter: boolean | null;
  /** Games running in a role that isn't `starter` yet. */
  swap?: number;
  asked?: 1;
  waits: number;
  /** What he has tapped in the contract talks that are open (lib/career/talks.ts). */
  talk?: import("../../talks").Act[];
  retireAsk?: 1;
  captain?: 1;
  form?: Form;
  cs: Record<string, number>;
  /** His club and its coach at the last step, to notice a firing. */
  cn?: [number, string, (0 | 1)?];
}

export interface HoopsWorld {
  /** Made with the short school (arcade): two high school games, and the story goes on at the draft. */
  short?: true;
  /** Signed with winning the job on (win-job.ts). Missing: signed before that, and his place goes as it did. */
  job?: true;
  v: 1;
  seed: number;
  /** The season's year (it ends in it), the same year the league is in. */
  season: number;
  stage: Stage;
  /** Counts every step taken, so nothing random repeats. */
  n: number;
  id: string;
  lg: NbaSave;
  home: string | null;
  origin: string;
  /** Careers where nobody picked an origin (`origin` is "open"): his nights and the name they gave him. */
  prospect?: Prospect;
  hs?: HsState;
  col?: CollegeState;
  pre?: PreState;
  pro?: ProState;
  hist: SeasonLine[];
  night?: DraftPick[];
  /** The weekly line of where the draft world has him. */
  mock: { when: string; pick: number | null }[];
  /** Part of a training point earned so far. */
  tp: number;
  /** Career bests in one game. */
  best: Record<string, number>;
  /** Minutes he has earned with this coach (minutes.ts). Missing in older careers and until he plays that way. */
  mins?: Minutes;
  /** Which line each day-off choice gave last, so none comes around early. */
  said?: Record<string, number>;
  /** Lines already said, as [times, the season of the last]. Only careers begun with the arcade look keep count. */
  lines?: Record<string, [number, number]>;
  /** A line is heard once, and again only ten years on (careers made since the mends). */
  sight?: true;
  /** The season said to be his last one (late.ts). */
  lastRun?: number;
  /** The season he was first told his years are running out (late.ts). */
  warned?: number;
  /** The season his number was last asked about (number-choice.ts). */
  numAsked?: number;
  /** New look, careers made since Dec 31, 2026: the Hall of Fame asks more (math.ts `HALL_MORE`). */
  hall?: true;
  /** Made with more injuries to him (lib/injuries-more.ts). */
  bumps?: true;
  /** New look, careers made since Dec 31, 2026: streaks are spoken of, and a man who neither starts nor helps isn't kept (hard-truths.ts). */
  hard?: true;
  stand?: import("../../hard-truths").Standing;
  /** New look, careers made since Dec 31, 2026: elite and small schools feel different (school-life.ts). */
  schools?: true;
  /** Who at which school has said their piece. */
  talked?: string[];
  /** Interview questions he has already been asked. */
  heard?: number[];
  /** Weeks missed to injuries over the career, for the health read. */
  missed: number;
  /** Games he and his rival both played, from his side (rival-nights.ts). */
  h2h?: { n: string; w: number; l: number };
  fans: number;
  fac: string[];
  hof?: { in: boolean; pct: number; pts: number };
  /** Everything he has won that a Hall of Fame voter counts, as it was filed. */
  book?: FiledFact[];
  /** The new story's side of the world (tale/world.ts). Missing in careers made before it. */
  tale?: TaleWorld;
}

/** A step, plus the games simmed on the way (skipping ahead): each one feeds growth like any simmed game. */
export type HStep = Step<HoopsWorld> & { results?: GameResult[] };

/** Everything a step gathers while it runs. */
export class Log {
  facts: Fact[] = [];
  notes: string[] = [];
  results: GameResult[] = [];
  points = 0;
  breaks = 0;
  wear: number | undefined;
  age: number | undefined;
  num: string | undefined;
  origin: string | undefined;
  fans: number | undefined;
  fact(k: string, v?: number | string, t?: string) {
    this.facts.push({ k, ...(v === undefined ? {} : { v }), ...(t ? { t } : {}) });
  }
  /** Files a finished game: the result once, and up to `max` things he did in it. */
  game(r: GameResult, vs: { name: string; ab: string }, max = 2, bar = 0) {
    const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
    const tight = r.moments.find((m) => m.k === "ot" || m.k === "close");
    this.fact(r.won ? "game.win" : "game.loss", vs.ab, tight ? `${cap(tight.text)} against ${vs.name}` : undefined);
    let n = 0;
    // A game played by hand names two of them its own way.
    const key = (k: string) => (k === "triple-double" ? "triple" : k === "big-night" ? ((r.stats["pts"] ?? 0) >= 40 ? "pts40" : "pts30") : k);
    for (const m of r.moments) {
      if (m.k === "ot" || m.k === "close" || m.k === "game.win" || m.k === "game.loss") continue;
      if (n >= max || (r.grade < bar && m.k !== "clutch" && m.k !== "dud")) continue;
      n++;
      const dud = m.k === "dud" || m.k === "game.dud";
      this.fact(dud ? "game.dud" : "game.big", m.k === "game.big" ? "big" : key(m.k), `${cap(m.text)} against ${vs.name}`);
    }
  }
  note(t: string) {
    if (t && !this.notes.includes(t)) this.notes.push(t);
  }
}

/** The two the new story names on every screen, in a career that has its chapters: the coach of the team that takes him, and his agent. */
export const CHAPTER_COACH = "Coach Renner", CHAPTER_AGENT = "Vance";
