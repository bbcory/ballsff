/**
 * Rebuild NHL (hockey franchise sim) — shared shapes. Pure types and tiny helpers only.
 *
 * Plan: Claude doc "BB Sports — Rebuild NHL Master Plan". Everything hockey lives under
 * src/lib/rebuild/nhl/ and src/components/rebuild/nhl/ so football, NBA and MLB stay untouched.
 * Money is in thousands of dollars ($K). A season is named by the year it ends (2027 = 2026-27).
 * A day is a whole number counted from the first day of that season's regular season (day 0).
 */

export type HPos = "C" | "L" | "R" | "D" | "G";
export const HPOS: HPos[] = ["C", "L", "R", "D", "G"];
export const POS_NAME: Record<HPos, string> = { C: "Center", L: "Left wing", R: "Right wing", D: "Defenseman", G: "Goalie" };
export const POS_SHORT: Record<HPos, string> = { C: "C", L: "LW", R: "RW", D: "D", G: "G" };
export const isF = (p: HPos) => p === "C" || p === "L" || p === "R";

/** Skater skills, 30–99. */
export type SkAttr =
  | "sht" // shooting / finishing
  | "pas" // playmaking
  | "skt" // skating
  | "hnd" // puck skills
  | "ofs" // offensive sense
  | "dfs" // defensive play
  | "phy" // physical play
  | "fo" // faceoffs
  | "dis" // discipline (stays out of the box)
  | "end"; // stamina
/** Goalie skills, 30–99. */
export type GlAttr =
  | "gre" // reflexes
  | "gpo" // positioning
  | "grb" // rebound control
  | "gco" // composure
  | "gst"; // stamina (how well he holds up to a heavy workload)
export type HAttr = SkAttr | GlAttr;
export const SK_ATTRS: SkAttr[] = ["sht", "pas", "skt", "hnd", "ofs", "dfs", "phy", "fo", "dis", "end"];
export const GL_ATTRS: GlAttr[] = ["gre", "gpo", "grb", "gco", "gst"];
export const ATTR_NAME: Record<HAttr, string> = {
  sht: "Shooting",
  pas: "Playmaking",
  skt: "Skating",
  hnd: "Puck skills",
  ofs: "Offensive sense",
  dfs: "Defensive play",
  phy: "Physical play",
  fo: "Faceoffs",
  dis: "Discipline",
  end: "Stamina",
  gre: "Reflexes",
  gpo: "Positioning",
  grb: "Rebound control",
  gco: "Composure",
  gst: "Stamina",
};
export type HAttrs = Partial<Record<HAttr, number>>;

/** How he plays (not how well), 0–99 with 50 = average for his position: shot volume, hits, blocked shots, penalties taken. */
export interface HTend {
  s: number;
  h: number;
  b: number;
  pn: number;
}

/** A stat line (totals). Skaters and goalies share it; every field optional so lines stay small. Rates are worked out when shown. */
export interface HStat {
  gp?: number;
  g?: number;
  a?: number;
  pm?: number;
  pim?: number;
  sog?: number;
  ppg?: number;
  ppp?: number;
  shg?: number;
  gwg?: number;
  otg?: number;
  hit?: number;
  blk?: number;
  tk?: number;
  gv?: number;
  fow?: number;
  fol?: number;
  /** Ice time in seconds. */
  toi?: number;
  /** Goalies: starts, wins, losses, overtime/shootout losses, shots against, goals against, shutouts. */
  gs?: number;
  w?: number;
  l?: number;
  otl?: number;
  sa?: number;
  ga?: number;
  so?: number;
}
export type HStatKey = keyof HStat;
export const STAT_KEYS: HStatKey[] = ["gp", "g", "a", "pm", "pim", "sog", "ppg", "ppp", "shg", "gwg", "otg", "hit", "blk", "tk", "gv", "fow", "fol", "toi", "gs", "w", "l", "otl", "sa", "ga", "so"];
export function addStat(into: HStat, from: HStat | undefined): HStat {
  if (from) for (const k of STAT_KEYS) if (from[k]) into[k] = (into[k] ?? 0) + (from[k] as number);
  return into;
}
export const pts = (s: HStat | undefined) => (s?.g ?? 0) + (s?.a ?? 0);
export const svPct = (s: HStat | undefined) => ((s?.sa ?? 0) > 0 ? 1 - (s?.ga ?? 0) / (s?.sa as number) : 0);
export const gaa = (s: HStat | undefined) => ((s?.toi ?? 0) > 0 ? ((s?.ga ?? 0) * 3600) / (s?.toi as number) : 0);

