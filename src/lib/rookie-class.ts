/**
 * Which players are this year's rookie class for a dynasty rookie draft. Pure, tested in
 * tests/rookie-class.test.ts.
 *
 * The player feed marks first-year players, but its season label can lag the calendar in the
 * spring, and last year's rookies can still carry the first-year mark for a while. So the class
 * is: marked first-year, not in last year's saved class, and no game in an earlier season.
 */

/** The NFL draft is over for this class: from April 26 of its year on. */
export function rookieClassOpen(year: number, now: Date): boolean {
  const y = now.getUTCFullYear();
  if (y !== year) return y > year;
  const m = now.getUTCMonth() + 1, d = now.getUTCDate();
  return m > 4 || (m === 4 && d >= 26);
}

/** First-year candidates minus last year's class and anyone who has already played. */
export function newRookies(candidates: string[], lastClass: ReadonlySet<string>, played: ReadonlySet<string>): string[] {
  return candidates.filter((id) => !lastClass.has(id) && !played.has(id));
}
