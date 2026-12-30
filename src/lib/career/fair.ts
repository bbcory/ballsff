/**
 * Four switches, all OFF until Cory says yes: what somebody new to the football career found unfair (Dec 30, 2026). Off, nothing changes. Each is for the new look and careers made in it only.
 */
/** Half of a passer's, back's, receiver's or tight end's grade is his plays one by one, half is his box score. (Off: his plays alone, and 120 yards with four touchdowns was a B-.) */
export const GRADES = { honest: false };
/** A high school night graded B- or better is never less than an ordinary one for the scouts, an A- or better never less than a good one. (Off: two wins and 511 yards could end at two stars.) */
export const SCOUTS = { honest: false };
/** One place up the college depth chart a game, two for an A-. (Off: from 4th to starter after 21 yards.) */
export const CHART = { honest: false };
/** "Spend them for me" stops at what is usual for his position in speed and strength until the two skills he picked first are high. (Off: a passer came out as fast as a receiver.) */
export const SPEND = { honest: false };

/** The letters' own lines (components/career/bits.tsx): from here on a B-, and an A-. */
export const B_MINUS = 63, A_MINUS = 80;

/** What a box score is worth on the grade's own scale: yards and scores as everybody counts them. Only for who has the ball. */
export function boxGrade(pos: string, s: Record<string, number>): number | null {
  const g = (k: string) => s[k] ?? 0;
  const ball = (g("ryd") + g("recyd")) / 10 + 6 * (g("rtd") + g("rectd")) - 3 * g("fum");
  const x = pos === "QB" ? 40 + 1.5 * (g("pyd") / 25 + 4 * g("ptd") - 2 * g("int") + ball) : pos === "RB" ? 44 + 1.4 * ball : pos === "WR" ? 42 + 2 * (ball + g("rec") / 2) : pos === "TE" ? 50 + 3 * (ball + g("rec") / 2) : null;
  return x === null ? null : Math.max(20, Math.min(99, x));
}

/** A night as the scouts have it (prospect.ts), never under what his grade says: a B- counts as an ordinary one at least, an A- as a good one. */
export function fairNight<N extends { q: number }>(n: N, grade: number): N {
  const least = !SCOUTS.honest || grade < B_MINUS ? -9 : grade >= A_MINUS ? 0.35 : 0;
  return n.q >= least ? n : { ...n, q: least };
}
/** The depth chart after his game: no more than one place up, two after an A-. (`was`: his place before it. Down it goes as before.) */
export function fairClimb(order: string[], me: string, was: number, grade: number | undefined): string[] {
  const at = order.indexOf(me) + 1, best = was - ((grade ?? 0) >= A_MINUS ? 2 : 1);
  if (!CHART.honest || was < 1 || at >= best) return order;
  const rest = order.filter((x) => x !== me);
  return [...rest.slice(0, best - 1), me, ...rest.slice(best - 1)];
}
