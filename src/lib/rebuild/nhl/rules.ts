/**
 * Rebuild NHL — the league's rules as data, checked against public sources on Dec 22, 2026
 * (sources are listed in the plan doc "BB Sports — Rebuild NHL Master Plan").
 * A new labor deal took effect on Sept 16, 2026: 84 games, shorter contracts, new long-term
 * injured reserve and playoff cap rules. Next season's numbers are a change to this file only.
 * Money is in $K.
 */

export const GAMES = 84;
export const ROSTER_MAX = 23;
export const ROSTER_MIN = 20;
export const DRESS_SKATERS = 18;
export const CONTRACT_MAX = 50;
export const RESERVE_MAX = 90;
export const DRAFT_ROUNDS = 7;
export const TEAMS = 32;

/** Cap ceiling and floor by season. 2027 and 2028 are the league's announced numbers; later seasons grow by GROWTH. */
const CAP_TABLE: Record<number, [number, number]> = {
  2027: [104000, 76900],
  2028: [113500, 83900],
};
const GROWTH = 1.05;
export function capFor(season: number): number {
  const known = CAP_TABLE[season];
  if (known) return known[0];
  if (season < 2027) return 104000;
  return Math.round((113500 * Math.pow(GROWTH, season - 2028)) / 500) * 500;
}
export function floorFor(season: number): number {
  const known = CAP_TABLE[season];
  if (known) return known[1];
  return Math.round((capFor(season) * 0.7394) / 100) * 100;
}
/** How far money has grown since the starting season (asks and brackets scale with it). */
export const capScale = (season: number) => capFor(season) / 104000;

/** League minimum salary by season. */
export function minSalary(season: number): number {
  if (season <= 2027) return 850;
  if (season === 2028) return 900;
  if (season === 2029) return 950;
  if (season === 2030) return 1000;
  return Math.round((1000 * Math.pow(1.03, season - 2030)) / 25) * 25;
}
/** The most one player can be paid: 20% of the cap. */
export const maxSalary = (season: number) => Math.round(capFor(season) * 0.2);
/** Most a first contract can pay: $1.0M for the 2026 class, then the minimum + $175K. */
export const elcMax = (season: number) => (season <= 2027 ? 1000 : minSalary(season) + 175);
/** Entry-level length by age at signing (0 = no entry-level deal needed). */
export const elcYears = (age: number) => (age <= 21 ? 3 : age <= 23 ? 2 : age === 24 ? 1 : 0);
/** Longest deal: 7 years to keep your own player, 6 for someone else's. */
export const MAX_YEARS_OWN = 7;
export const MAX_YEARS_OTHER = 6;
/** A player sent to the AHL still counts for anything above the minimum + $375K. */
export const buriedRelief = (season: number) => minSalary(season) + 375;
/** Offseason: a team may sit up to 10% over the cap until opening day. */
export const OFFSEASON_CUSHION = 0.1;

/** Unrestricted at 27, or after 7 NHL seasons. */
export const UFA_AGE = 27;
export const UFA_SEASONS = 7;

/** Qualifying offer as a share of last salary (bands scale with the cap). */
export function qualifyingOffer(lastSalary: number, season: number): number {
  const s = capScale(season);
  const pct = lastSalary <= 1250 * s ? 1.1 : lastSalary <= 1750 * s ? 1.05 : 1;
  return Math.max(minSalary(season), Math.round(lastSalary * pct));
}

/** Kept salary in trades. */
export const RETAIN_MAX_PCT = 50;
export const RETAIN_MAX_CONTRACTS = 3;
export const RETAIN_MAX_CAP_SHARE = 0.15;
export const RETAIN_MAX_TEAMS = 2;

/**
 * Offer sheets: draft picks owed by the new deal's yearly value (2026 brackets, scaled with the cap).
 * Picks are [round, how many years ahead] and must be the signing team's own.
 */
const SHEET_2027: { upTo: number; picks: [number, number][]; text: string }[] = [
  { upTo: 1575.96, picks: [], text: "no picks" },
  { upTo: 2387.832, picks: [[3, 0]], text: "a third-round pick" },
  { upTo: 4775.666, picks: [[2, 0]], text: "a second-round pick" },
  { upTo: 7163.498, picks: [[1, 0], [3, 0]], text: "a first and a third" },
  { upTo: 9551.332, picks: [[1, 0], [2, 0], [3, 0]], text: "a first, a second and a third" },
  { upTo: 11939.166, picks: [[1, 0], [1, 1], [2, 0], [3, 0]], text: "two firsts, a second and a third" },
  { upTo: Infinity, picks: [[1, 0], [1, 1], [1, 2], [1, 3]], text: "four first-round picks" },
];
export function offerSheetCost(aav: number, season: number): { picks: [number, number][]; text: string } {
  const s = capScale(season);
  for (const row of SHEET_2027) if (aav <= row.upTo * s) return { picks: row.picks, text: row.text };
  return SHEET_2027[SHEET_2027.length - 1] as { picks: [number, number][]; text: string };
}
/** Days the old team has to match. */
export const SHEET_MATCH_DAYS = 7;

/** Arbitration: pro years needed by age at first contract; the team can walk away above this award. */
export const arbYearsNeeded = (signAge: number) => (signAge <= 20 ? 4 : signAge === 21 ? 3 : signAge <= 23 ? 2 : 1);
export const arbWalkAway = (season: number) => Math.round(4950 * capScale(season));

