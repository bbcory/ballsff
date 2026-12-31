/**
 * Rebuild NBA (basketball franchise sim) — shared shapes. Pure types and tiny helpers only.
 *
 * Plan: Claude doc "BB Sports — Rebuild NBA Master Plan". Everything basketball lives under
 * src/lib/rebuild/nba/ and src/components/rebuild/nba/ so football's files stay untouched.
 * Money is in thousands of dollars ($K). A season is named by the year it ends (2027 = 2026-27).
 */

export type NPos = "PG" | "SG" | "SF" | "PF" | "C";
export const NPOS: NPos[] = ["PG", "SG", "SF", "PF", "C"];
export const POS_NAME: Record<NPos, string> = { PG: "Point guard", SG: "Shooting guard", SF: "Small forward", PF: "Power forward", C: "Center" };

/** Skills, 25–99. */
export type NAttr =
  | "ins" // finishing at the rim
  | "mid" // mid-range shooting
  | "tp" // three-point shooting
  | "ft" // free throws
  | "hnd" // ball handling (keeps turnovers down)
  | "pas" // passing / playmaking
  | "orb" // offensive rebounding
  | "drb" // defensive rebounding
  | "idf" // interior defense
  | "pdf" // perimeter defense
  | "stl" // steals
  | "blk" // shot blocking
  | "ath" // athleticism
  | "iq"; // feel for the game
export const NATTRS: NAttr[] = ["ins", "mid", "tp", "ft", "hnd", "pas", "orb", "drb", "idf", "pdf", "stl", "blk", "ath", "iq"];
export const ATTR_NAME: Record<NAttr, string> = {
  ins: "Finishing",
  mid: "Mid-range",
  tp: "Three-point shot",
  ft: "Free throws",
  hnd: "Ball handling",
  pas: "Passing",
  orb: "Offensive boards",
  drb: "Defensive boards",
  idf: "Interior defense",
  pdf: "Perimeter defense",
  stl: "Steals",
  blk: "Shot blocking",
  ath: "Athleticism",
  iq: "Feel for the game",
};
export type NAttrs = Record<NAttr, number>;

/**
 * How he plays (not how well), 0–99: usage (share of his team's possessions he finishes),
 * share of his shots that are threes, share of his twos taken at the rim, how often he draws fouls.
 */
export interface NTend {
  us: number;
  t3: number;
  rim: number;
  fd: number;
}

/** A stat line (totals). Rates are worked out when shown. */
export interface NStat {
  gp: number;
  gs: number;
  min: number;
  pts: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  orb: number;
  drb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  pf: number;
  pm: number;
}
export type NStatKey = keyof NStat;
export const STAT_KEYS: NStatKey[] = ["gp", "gs", "min", "pts", "fgm", "fga", "tpm", "tpa", "ftm", "fta", "orb", "drb", "ast", "stl", "blk", "tov", "pf", "pm"];
export const zeroStat = (): NStat => ({ gp: 0, gs: 0, min: 0, pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, orb: 0, drb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0, pm: 0 });
export function addStat(into: NStat, from: Partial<NStat> | undefined): NStat {
  if (from) for (const k of STAT_KEYS) into[k] += from[k] ?? 0;
  return into;
}

/** One past season on a player's card: [season, team abbreviation, gp, min, pts, reb, ast, stl, blk, fgm, fga, tpm, tpa, ftm, fta]. */
export type NYear = [number, string, number, number, number, number, number, number, number, number, number, number, number, number, number];

export interface NContract {
  /** First season the amounts cover. */
  s: number;
  /** Salary by season, $K. */
  y: number[];
  /** Option on the final season: P = the player decides, T = the team decides. */
  opt?: "P" | "T";
  /** rk = first-round rookie scale, min = minimum deal, tw = two-way, d10 = 10-day, max = maximum deal. */
  k?: "rk" | "min" | "tw" | "d10" | "max";
  /** Seasons (indexes into y) that are not guaranteed: waive him before then and they come off the books. */
  ng?: number[];
  /** Rookie scale: seasons (years) that are still team options waiting to be picked up. */
  to?: number[];
  /** No-trade clause. */
  ntc?: 1;
  /** From public salary data rather than made in the app. */
  real?: 1;
  /** Day of the season he signed (a newly signed player can't be traded right away). */
  at?: number;
  /** 10-day deals: the day it runs out. */
  end?: number;
}