/** One past season on a player's card: [season, league, team, games, goals, assists] (goalies: games, wins, save % × 1000). */
export type HYear = [number, string, string, number, number, number];

export type Clause = "" | "NMC" | "NTC" | "M";

export interface HContract {
  /** First season the amounts cover. */
  s: number;
  /** Cap hit by season, $K (usually the same number every year: the deal's yearly average). */
  cap: number[];
  /** Salary actually paid by season, $K (buyouts are worked out from these). */
  sal: number[];
  /** Clause by season: NMC no-move, NTC no-trade, M = no-trade with a list of teams he'd accept. */
  cl?: Clause[];
  /** elc = entry-level contract. */
  k?: "elc";
  /** What he is when it ends: U unrestricted, R restricted. */
  ex: "U" | "R";
  /** Pay in the minors, $K (a two-way deal). Missing = paid the same either way. */
  tw?: number;
  /** From public contract data rather than made in the app. */
  real?: 1;
  /** Entry-level deal that can still slide a year (an 18 or 19 year old with fewer than 10 NHL games). */
  slide?: 1;
  /** Signed at 35 or older: the cap hit stays even if he retires. */
  o35?: 1;
}

export interface HInjury {
  /** Plain-language injury ("Lower body, knee"). */
  t: string;
  /** Days until he can play again. 999 = out for the season. */
  d: number;
}

/** Development trait, hidden until it's been seen enough: Steady, Climber, Core, Franchise. */
export type HTrait = 0 | 1 | 2 | 3;
/** Growth arc: 0 early, 1 on time, 2 late. */
export type HArc = 0 | 1 | 2;

/**
 * Where a player is: nhl = on the 23-man roster, ahl = with the affiliate, ir / ltir = injured lists,
 * out = property of a team but playing elsewhere (junior, college, Europe), fa = free agent,
 * dp = eligible for a coming draft, ret = retired.
 */
export type HStatus = "nhl" | "ahl" | "ir" | "ltir" | "out" | "fa" | "dp" | "ret";

