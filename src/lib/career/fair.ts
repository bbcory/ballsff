/**
 * Four rules somebody new to the football career missed, on since Dec 30, 2026 (Cory: "Yes, all four"). For the new look and careers made in it only. They count from the next game: nothing anybody
 * has (a star, a starting job, a point) is taken back. false: as it was.
 */
/** Half of a passer's, back's, receiver's or tight end's grade is his plays one by one, half is his box score. (Off: his plays alone, and 120 yards with four touchdowns was a B-.) */
export const GRADES = { honest: true };
/** A high school game won with a B or better is never less than an ordinary one for the scouts, with an A- never less than a good one. (Off: two wins and 511 yards could end at two stars.) */
export const SCOUTS = { honest: true };
/** One place up the college depth chart a game, and a starter only after an A- or two good games in a row. (Off: from 4th to starter after 21 yards.) */
export const CHART = { honest: true };
/** "Spend them for me" stops at what is usual for his position in speed and strength until the two skills he picked first are high. (Off: a passer came out as fast as a receiver.) */
export const SPEND = { honest: true };

/** The letters' own lines (components/career/bits.tsx): from here on a B-, a B, and an A-. */
export const B_MINUS = 63, B = 69, A_MINUS = 80;

/** What a box score is worth on the grade's own scale: yards and scores as everybody counts them. Only for who has the ball. */
export function boxGrade(pos: string, s: Record<string, number>): number | null {
  const g = (k: string) => s[k] ?? 0;
  const ball = (g("ryd") + g("recyd")) / 10 + 6 * (g("rtd") + g("rectd")) - 3 * g("fum");
  const x = pos === "QB" ? 40 + 1.5 * (g("pyd") / 25 + 4 * g("ptd") - 2 * g("int") + ball) : pos === "RB" ? 44 + 1.4 * ball : pos === "WR" ? 42 + 2 * (ball + g("rec") / 2) : pos === "TE" ? 50 + 3 * (ball + g("rec") / 2) : null;
  return x === null ? null : Math.max(20, Math.min(99, x));
}

/** A night as the scouts have it (prospect.ts), never under what he did: a win with a B counts as an ordinary one at least, a win with an A- as a good one. (Lost, or a B-: as before. A lazy thumb gets there often enough.) */
export function fairNight<N extends { q: number }>(n: N, r: { grade: number; won: boolean }): N {
  const least = !SCOUTS.honest || !r.won || r.grade < B ? -9 : r.grade >= A_MINUS ? 0.35 : 0;
  return n.q >= least ? n : { ...n, q: least };
}
/**
 * The depth chart after his game: no more than one place up, and into the starters only after an A- or two games in a row with a B- or better.
 * `was`: his place before it, `starters`: how many start there, `grades`: this season's, the last one last. Down it goes as before.
 */
export function fairClimb(order: string[], me: string, was: number, starters: number, grades: readonly number[]): string[] {
  const at = order.indexOf(me) + 1, [prev = 0, last = 0] = grades.length > 1 ? grades.slice(-2) : [0, ...grades];
  if (!CHART.honest || was < 1 || at >= was) return order;
  const won = last >= A_MINUS || (last >= B_MINUS && prev >= B_MINUS), best = Math.max(was - 1, was > starters && !won ? starters + 1 : 1);
  if (at >= best) return order;
  const rest = order.filter((x) => x !== me);
  return [...rest.slice(0, best - 1), me, ...rest.slice(best - 1)];
}