/** Buyout: share of remaining salary owed (under 26 pays a third), spread over twice the years left. */
export const buyoutShare = (age: number) => (age < 26 ? 1 / 3 : 2 / 3);

/** Waiver exemption by age at first contract: [seasons, NHL games]. Skaters, then goalies. */
export function waiverExemption(signAge: number, goalie: boolean): [number, number] {
  if (goalie) {
    if (signAge <= 18) return [6, 80];
    if (signAge === 19) return [5, 80];
    if (signAge === 20) return [4, 80];
    if (signAge === 21) return [4, 60];
    if (signAge === 22) return [4, 60];
    if (signAge === 23) return [3, 60];
    if (signAge === 24) return [2, 60];
    return [1, 9999];
  }
  if (signAge <= 18) return [5, 160];
  if (signAge === 19) return [4, 160];
  if (signAge === 20) return [3, 160];
  if (signAge === 21) return [3, 80];
  if (signAge === 22) return [3, 70];
  if (signAge === 23) return [3, 60];
  if (signAge === 24) return [2, 60];
  return [1, 9999];
}
/** After clearing waivers he can go up and down freely until he has played this many games or spent this many days up. */
export const WAIVER_FREE_GAMES = 10;
export const WAIVER_FREE_DAYS = 30;

/** Injured reserve: out at least 7 days. Long-term: out at least 24 days and 10 games. */
export const IR_MIN_DAYS = 7;
export const LTIR_MIN_DAYS = 24;

/** Lottery odds for the first draw, worst record first (percent). 16 teams, two draws, a winner moves up at most 10 spots. */
export const LOTTERY_ODDS = [18.5, 13.5, 11.5, 9.5, 8.5, 7.5, 6.5, 6.0, 5.0, 3.5, 3.0, 2.5, 2.0, 1.5, 0.5, 0.5];
export const LOTTERY_MAX_JUMP = 10;
/** No team can win a draw more than twice in five years. */
export const LOTTERY_WINS_IN_FIVE = 2;

/** Rights to a drafted player: seasons after the draft year before he becomes a free agent (June 1). */
export const rightsYears = (draftAge: number) => (draftAge <= 18 ? 4 : 3);

/** Standings points. */
export const PTS_WIN = 2;
export const PTS_OTL = 1;

/** Key days are counted from opening night. The 2026-27 season: Sept 29, 2026 to April 10, 2027. */
export const SEASON_START: Record<number, string> = { 2027: "2026-09-29" };
/** First day of a season (later seasons open on the first Tuesday of October). */
export function seasonStartDate(season: number): string {
  const known = SEASON_START[season];
  if (known) return known;
  const d = new Date(Date.UTC(season - 1, 9, 1));
  while (d.getUTCDay() !== 2) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
/** Regular-season length in days, and where the deadline falls (40 days before the last day). */
export const SEASON_DAYS = 194;
export const DEADLINE_BEFORE_END = 40;

/** Plain-language rule notes shown on the screen where each rule bites. */
export const RULE_TEXT = {
  cap: "The cap is hard: your 23-man roster, injured players and any dead money must fit under it every day of the season.",
  floor: "Every team must spend at least the floor.",
  roster: "You can carry 23 players. 20 dress for a game: 18 skaters and 2 goalies.",
  contracts: "A team can have 50 signed players across the NHL and AHL.",
  waivers: "Sending him to the AHL puts him on waivers first. The other 31 teams get a day to claim him, worst record first. Young players are exempt.",
  ir: "Injured reserve opens a roster spot. His cap hit still counts.",
  ltir: "Long-term injured reserve lets you go over the cap by his cap hit, up to the league-average salary, unless he is out for the whole season.",
  retain: "You can keep up to half of a traded player's pay. Three such contracts at most, and no more than 15% of the cap in total.",
  nmc: "No-move clause: he can't be traded, waived or sent down unless he agrees.",
  ntc: "No-trade clause: he can't be traded unless he agrees.",
  mntc: "Modified no-trade: he gives a list of teams he will not go to.",
  elc: "Entry-level deal: three years if signed at 18 to 21, two at 22 or 23, one at 24. Pay is capped.",
  slide: "An 18 or 19 year old who plays fewer than 10 NHL games has his entry-level deal pushed back a year.",
  rfa: "Restricted free agent: you keep his rights by making a qualifying offer. Another team can sign him to an offer sheet, and you get 7 days to match or take draft picks.",
  ufa: "Unrestricted free agent: he can sign anywhere. A player gets there at 27 or after 7 NHL seasons.",
  arb: "Arbitration: a neutral party sets a one or two year deal. You can walk away from a large award, and he becomes unrestricted.",
  buyout: "A buyout ends the contract for two-thirds of what's left (one-third if he is under 26), spread over twice the remaining years.",
  rights: "You hold a drafted player's rights for a set number of years. Sign him by June 1 of the last year or he becomes a free agent.",
  lottery: "The 16 teams that miss the playoffs are in the lottery. Two draws decide picks 1 and 2. A winner moves up at most 10 spots.",
  deadline: "After the trade deadline no trades can be made until the season ends.",
  playoffCap: "In the playoffs, the 20 players you dress must fit under the cap.",
  otPoint: "A win is 2 points. Losing in overtime or a shootout is 1.",
  sheet: "An offer sheet costs your own draft picks, by the size of the deal.",
} as const;
