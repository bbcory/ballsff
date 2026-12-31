/**
 * Rebuild (football franchise sim) — shared shapes. Pure types only.
 *
 * Plan: Claude doc "BB Sports — Rebuild Mode Master Plan (football franchise sim)".
 * Phase 1 = ratings, rosters, lineup/depth chart, the play-by-play game sim and a
 * full season (regular season + playoffs). Contracts, trades, injuries, the
 * offseason and the draft arrive in later phases and extend these shapes.
 */

/** Positions the engine plays. Long snappers are left out (special teams are simulated as a unit). */
export type Pos = "QB" | "RB" | "WR" | "TE" | "OT" | "IOL" | "EDGE" | "IDL" | "LB" | "CB" | "S" | "K" | "P";

/** Every attribute key. A player carries only the ones his position uses (see POS_ATTRS). */
export type AttrKey =
  | "spd" // speed
  | "acc" // acceleration
  | "str" // strength
  | "agi" // agility
  | "awr" // awareness
  | "ths" // short accuracy
  | "thm" // medium accuracy
  | "thd" // deep accuracy
  | "thp" // arm power
  | "tup" // throwing under pressure
  | "tor" // throwing on the run
  | "vis" // ball-carrier vision
  | "elu" // elusiveness
  | "pow" // power / breaking tackles
  | "bsc" // ball security
  | "cth" // catching
  | "rte" // route running
  | "rel" // release off the line
  | "cit" // contested catch
  | "yac" // after the catch
  | "pbk" // pass blocking
  | "rbk" // run blocking
  | "prp" // pass rush power
  | "prf" // pass rush finesse
  | "rsh" // run stopping / block shedding
  | "tak" // tackling
  | "pur" // pursuit
  | "man" // man coverage
  | "zon" // zone coverage
  | "prs" // press
  | "bsk" // ball skills
  | "bli" // blitzing
  | "kpw" // kick / punt power
  | "kac"; // kick / punt accuracy

export type Attrs = Partial<Record<AttrKey, number>>;

/** Where a player sits: active 53, practice squad, injured reserve, or free agent (team -1). */
export type RosterStatus = "act" | "ps" | "ir" | "fa";

/**
 * A contract in thousands of dollars, by season starting at `s`:
 * base salary, signing-bonus proration and guaranteed base (see contracts.ts).
 */
export interface Contract {
  s: number;
  base: number[];
  pro: number[];
  gtd: number[];
  /** Rookie-scale deal. */
  rk?: 1;
  /** One-year tag: franchise, transition, or restricted free agent tender. */
  tag?: "F" | "T" | "R";
  /** First-round fifth-year option already picked up. */
  opt?: 1;
  /** Real contract (OverTheCap) rather than app-made. */
  real?: 1;
}

export interface Injury {
  /** Plain-language injury ("High ankle sprain"). */
  t: string;
  /** Games he'll miss from now (0 = healthy again). 99 = rest of the season. */
  w: number;
  /** Week he got hurt (or 0 for injuries that came with the starting rosters). */
  at: number;
}

/** Development speed, Slow (0) … Superstar (4). */
export type Dev = 0 | 1 | 2 | 3 | 4;

/** Season stat line. Every field optional so lines stay small. */
export interface StatLine {
  gp?: number;
  /** Passing: completions, attempts, yards, TDs, interceptions, sacks taken, sack yards lost. */
  pc?: number;
  pa?: number;
  py?: number;
  ptd?: number;
  int?: number;
  sk?: number;
  sky?: number;
  /** Rushing: carries, yards, TDs, long, fumbles lost. */
  ra?: number;
  ry?: number;
  rtd?: number;
  rl?: number;
  fum?: number;
  /** Receiving: targets, receptions, yards, TDs, long. */
  tg?: number;
  rc?: number;
  wy?: number;
  wtd?: number;
  wl?: number;
  /** Defense: tackles, tackles for loss, sacks, interceptions, passes defended, forced fumbles, defensive TDs. */
  tk?: number;
  tfl?: number;
  sks?: number;
  dint?: number;
  pd?: number;
  ff?: number;
  dtd?: number;
  /** Kicking: FG made/att, long, XP made/att. */
  fgm?: number;
  fga?: number;
  fgl?: number;
  xpm?: number;
  xpa?: number;
  /** Punting: punts, gross yards, inside the 20. */
  pn?: number;
  pny?: number;
  pi20?: number;
}

