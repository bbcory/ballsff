/**
 * Rebuild MLB — shared shapes. Plain data only (saves are stored as-is on the device).
 * Money is in $K. Keys are short because a save holds about 2,600 players.
 */

export type MPos = "SP" | "RP" | "C" | "1B" | "2B" | "3B" | "SS" | "LF" | "CF" | "RF" | "DH";
export const FIELD_POS: MPos[] = ["C", "1B", "2B", "3B", "SS", "LF", "CF", "RF"];
export const isPitcherPos = (p: MPos) => p === "SP" || p === "RP";

/** Hitter ratings, 20-99 (60 = an average big-league regular): contact, gap, power, eye, avoid strikeouts, speed, stealing, glove, arm. */
export type HitAttrs = [con: number, gap: number, pow: number, eye: number, avk: number, spd: number, stl: number, fld: number, arm: number];
/** Pitcher ratings, 20-99: stuff (strikeouts), control (walks), movement (keeps the ball in the park), ground balls, stamina, velocity. */
export type PitAttrs = [stf: number, ctl: number, mov: number, gb: number, sta: number, vel: number];
export const HA = { con: 0, gap: 1, pow: 2, eye: 3, avk: 4, spd: 5, stl: 6, fld: 7, arm: 8 } as const;
export const PA = { stf: 0, ctl: 1, mov: 2, gb: 3, sta: 4, vel: 5 } as const;

/** Level: 0 the majors (26-man), 1 Triple-A, 2 Double-A, 3 High-A, 4 Single-A, 5 the rookie group. */
export type Level = 0 | 1 | 2 | 3 | 4 | 5;
export const LEVEL_NAME = ["MLB", "Triple-A", "Double-A", "High-A", "Single-A", "Rookie"] as const;
export const LEVEL_SHORT = ["MLB", "AAA", "AA", "A+", "A", "Rk"] as const;

/** A contract option year. */
export interface COption {
  /** Season the option covers. */
  y: number;
  /** club, player (includes opt-outs), mutual. */
  k: "club" | "player" | "mutual";
  /** Salary if it is picked up and the buyout if it isn't ($K). */
  sal: number;
  buy: number;
}

export interface MContract {
  /** First season of the deal. */
  s: number;
  /** Guaranteed salary by season from `s` ($K). */
  y: number[];
  /** Average yearly value, what counts toward the tax ($K). */
  aav: number;
  /** Option years after the guaranteed ones. */
  o?: COption[];
  /** No-trade rights: 1 full, 2 limited. */
  nt?: 1 | 2;
  /** How this season's salary was set: a signed deal, arbitration, or the club renewing a player with no arbitration rights. */
  k: "deal" | "arb" | "pre";
}

export interface MInjury {
  /** What it is. */
  n: string;
  /** Days until he can play. */
  d: number;
  /** Which injured list he is on (0 = day to day, not on a list). */
  il: 0 | 10 | 15 | 60;
  /** First day he can come off the list. */
  until?: number;
}

