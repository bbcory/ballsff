/**
 * When the regular season counts as over, for the playoff bracket and the Race to the 1.01.
 * Pure, tested in tests/playoff-timing.test.ts.
 *
 * Dec 14, 2026 (Cory): during Week 14's Monday night game the race said "Regular season is over",
 * dropped Week 14's points and stopped the odds. The bracket had been seeded before the last
 * regular-season week was final (the commissioner "Update" button on Playoffs seeded straight from
 * the standings at any time), and the race treated "seeded" as "over" on its own. Rules now:
 *  - the race is over only once the last regular-season week is final, whatever the bracket says;
 *  - nobody (button or job) can seed before then;
 *  - seeds saved before the regular season ended are thrown away and redone from the final
 *    standings, as long as no game of the first playoff week has kicked off.
 */

/** Is the race order final? Seeds alone never end it: the last regular-season week has to be final too. */
export function raceDecided(s: { week: number; regular: number; playoffWeeks: number[]; seeded: boolean; lastFinal: number }): boolean {
  return s.week > s.regular || s.playoffWeeks.includes(s.week) || (s.seeded && s.lastFinal >= s.regular);
}

/** May the bracket be seeded now? Only once the app's week is past the regular season (it waits for Monday night to be final). */
export function canSeed(nowWeek: number, regular: number): boolean {
  return nowWeek > regular;
}

/**
 * Were these seeds saved too early, and can they still be redone? Too early = saved before the first
 * playoff week began (Tuesday 12 AM ET after the last regular-season week). Redo only while no game
 * of the first playoff week has started, so a bracket people are already playing is never changed.
 */
export function redoEarlySeeds(s: { seededAt: number | null; firstPlayoffWeekStart: number; firstPlayoffKickedOff: boolean }): boolean {
  if (s.seededAt === null || !Number.isFinite(s.seededAt)) return false;
  return s.seededAt < s.firstPlayoffWeekStart && !s.firstPlayoffKickedOff;
}

export function seedWaitMessage(regular: number): string {
  return `The bracket seeds itself once Week ${regular} is final. Until then the Playoffs screen shows the projected bracket.`;
}