export interface HPlayer {
  /** NHL player id for real players, "g…" for players the app made. */
  id: string;
  n: string;
  p: HPos;
  /** Second forward position he can play without a drop. */
  p2?: HPos;
  /** Shoots (or catches) left or right. */
  sh: "L" | "R";
  /** Team index; -1 none. */
  t: number;
  st: HStatus;
  j: string;
  /** Birth date as yyyymmdd. */
  bd: number;
  age: number;
  /** Height in inches, weight in pounds. */
  ht: number;
  wt: number;
  /** Country code ("CAN"). */
  nat: string;
  /** NHL seasons with 10 or more games before this one. */
  exp: number;
  /** Pro seasons (NHL, AHL or a top European league) before this one. */
  pro: number;
  /** Career NHL games before the save's first day plus games in the save. */
  gpn: number;
  /** Draft: [year, round, overall pick]. Missing = undrafted. */
  dr?: [number, number, number];
  ovr: number;
  /** His ceiling. The pack carries the public view of it; a save keeps the truth (screens show a read). */
  pot: number;
  a: HAttrs;
  td: HTend;
  /** Role label key (ratings.ts ROLES). */
  role: string;
  /** Development trait and arc (traits.ts). Set when a save is made. */
  dev?: HTrait;
  arc?: HArc;
  /** How well his trait is known, 0–100, and games of proof toward his abilities. */
  dk?: number;
  ft?: number;
  k?: HContract;
  inj?: HInjury;
  /** Headshot URL ("" when none). */
  h: string;
  /** League and club he plays for when he isn't in the NHL or AHL ("OHL", "Saginaw"). */
  lg?: string;
  club?: string;
  /** Unsigned prospect: the year his team's rights run out (June 1). 9999 = held while he stays in college. */
  rt?: number;
  /** Waivers: last season he is exempt, and the NHL game count that ends the exemption early. */
  wy?: number;
  wg?: number;
  /** Cleared waivers on this day of this season (free to go up and down for 30 days / 10 games). */
  wc?: [number, number, number];
  /** Morale, 0–100 (60 when unset). */
  mo?: number;
  /** Overall at the end of each offseason: [season, overall]. */
  rh?: [number, number][];
  /** Past seasons for his card (newest last, at most six). */
  yrs?: HYear[];
  /** Draft prospects: public board rank, and how well your scouts know him (0–100). */
  rk?: number;
  kn?: number;
  /** Real person (not generated). */
  real?: 1;
  /** Asked for a trade; promised a role (line number) for this season. */
  tr?: 1;
  pr?: number;
  /** Day this season he joined his team (a new arrival can't be flipped the same week). */
  at?: number;
  /** Season he retired. */
  rs?: number;
  /** Restricted free agent whose team kept his rights: the qualifying offer, $K. */
  qo?: number;
  /** His deal just ran out and he hasn't re-signed: [last salary $K, "U" unrestricted or "R" restricted]. */
  xp?: [number, "U" | "R"];
}

export interface HTeam {
  /** Abbreviation ("TOR"). */
  ab: string;
  /** Full name, city and nickname. */
  n: string;
  city: string;
  nick: string;
  conf: "East" | "West";
  div: "Atlantic" | "Metropolitan" | "Central" | "Pacific";
  /** Primary and secondary colors "#rrggbb". */
  c: string;
  c2: string;
  /** AHL affiliate's name. */
  ahl: string;
}

export interface HGame {
  id: string;
  /** Day of the season. */
  d: number;
  h: number;
  a: number;
  /** Scores once played. */
  hs?: number;
  as?: number;
  /** 1 = decided in overtime, 2 = in a shootout. */
  ot?: 1 | 2;
  /** Played for real before the save began. */
  real?: 1;
  /** Playoffs: round 1–4 and game number in the series. */
  po?: number;
  gn?: number;
}

/** A draft pick as an asset: draft year, round, the team whose finish sets its slot, and who holds it. */
export interface HPick {
  y: number;
  r: number;
  o: number;
  t: number;
  /** Slot once the order is set (1–224). */
  n?: number;
}

export interface HCoach {
  n: string;
  /** System: forecheck (pressure, more shots both ways), structure (fewer against, fewer for), speed (rush offense), heavy (physical, cycle). */
  sys: "forecheck" | "structure" | "speed" | "heavy";
  /** 0–100: how much he leans on veterans over kids. */
  vet: number;
  /** 40–99 grades: offense, defense, special teams, developing players. */
  off: number;
  def: number;
  st: number;
  dev: number;
  /** Season he took the job. */
  y: number;
  real?: 1;
}

export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export const round1 = (x: number) => Math.round(x * 10) / 10;
/** "2026-27" for 2027. */
export const seasonLabel = (s: number) => `${s - 1}-${String(s).slice(2)}`;
/** $K as "$8.25M" / "$850K". */
export function money(k: number): string {
  const a = Math.abs(k);
  const sign = k < 0 ? "-" : "";
  if (a >= 1000) return `${sign}$${(a / 1000).toFixed(a % 1000 === 0 ? 1 : a >= 10000 ? 2 : 2).replace(/\.?0+$/, (m) => (m.startsWith(".") ? "" : m)) || "0"}M`;
  return `${sign}$${Math.round(a)}K`;
}
/** Seconds as "18:42". */
export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