/** A hitter's season line. */
export type BatLine = [g: number, pa: number, ab: number, h: number, d: number, t: number, hr: number, r: number, rbi: number, bb: number, k: number, sb: number, cs: number, hbp: number, sf: number, gdp: number];
/** A pitcher's season line (ip is kept as outs). */
export type PitLine = [g: number, gs: number, outs: number, h: number, r: number, er: number, hr: number, bb: number, k: number, w: number, l: number, sv: number, hld: number, bf: number, cg: number, qs: number];
export const B = { g: 0, pa: 1, ab: 2, h: 3, d: 4, t: 5, hr: 6, r: 7, rbi: 8, bb: 9, k: 10, sb: 11, cs: 12, hbp: 13, sf: 14, gdp: 15 } as const;
export const PI = { g: 0, gs: 1, outs: 2, h: 3, r: 4, er: 5, hr: 6, bb: 7, k: 8, w: 9, l: 10, sv: 11, hld: 12, bf: 13, cg: 14, qs: 15 } as const;
export const emptyBat = (): BatLine => [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
export const emptyPit = (): PitLine => [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

/** One past season on a player's page. */
export interface YearLine {
  y: number;
  /** Team abbreviation(s) and the level he played most at. */
  tm: string;
  lv: Level;
  b?: BatLine;
  p?: PitLine;
}

export interface MPlayer {
  /** MLB's own player id as a string (generated players start with "g"). */
  id: string;
  n: string;
  p: MPos;
  /** Other positions he can play. */
  ps?: MPos[];
  /** Team index 0-29; -1 free agent; -2 retired; -3 an amateur not yet signed. */
  t: number;
  lv: Level;
  /** On the 40-man roster. */
  r40?: 1;
  j?: string;
  /** Birth date as YYYYMMDD. */
  bd: number;
  b: "L" | "R" | "S";
  th: "L" | "R";
  ht: number;
  wt: number;
  /** Where he is from: a college, a high school state, or a country. */
  from?: string;
  ovr: number;
  /** Ceiling: the overall he reaches if his development goes well. */
  pot: number;
  h?: HitAttrs;
  pt?: PitAttrs;
  /** Hidden development trait, 0-3 (see traits.ts). */
  dev: 0 | 1 | 2 | 3;
  /** How well your club knows his trait (0-100) and games of proof in the majors. */
  dk?: number;
  ft?: number;
  /** Major-league service in days (172 = a year). */
  sv: number;
  /** Option years left, and the season one was last used. */
  opt: number;
  optY?: number;
  /** Days spent on option this season and trips down. */
  od?: number;
  oc?: number;
  /** He was sent outright before (he may choose free agency next time). */
  out?: 1;
  /** First December he can be taken in the Rule 5 draft if he isn't on a 40-man. */
  r5?: number;
  /** Taken in the Rule 5 draft this season by this team index from that one. */
  r5from?: number;
  /** Draft year, overall pick (0 = signed as an international or undrafted free agent) and bonus ($K). */
  dy?: number;
  dp?: number;
  bonus?: number;
  c?: MContract;
  inj?: MInjury;
  /** Day he can be recalled after being optioned. */
  hold?: number;
  /** Designated for assignment on this day (of season dfaY). */
  dfa?: number;
  dfaY?: number;
  /** Service days earned this season (a season can't give more than 172). */
  sd?: number;
  /** A Super Two this winter (arbitration a year early). */
  s2?: 1;
  /** The season he joined his current organization by trade, signing or the draft. */
  jy?: number;
  /** Turned down a qualifying offer this winter (signing him costs a draft pick). */
  qo?: 1;
  /** Got a qualifying offer before (can't get another). */
  qod?: 1;
  /** Trust in the front office, a role promise, a trade request. */
  tr?: number;
  pm?: { k: "everyday" | "rotation" | "closer" | "callup"; y: number };
  td?: 1;
  /** Last season's line (majors) from the real stats, then seasons played in the save. */
  yrs?: YearLine[];
  /** Offseason focus chosen for him (attribute key). */
  foc?: string;
  /** Season he retired. */
  ret?: number;
  /** Rookie status is still intact. */
  rk?: 1;
}

export interface MTeam {
  /** MLB's team id. */
  id: number;
  /** "Milwaukee Brewers", "Brewers", "MIL". */
  n: string;
  nick: string;
  ab: string;
  city: string;
  /** League 0 = American, 1 = National; division 0 East, 1 Central, 2 West. */
  lg: 0 | 1;
  div: 0 | 1 | 2;
  c: string;
  c2: string;
  park: string;
  /** Park run factor (1 = neutral) and home-run factor. */
  pf: number;
  pfh: number;
  /** Market size 1-5 and whether the club pays into revenue sharing (1), receives (-1) or neither (0). */
  mkt: number;
  rev: -1 | 0 | 1;
  /** Last season's record and playoff finish (0 none, 1 wild card round ... 5 champion). */
  w: number;
  l: number;
  po: number;
  /** Consecutive seasons over the tax line coming into this one. */
  taxYrs: number;
  /** Budget the owner starts with ($K). */
  budget: number;
  /** Affiliates' names by level 1-4. */
  aff: string[];
}

export interface MCoach {
  n: string;
  id: string;
  /** Seasons managing in the majors. */
  exp: number;
  /** Habits, each 0-100: quick hook with starters, bullpen matchups, running game, platoons, trust in young players. */
  hook: number;
  pen: number;
  run: number;
  plat: number;
  kids: number;
}

/** League-wide rates the engine is centered on (set from real stats when the pack is built). */
export interface MEnv {
  /** Per plate appearance: strikeouts, unintentional walks, hit by pitch. */
  k: number;
  bb: number;
  hbp: number;
  /** Home runs per ball put in play (contact). */
  hrc: number;
  /** Hits on balls in play. */
  babip: number;
  /** Share of non-homer hits that go for extra bases, and the share of those that are triples. */
  xbh: number;
  tri: number;
  /** Ground-ball share of outs in play. */
  gb: number;
  /** Steal attempts per chance and success rate. */
  sba: number;
  sbp: number;
  /** Spread of true talent in the majors for each rate (hitters, then pitchers). */
  sd: { k: number; bb: number; hrc: number; babip: number; xbh: number; pk: number; pbb: number; phrc: number; pgb: number };
  /** Runs per team game and earned-run share, for projections. */
  rpg: number;
}

/** A scheduled game: [id, day of the season (0 = Opening Day), home team, away team, game number that day (1 or 2)]. */
export type PackGame = [id: number, day: number, home: number, away: number, n: number];