export interface NInjury {
  /** Plain-language injury ("Sprained ankle"). */
  t: string;
  /** Days until he can play again. 999 = out for the season. */
  d: number;
}

/** Development trait, hidden until it's been seen enough: Standard, Riser, Blue-Chip, Cornerstone. */
export type NTrait = 0 | 1 | 2 | 3;

export interface NPlayer {
  /** ESPN athlete id for real players, "g…" for players the app made. */
  id: string;
  n: string;
  p: NPos;
  /** Second position he can play without a drop. */
  p2?: NPos;
  /** Team index; -1 free agent, -2 draft prospect, -3 retired. */
  t: number;
  j: string;
  /** Birth date as yyyymmdd. */
  bd: number;
  age: number;
  /** Height in inches, weight in pounds. */
  ht: number;
  wt: number;
  /** Seasons in the league before this one. */
  exp: number;
  /** College, club or country he came from. */
  col: string;
  /** Hometown. */
  from?: string;
  /** Draft: [year, round, pick]. Missing = undrafted. */
  dr?: [number, number, number];
  ovr: number;
  /** Where he can get to (hidden; screens show a read of it). */
  pot: number;
  a: NAttrs;
  td: NTend;
  c?: NContract;
  /** Where he sits on a team: the 15-man roster, a two-way slot, or sent down to the G League affiliate. */
  r?: "nba" | "tw" | "gl";
  inj?: NInjury;
  /** This season, this playoffs, and career before this season. */
  s: NStat;
  ps?: NStat;
  cs: NStat;
  /** Past seasons, newest first. */
  yrs?: NYear[];
  /** Development trait, how sure the read is (0–100) and games of real minutes toward it. */
  dev: NTrait;
  dk?: number;
  ft?: number;
  /** Seasons that count toward Bird rights with his team (3+ = full). */
  bird: number;
  /** How he feels about his situation, 0–100. */
  mo: number;
  /** Minutes a night he expects (set when he signs or as he grows). */
  want?: number;
  /** Tired legs, 0 (fresh) – 100. Builds with heavy minutes and back-to-backs. */
  fat?: number;
  /** Games this season on a two-way deal (50 is the limit). */
  twg?: number;
  /** Honors, newest last ("2027 MVP"). */
  hon?: string[];
  /** Draft prospects: scouting state. */
  pr?: NProspect;
  /** Restricted free agent: the team index that can match any offer. */
  rfa?: number;
  /** Free agent: the team he just left, which still holds his Bird rights until he signs elsewhere. */
  own?: number;
  /** Last salary he earned ($K), kept while he's a free agent (Bird-rights limits are set from it). */
  ls?: number;
  /** Rights held by a team while he plays overseas (draft and stash). */
  stash?: number;
  /** Last season's change in overall, with the reasons (shown in the offseason). */
  chg?: { d: number; why: string[] };
  /** Season totals with a previous team this season (after a trade), for the card. */
  hot?: number;
  /** Generated (not a real person). */
  gen?: 1;
  /** Has asked for a trade. */
  dem?: 1;
  /** A promise the user made him: what, the day it's judged, and his minutes and games when it was made. */
  prom?: { k: "min" | "help"; by: number; v: number; m: number; g: number };
}

export interface NProspect {
  /** Board rank among the class (1 = top). */
  rk: number;
  /** Class label: Fr., So., Jr., Sr. or Intl. */
  cl: string;
  /** How much the scouts know, 0–100. */
  kn: number;
  /** This season's college or club stat line so far. */
  line: NStat;
  /** Starred by the user. */
  star?: 1;
  /** The user's own board order (lower = higher). */
  my?: number;
  /** Scout flags found so far. */
  flag?: "gem" | "red";
  /** International prospect who may stay overseas if picked late. */
  intl?: 1;
  /** Draft year. */
  y: number;
  /** Career mode: what the league thinks he's worth (on the same scale as a rating), and what single teams add or take off. */
  v?: number;
  tv?: Record<number, number>;
}