export type StatKey = keyof StatLine;

export interface Player {
  /** Stable ID: nflverse gsis id for real players, "g-…" for generated ones (later phases). */
  id: string;
  /** Full name. */
  n: string;
  p: Pos;
  /** Team index into the league's teams, -1 = free agent. */
  t: number;
  /** Jersey number ("" if unknown). */
  j: string;
  /** Age at the start of the save's season. */
  age: number;
  /** Height (inches), weight (pounds). */
  ht: number;
  wt: number;
  col: string;
  /** Seasons of NFL experience. */
  exp: number;
  /** Draft year, round, overall pick (0 = undrafted). */
  dy: number;
  dr: number;
  dp: number;
  /** Headshot URL and ESPN athlete id ("" when none). */
  h: string;
  e: string;
  /** Overall right now (40–99). */
  ovr: number;
  /** True ceiling (hidden from the user outside Sandbox). */
  pot: number;
  /** Development trait, 0–3: Standard, Riser, Blue-Chip, Cornerstone (traits.ts). The data pack's older 0–4 speeds are replaced when a save is made. */
  dev: Dev;
  /** A way of playing that is his alone (career/tale/cast.ts). "up": he goes up for every ball there is time to go up for. */
  way?: "up";
  /** Play-style label (e.g. "Field General"). */
  arch: string;
  a: Attrs;
  st: RosterStatus;
  /** Contract (none = free agent without a deal). */
  k?: Contract;
  inj?: Injury;
  /** Week he went on injured reserve (IR needs 4 games before a return). */
  irAt?: number;
  /** Injury-prone (a medical flag from the draft or a major injury). */
  fr?: 1;
  /** Overall at the end of each offseason: [league year, overall]. */
  rh?: [number, number][];
  /** Draft prospects only: what's known about him before the draft. */
  pr?: ProspectInfo;
  /** Trust in you, 0–100 (your players; 60 when unset). */
  tr?: number;
  /** Holding out (doesn't play), weeks out so far, and you chose to wait him out. */
  ho?: 1;
  hw?: number;
  hwait?: 1;
  /** Asked to be traded (open request). */
  td?: 1;
  /** How well his development trait is known, 0–100 (traits.ts; unset = worked out from experience). */
  dk?: number;
  /** Field time: games of proof toward his abilities (a start counts 1; traits.ts). */
  ft?: number;
  /** Rating points gained or lost during this season, taken out of the offseason change. */
  ig?: number;
}

/** A draft prospect's scouting file. True ratings are the player's own; this is what the board shows. */
export interface ProspectInfo {
  /** Draft year. */
  y: number;
  /** Consensus board rank (1 = best). */
  rk: number;
  /** How well your scouts know him, 0–100. */
  kn: number;
  /** Real prospect (from a public big board) rather than generated. */
  real?: 1;
  /** Combine numbers once the combine has happened: 40 time, bench reps, vertical, 3-cone. */
  comb?: { f: number; b: number; v: number; c: number };
  /** Combine numbers much better than his tape. */
  ww?: 1;
  /** Medical flag: less durable than he looks. */
  med?: 1;
  /** Bust risk: his potential is well below what the consensus thinks. */
  red?: 1;
  /** Overall the consensus believes he is (what everyone sees before scouting). */
  seen: number;
  /** Potential the consensus believes. */
  seenPot: number;
}

export interface Team {
  /** Abbreviation (nflverse: LA = Rams). */
  ab: string;
  /** Full name and nickname. */
  n: string;
  nick: string;
  conf: "AFC" | "NFC";
  /** Division name without the conference ("East"). */
  div: string;
  /** Primary and secondary colors "#rrggbb". */
  c: string;
  c2: string;
}

/** Depth chart: an ordered list of player IDs per position. */
export type DepthChart = Partial<Record<Pos, string[]>>;

export interface ScheduledGame {
  id: string;
  week: number;
  /** Team indexes. */
  h: number;
  a: number;
  /** Scores once played. */
  hs?: number;
  as?: number;
  ot?: boolean;
  /** The two-minute drill (drill.ts): starts late and ends with his drive. Only on a throwaway save. */
  drill?: 1;
  /** Played for real before the save began (box score not available). */
  real?: boolean;
  /** Playoff round: 1 Wild Card, 2 Divisional, 3 Conference, 4 Super Bowl. */
  po?: number;
}
