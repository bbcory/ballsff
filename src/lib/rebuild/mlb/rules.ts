/**
 * Rebuild MLB — the league's rules as data. These are the rules of the 2022-26 agreement (read from
 * MLB's own glossary, December 2026), which expired with no replacement: MLB locked its players out on
 * December 2, 2026. A save plays on under them, with the money lines growing a little each year the way
 * they did from 2022 to 2026. When a new agreement lands, change the numbers here (and nothing else).
 */

export const RULES = {
  /** Active roster: 26 (at most 13 pitchers); 28 and 14 from September 1. */
  active: 26,
  activeSept: 28,
  pitchers: 13,
  pitchersSept: 14,
  fortyMan: 40,
  /** Options: three option years; one is used once a player spends 20 days in the minors in a season; five trips down a season. */
  optionDays: 20,
  optionTrips: 5,
  /** Days a player must stay down after being optioned: hitters, pitchers. */
  recallHitter: 10,
  recallPitcher: 15,
  /** Designate for assignment: days to trade, waive or release. */
  dfaDays: 7,
  /** Injured lists. */
  ilHitter: 10,
  ilPitcher: 15,
  ilLong: 60,
  /** Service time: days in a year of service, and in a season. */
  serviceYear: 172,
  seasonDays: 187,
  freeAgencyYears: 6,
  arbitrationYears: 3,
  /** Super Two: the top 22% of the two-to-three-year group with at least 86 days this season. */
  superTwoShare: 0.22,
  superTwoDays: 86,
  /** Ten years of service with five on one club: he can veto any trade. */
  tenAndFive: [10, 5] as const,
  /** Consent to be optioned after five years; free agency instead of an outright after three (or a second outright). */
  consentYears: 5,
  outrightRefuseYears: 3,
  /** Money ($K). */
  minSalary2026: 780,
  minSalaryStep: 20,
  taxLine2026: 244000,
  taxLineStep: 3500,
  /** Tax on the amount over the line: first year over, second, third and later. */
  taxRates: [0.2, 0.3, 0.5] as const,
  /** Extra charges at $20M, $40M and $60M over ($K over, rate first year, rate after). */
  surcharges: [
    [20000, 0.12, 0.12],
    [40000, 0.425, 0.45],
    [60000, 0.6, 0.6],
  ] as const,
  /** $40M over: the top draft pick moves back ten places (unless it is in the top six). */
  pickPenaltyOver: 40000,
  /** Qualifying offer for the first winter ($K), and its growth a year. */
  qualifyingOffer2027: 23150,
  qualifyingOfferStep: 900,
  /** Rule 5: fee to take a player and the price to send him back ($K). */
  rule5Fee: 100,
  rule5Return: 50,
  /** The amateur draft. */
  draftRounds: 20,
  lotteryPicks: 6,
  /** Odds of the first pick for the 18 non-playoff teams, worst record first (percent). */
  lotteryOdds: [16.5, 16.5, 16.5, 13.25, 10, 7.5, 5.5, 3.9, 2.7, 1.8, 1.4, 1.1, 0.9, 0.76, 0.62, 0.48, 0.36, 0.23] as const,
  /** International signing pools by club market, smallest market first ($K). */
  intlPools: [7555, 6908, 6261, 5646, 5146] as const,
  intlAge: 17,
  /** Playoffs: six a league; series lengths by round. */
  playoffTeams: 6,
  series: [3, 5, 7, 7] as const,
  /** On the field. */
  extraRunner: true,
  threeBatterMinimum: true,
} as const;

export const minSalary = (season: number) => RULES.minSalary2026 + RULES.minSalaryStep * Math.max(0, season - 2026);
export const taxLine = (season: number) => RULES.taxLine2026 + RULES.taxLineStep * Math.max(0, season - 2026);
export const qualifyingOffer = (season: number) => RULES.qualifyingOffer2027 + RULES.qualifyingOfferStep * Math.max(0, season - 2027);

/** The tax a club owes for a payroll ($K), given how many seasons in a row it has been over coming in. */
export function taxOwed(payroll: number, season: number, yearsOver: number): number {
  const over = payroll - taxLine(season);
  if (over <= 0) return 0;
  let tax = over * (RULES.taxRates[Math.min(2, yearsOver)] as number);
  for (const [at, first, later] of RULES.surcharges) if (over > at) tax += (over - at) * (yearsOver === 0 ? first : later);
  return Math.round(tax);
}

/** Days from a date to another (YYYY-MM-DD). */
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export function addDays(date: string, n: number): string {
  return new Date(Date.parse(date) + n * 864e5).toISOString().slice(0, 10);
}
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "Mar 24" for a season day. */
export function dateLabel(day0: string, day: number): string {
  const d = addDays(day0, day);
  return `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
}
/** Key days of a season as day numbers from Opening Day. */
export function keyDays(day0: string) {
  const y = day0.slice(0, 4);
  return {
    /** The trade deadline is set each year around August 1. */
    deadline: daysBetween(day0, `${y}-08-01`),
    /** A player must be in the organization by this day to play in October. */
    postEligible: daysBetween(day0, `${y}-08-31`),
    september: daysBetween(day0, `${y}-09-01`),
    /** The July draft, at the All-Star break. */
    draft: daysBetween(day0, `${y}-07-11`),
  };
}