export interface NTeam {
  /** ESPN team id. */
  k: number;
  ab: string;
  city: string;
  n: string;
  c: string;
  c2: string;
  /** 0 = East, 1 = West. */
  conf: 0 | 1;
  /** Division index 0–5 (Atlantic, Central, Southeast, Northwest, Pacific, Southwest). */
  div: number;
  /** Market size, 1 (small) – 5 (biggest). Moves free agents and the owner's budget. */
  mk: number;
  /** G League affiliate's name. */
  gl: string;
  /** Expansion team (added in the save). */
  exp?: 1;
}
export const DIV_NAME = ["Atlantic", "Central", "Southeast", "Northwest", "Pacific", "Southwest"];
export const CONF_NAME = ["East", "West"];

export interface NCoach {
  n: string;
  age: number;
  /** Offense, defense, player development, handling a locker room: 40–99. */
  off: number;
  def: number;
  dev: number;
  ppl: number;
  /** System he runs (see systems.ts). */
  sys: string;
  /** Seasons with this team, contract years left, salary $K. */
  yrs: number;
  left: number;
  sal: number;
  /** The system he came up with; running another one costs a little. */
  nat?: string;
  /** Career record. */
  w: number;
  l: number;
  real?: 1;
}

/** A draft pick that can be traded. */
export interface NPick {
  /** Draft year and round. */
  y: number;
  r: 1 | 2;
  /** Team whose record decides where it lands, and who owns it now. */
  o: number;
  t: number;
  /** Protected: if it lands in the top N, the original team keeps it and sends its second-round pick instead. */
  pr?: number;
  /** Swap right: the owner may swap its own first for this one if this one is better. The pick itself stays with `o` otherwise. */
  sw?: 1;
  /** Frozen: can't be traded (second-apron penalty). */
  fz?: 1;
}

export type GameKind = "reg" | "cup" | "cupko" | "cupf" | "pi" | "po" | "asg" | "sl" | "pre";

export interface NGame {
  id: number;
  /** Day of the season (0 = October 1 of the year the season starts). */
  d: number;
  h: number;
  a: number;
  hs?: number;
  as?: number;
  /** Overtime periods played. */
  ot?: number;
  /** reg by default. */
  k?: GameKind;
  /** Playoffs: round (1–4) and series slot; play-in: game label. */
  rd?: number;
  sr?: number;
  /** A game worth showing up for (rivalry, standings swing, a star's return). */
  key?: string;
}

/** One player's line in a box score: [player index, min, pts, fgm, fga, tpm, tpa, ftm, fta, orb, drb, ast, stl, blk, tov, pf, plus-minus, started]. */
export type BoxLine = number[];
export const BX = { i: 0, min: 1, pts: 2, fgm: 3, fga: 4, tpm: 5, tpa: 6, ftm: 7, fta: 8, orb: 9, drb: 10, ast: 11, stl: 12, blk: 13, tov: 14, pf: 15, pm: 16, gs: 17 } as const;

export interface NBox {
  id: number;
  h: number;
  a: number;
  /** Points by period, home then away. */
  q: [number[], number[]];
  hl: BoxLine[];
  al: BoxLine[];
  /** Short plain recap lines. */
  notes?: string[];
}

export interface NNews {
  /** A trade: the best overall that changed hands. */
  big?: number;
  d: number;
  s: number;
  k: "trade" | "sign" | "cut" | "inj" | "game" | "award" | "draft" | "dev" | "team" | "league" | "coach" | "owner" | "talk";
  t: string;
  /** Detail line. */
  x?: string;
  /** Team and player it's about. */
  tm?: number;
  p?: string;
  /** Friends leagues: only for this team's GM. */
  me?: number;
}

export const fullName = (t: NTeam | undefined) => (t ? `${t.city} ${t.n}` : "");
export const heightText = (inches: number) => `${Math.floor(inches / 12)}'${Math.round(inches % 12)}"`;
/** $K → "$12.4M" / "$850K". */
export function money(k: number): string {
  const a = Math.abs(k);
  const sign = k < 0 ? "-" : "";
  if (a >= 100_000) return `${sign}$${(a / 1000).toFixed(0)}M`;
  if (a >= 1000) return `${sign}$${(a / 1000).toFixed(1)}M`;
  return `${sign}$${Math.round(a)}K`;
}
export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
